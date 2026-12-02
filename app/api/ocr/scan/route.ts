import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/server/rate-limit";
import { resolveAllowedGeminiModels } from "@/lib/ocr/gemini-models";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rl = checkRateLimit(`ocr_scan:${clientIp}`, 15, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Batas pemindaian sementara tercapai. Silakan coba beberapa menit lagi." },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        }
      );
    }

    const formData = await req.formData();
    const file = formData.get("image") as Blob | null;

    if (!file) {
      return NextResponse.json(
        { error: "File gambar struk tidak ditemukan." },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran file gambar maksimal 8 MB." },
        { status: 413 }
      );
    }

    const rawMime = (file.type || "image/jpeg").toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(rawMime)) {
      return NextResponse.json(
        { error: "Format gambar tidak didukung. Gunakan JPG, PNG, atau WebP." },
        { status: 415 }
      );
    }
    const mimeType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;

    const clientKey = req.headers.get("x-gemini-key")?.trim();
    const apiKey = clientKey || process.env.GEMINI_API_KEY;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64Image = buffer.toString("base64");

    if (apiKey) {
      const prompt = `Analyze this image carefully.
CRITICAL INSTRUCTIONS:
1. Determine if this image is a restaurant receipt, store receipt, supermarket/minimarket receipt (such as Alfamart, Indomaret, etc.), retail invoice, or food bill.
2. Even if the receipt is held by hand/fingers, photographed on a table, or has background items like a payment terminal (EDC machine), desk, or card reader, as long as receipt text and prices are visible, it IS a valid receipt.
3. Only reject (isReceipt: false) if it is completely NOT a receipt (for example: photo of people only, graduation, ceremony, landscape, selfie, or random object with no purchase prices). If rejected:
{
  "isReceipt": false,
  "error": "Foto yang diunggah tidak terdeteksi sebagai struk belanja/restoran."
}

4. If it IS a receipt, extract all items and charges as Indonesian Rupiah integers:
{
  "isReceipt": true,
  "storeName": "Name of restaurant/store",
  "items": [
    {
      "name": "Item name",
      "quantity": 1,
      "unitPrice": 25000,
      "totalPrice": 25000
    }
  ],
  "subtotal": 25000,
  "tax": 2500,
  "service": 0,
  "discount": 0,
  "total": 27500
}
Return ONLY valid JSON. No markdown backticks.`;

      const candidateModels = resolveAllowedGeminiModels(
        req.headers.get("x-gemini-model")
      );

      let response: Response | null = null;

      for (const model of candidateModels) {
        try {
          const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
              },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      { text: prompt },
                      {
                        inline_data: {
                          mime_type: mimeType,
                          data: base64Image,
                        },
                      },
                    ],
                  },
                ],
                generationConfig: {
                  response_mime_type: "application/json",
                },
              }),
            }
          );

          if (res.ok) {
            response = res;
            break;
          }
        } catch {
          // try next allowed model
        }
      }

      if (response && response.ok) {
        const data = await response.json();
        const textContent =
          data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";

        try {
          const parsedGemini = JSON.parse(textContent);

          if (!parsedGemini.isReceipt) {
            return NextResponse.json({
              success: false,
              parsed: {
                isReceipt: false,
                items: [],
                subtotal: 0,
                tax: 0,
                service: 0,
                discount: 0,
                total: 0,
                isTotalMatching: false,
                discrepancy: 0,
                error:
                  typeof parsedGemini.error === "string"
                    ? parsedGemini.error.slice(0, 200)
                    : "Foto yang diunggah bukan struk belanja atau restoran.",
              },
            });
          }

          const rawItems = Array.isArray(parsedGemini.items)
            ? parsedGemini.items.slice(0, 150)
            : [];

          const itemsWithIds = rawItems.map(
            (it: Record<string, unknown>, idx: number) => ({
              id: `item_gemini_${Date.now()}_${idx}`,
              name: String(it.name || `Menu ${idx + 1}`).slice(0, 120),
              quantity: Math.max(1, Math.min(999, Number(it.quantity) || 1)),
              unitPrice: Math.max(0, Math.round(Number(it.unitPrice) || 0)),
              totalPrice: Math.max(0, Math.round(Number(it.totalPrice) || 0)),
            })
          );

          const subtotal = Math.max(0, Math.round(Number(parsedGemini.subtotal) || 0));
          const tax = Math.max(0, Math.round(Number(parsedGemini.tax) || 0));
          const service = Math.max(0, Math.round(Number(parsedGemini.service) || 0));
          const discount = Math.max(0, Math.round(Number(parsedGemini.discount) || 0));
          const total = Math.max(0, Math.round(Number(parsedGemini.total) || 0));

          const expected = subtotal - discount + service + tax;

          return NextResponse.json({
            success: true,
            parsed: {
              storeName: String(parsedGemini.storeName || "Struk Pembayaran").slice(0, 120),
              items: itemsWithIds,
              subtotal,
              tax,
              service,
              discount,
              total: total || expected,
              isTotalMatching: Math.abs(expected - total) <= 1,
              discrepancy: expected - total,
              isReceipt: true,
            },
          });
        } catch {
          console.error("Failed to parse Gemini JSON response");
        }
      }
    }

    return NextResponse.json({
      success: false,
      message: "AI OCR tidak tersedia saat ini. Beralih ke OCR lokal perangkat.",
    });
  } catch (error) {
    console.error("OCR scan route error:", error);
    return NextResponse.json(
      { error: "Gagal memproses gambar struk di server." },
      { status: 500 }
    );
  }
}
