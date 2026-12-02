import { BillData } from "../types/bill";
import { getAppPreferences } from "./preferences-storage";

export function createDefaultBill(): BillData {
  const prefs = getAppPreferences();
  return {
    id:
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `bill_${Date.now()}`,
    title: "Makan Bersama",
    currency: prefs.defaultCurrency || "IDR",
    date: new Date().toISOString().split("T")[0],
    category: "food",
    participants: [
      { id: "p1", name: "Saya", displayOrder: 0 },
      { id: "p2", name: "Teman 1", displayOrder: 1 },
    ],
    items: [],
    charges: {
      taxRate: prefs.defaultTaxRate ?? 10,
      taxBasis: "after_discount",
      serviceRate: prefs.defaultServiceRate ?? 0,
      serviceBasis: "before_discount",
      discountType: "percentage",
      discountValue: 0,
      additionalFee: 0,
      roundingStep: prefs.defaultRoundingStep || 1,
      roundingMode: "nearest",
    },
    status: "draft",
    source: "manual",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
