import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { calculateBill } from "@/lib/calculation/engine";
import { checkRateLimit, getClientIp } from "@/lib/server/rate-limit";
import { BillCharges, BillItem, Participant } from "@/lib/types/bill";

const assignmentSchema = z.object({
  id: z.string().max(100),
  participantId: z.string().max(100),
  shareType: z.enum(["equal", "percentage", "fixed", "portion"]),
  shareValue: z.number().finite().min(0).max(1_000_000_000),
});

const itemSchema = z.object({
  id: z.string().max(100),
  name: z.string().min(1).max(200),
  quantity: z.number().finite().min(0).max(10000),
  unitPrice: z.number().finite().min(0).max(1_000_000_000),
  totalPrice: z.number().finite().min(0).max(1_000_000_000),
  assignments: z.array(assignmentSchema).max(100).default([]),
});

const participantSchema = z.object({
  id: z.string().max(100),
  name: z.string().min(1).max(120),
  displayOrder: z.number().int().min(0).max(1000).default(0),
  phone: z.string().max(40).optional(),
});

const chargesSchema = z.object({
  taxRate: z.number().finite().min(0).max(100).default(0),
  taxBasis: z.enum(["after_discount", "before_discount", "custom"]).default("after_discount"),
  customTaxBase: z.number().finite().min(0).optional(),
  serviceRate: z.number().finite().min(0).max(100).default(0),
  serviceBasis: z.enum(["before_discount", "after_discount", "custom"]).default("before_discount"),
  customServiceBase: z.number().finite().min(0).optional(),
  discountType: z.enum(["percentage", "fixed"]).default("percentage"),
  discountValue: z.number().finite().min(0).max(1_000_000_000).default(0),
  additionalFee: z.number().finite().min(0).max(1_000_000_000).default(0),
  roundingStep: z.union([z.literal(1), z.literal(100), z.literal(500), z.literal(1000)]).default(1),
  roundingMode: z.enum(["nearest", "up", "down"]).default("nearest"),
});

const payloadSchema = z.object({
  bill: z.object({
    participants: z.array(participantSchema).min(1).max(100),
    items: z.array(itemSchema).max(200),
    charges: chargesSchema.optional(),
  }),
  charges: chargesSchema.optional(),
});

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rl = checkRateLimit(`bills_calc:${clientIp}`, 60, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Terlalu banyak permintaan. Coba lagi nanti." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    const rawBody = await req.json();
    const parsed = payloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Payload tagihan tidak valid." },
        { status: 400 }
      );
    }

    const { bill, charges } = parsed.data;
    const effectiveCharges: BillCharges = charges ||
      bill.charges || {
        taxRate: 0,
        taxBasis: "after_discount",
        serviceRate: 0,
        serviceBasis: "before_discount",
        discountType: "percentage",
        discountValue: 0,
        additionalFee: 0,
        roundingStep: 1,
        roundingMode: "nearest",
      };

    const calculation = calculateBill(
      bill.participants as Participant[],
      bill.items as BillItem[],
      effectiveCharges
    );

    return NextResponse.json({
      success: true,
      calculation,
      serverTimestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Bill calculation API error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat menghitung tagihan di server." },
      { status: 500 }
    );
  }
}
