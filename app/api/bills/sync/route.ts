import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { upsertTransactionFromBill } from "@/lib/server/transaction-store";
import { checkRateLimit, getClientIp } from "@/lib/server/rate-limit";
import { BillData, BillCalculationResult } from "@/lib/types/bill";

function isSafeImageUrl(val: string): boolean {
  if (!val) return true;
  if (val.length > 500_000) return false; // cap ~500KB data URL
  return (
    val.startsWith("https://") ||
    val.startsWith("data:image/jpeg;base64,") ||
    val.startsWith("data:image/png;base64,") ||
    val.startsWith("data:image/webp;base64,")
  );
}

const syncBillSchema = z.object({
  id: z.string().min(1).max(120),
  title: z.string().min(1).max(180),
  date: z.string().max(40).optional(),
  currency: z.string().max(10).default("IDR"),
  source: z.enum(["scan", "manual", "quick"]).optional(),
  receiptImageUrl: z
    .string()
    .optional()
    .refine((v) => !v || isSafeImageUrl(v), { message: "URL gambar tidak valid" }),
  participants: z
    .array(
      z.object({
        id: z.string().max(100),
        name: z.string().min(1).max(120),
        displayOrder: z.number().optional(),
      })
    )
    .max(100),
  items: z
    .array(
      z.object({
        id: z.string().max(100),
        name: z.string().min(1).max(180),
        quantity: z.number().finite().min(0).max(10000),
        unitPrice: z.number().finite().min(0).max(1_000_000_000),
        totalPrice: z.number().finite().min(0).max(1_000_000_000),
      })
    )
    .max(200),
  charges: z
    .object({
      taxRate: z.number().finite().min(0).max(100).optional(),
      serviceRate: z.number().finite().min(0).max(100).optional(),
      discountType: z.enum(["percentage", "fixed"]).optional(),
      discountValue: z.number().finite().min(0).max(1_000_000_000).optional(),
      additionalFee: z.number().finite().min(0).max(1_000_000_000).optional(),
    })
    .optional(),
  createdAt: z.string().max(50).optional(),
  updatedAt: z.string().max(50).optional(),
});

const syncResultSchema = z
  .object({
    subtotal: z.number().finite().optional(),
    taxAmount: z.number().finite().optional(),
    serviceChargeAmount: z.number().finite().optional(),
    discountAmount: z.number().finite().optional(),
    finalGrandTotal: z.number().finite().optional(),
    participants: z
      .array(
        z.object({
          participantId: z.string().max(100),
          finalTotal: z.number().finite(),
          paymentStatus: z.enum(["paid", "pending"]).optional(),
        })
      )
      .max(100)
      .optional(),
  })
  .optional();

const syncBodySchema = z.union([
  z.object({
    bills: z
      .array(
        z.object({
          bill: syncBillSchema,
          result: syncResultSchema,
        })
      )
      .min(1)
      .max(20),
  }),
  z.object({
    bill: syncBillSchema,
    result: syncResultSchema,
  }),
]);

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rl = checkRateLimit(`bills_sync:${clientIp}`, 30, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan sinkronisasi." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const rawBody = await req.json();
    const parsed = syncBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Format payload sinkronisasi tidak valid atau melebihi batas." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if ("bills" in data) {
      const records = data.bills.map((item) =>
        upsertTransactionFromBill(
          item.bill as unknown as BillData,
          item.result as unknown as BillCalculationResult | undefined,
          clientIp
        )
      );
      return NextResponse.json({
        success: true,
        count: records.length,
      });
    }

    const record = upsertTransactionFromBill(
      data.bill as unknown as BillData,
      data.result as unknown as BillCalculationResult | undefined,
      clientIp
    );
    return NextResponse.json({
      success: true,
      record,
    });
  } catch (err) {
    console.error("Error syncing bill:", err);
    return NextResponse.json(
      { error: "Gagal menyinkronkan transaksi ke server." },
      { status: 500 }
    );
  }
}
