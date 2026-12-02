import { describe, it, expect, beforeEach } from "vitest";
import { getCurrencySymbol } from "@/lib/utils";
import { computeReceivables, generateCombinedWhatsAppReminder } from "@/lib/reports/receivables";
import { computeTripLedger, generateTripWhatsAppSummary } from "@/lib/reports/trip-ledger";
import { StoredBillRecord } from "@/lib/storage/bill-storage";
import {
  saveAppPreferences,
  getAppPreferences,
  saveFriendGroup,
  findSavedPhoneByName,
  deleteFriendGroup,
} from "@/lib/storage/preferences-storage";

// Mock localStorage for Node environment
const store: Record<string, string> = {};
const mockLocalStorage = {
  getItem: (key: string) => (key in store ? store[key] : null),
  setItem: (key: string, value: string) => {
    store[key] = value;
  },
  removeItem: (key: string) => {
    delete store[key];
  },
  clear: () => {
    Object.keys(store).forEach((k) => delete store[k]);
  },
};

Object.defineProperty(globalThis, "window", {
  value: { localStorage: mockLocalStorage },
  writable: true,
});
Object.defineProperty(globalThis, "localStorage", {
  value: mockLocalStorage,
  writable: true,
});

function makeBillRecord(overrides: {
  id: string;
  title: string;
  participants: { id: string; name: string; finalTotal: number; paymentStatus: "paid" | "pending" }[];
  payers?: { participantId: string; amount: number }[];
  currency?: string;
}): StoredBillRecord {
  const total = overrides.participants.reduce((s, p) => s + p.finalTotal, 0);
  return {
    id: overrides.id,
    updatedAt: "2026-12-03T00:00:00Z",
    bill: {
      id: overrides.id,
      title: overrides.title,
      currency: overrides.currency || "IDR",
      date: "2026-12-03",
      category: "food",
      participants: overrides.participants.map((p, idx) => ({
        id: p.id,
        name: p.name,
        displayOrder: idx,
      })),
      items: [],
      charges: {
        taxRate: 0,
        taxBasis: "after_discount",
        serviceRate: 0,
        serviceBasis: "before_discount",
        discountType: "percentage",
        discountValue: 0,
        additionalFee: 0,
        roundingStep: 1,
        roundingMode: "nearest",
      },
      payers: overrides.payers,
      status: "calculated",
      createdAt: "2026-12-03T00:00:00Z",
      updatedAt: "2026-12-03T00:00:00Z",
    },
    result: {
      subtotal: total,
      discountAmount: 0,
      serviceChargeAmount: 0,
      taxAmount: 0,
      additionalFeeAmount: 0,
      rawGrandTotal: total,
      roundingAdjustment: 0,
      finalGrandTotal: total,
      isBalanced: true,
      discrepancy: 0,
      participants: overrides.participants.map((p) => ({
        participantId: p.id,
        name: p.name,
        itemSubtotal: p.finalTotal,
        items: [],
        proportionalDiscount: 0,
        proportionalService: 0,
        proportionalTax: 0,
        proportionalAdditionalFee: 0,
        rawTotal: p.finalTotal,
        roundingDiff: 0,
        finalTotal: p.finalTotal,
        paymentStatus: p.paymentStatus,
      })),
    },
  };
}

describe("Currency Symbol Helper", () => {
  it("returns correct symbols for supported currencies", () => {
    expect(getCurrencySymbol("IDR")).toBe("Rp");
    expect(getCurrencySymbol("USD")).toBe("$");
    expect(getCurrencySymbol("SGD")).toBe("S$");
    expect(getCurrencySymbol("MYR")).toBe("RM");
    expect(getCurrencySymbol("EUR")).toBe("EUR");
  });
});

describe("Cross-Bill Receivables Aggregation", () => {
  it("aggregates unpaid balances per person across multiple bills", () => {
    const bills = [
      makeBillRecord({
        id: "b1",
        title: "Makan Siang",
        participants: [
          { id: "p1", name: "Dwi", finalTotal: 50000, paymentStatus: "paid" },
          { id: "p2", name: "Budi", finalTotal: 60000, paymentStatus: "pending" },
        ],
      }),
      makeBillRecord({
        id: "b2",
        title: "Ngopi Sore",
        participants: [
          { id: "p1", name: "budi ", finalTotal: 35000, paymentStatus: "pending" },
          { id: "p2", name: "Siti", finalTotal: 40000, paymentStatus: "pending" },
        ],
      }),
    ];

    const overview = computeReceivables(bills);
    expect(overview.unpaidBillsCount).toBe(2);
    expect(overview.pendingPeopleCount).toBe(2);
    expect(overview.totalPendingAmount).toBe(135000);
    expect(overview.byPerson[0].name).toBe("Budi");
    expect(overview.byPerson[0].totalOwed).toBe(95000);
    expect(overview.byPerson[0].billCount).toBe(2);

    const waText = generateCombinedWhatsAppReminder(overview.byPerson[0]);
    expect(waText).toContain("Makan Siang");
    expect(waText).toContain("Ngopi Sore");
    expect(waText).toContain("Rp95.000");
  });
});

describe("Trip Multi-Bill Ledger & Debt Simplification", () => {
  it("combines multiple bills with different payers into minimal transfers", () => {
    // Bill 1 (Hotel): Alice paid 300k for Alice(100k), Bob(100k), Charlie(100k)
    // Bill 2 (Dinner): Bob paid 150k for Alice(50k), Bob(50k), Charlie(50k)
    // Net: Alice +150k, Bob 0, Charlie -150k => Only 1 transfer: Charlie -> Alice 150k!
    const tripBills = [
      makeBillRecord({
        id: "t1",
        title: "Hotel",
        participants: [
          { id: "a", name: "Alice", finalTotal: 100000, paymentStatus: "paid" },
          { id: "b", name: "Bob", finalTotal: 100000, paymentStatus: "pending" },
          { id: "c", name: "Charlie", finalTotal: 100000, paymentStatus: "pending" },
        ],
        payers: [{ participantId: "a", amount: 300000 }],
      }),
      makeBillRecord({
        id: "t2",
        title: "Dinner",
        participants: [
          { id: "a", name: "Alice", finalTotal: 50000, paymentStatus: "pending" },
          { id: "b", name: "Bob", finalTotal: 50000, paymentStatus: "paid" },
          { id: "c", name: "Charlie", finalTotal: 50000, paymentStatus: "pending" },
        ],
        payers: [{ participantId: "b", amount: 150000 }],
      }),
    ];

    const ledger = computeTripLedger(tripBills);
    expect(ledger.totalSpend).toBe(450000);
    expect(ledger.billCount).toBe(2);
    expect(ledger.settlements).toHaveLength(1);
    expect(ledger.settlements[0]).toEqual({
      fromName: "Charlie",
      toName: "Alice",
      amount: 150000,
    });

    const summary = generateTripWhatsAppSummary(
      {
        id: "trip_1",
        name: "Trip Bali",
        billIds: ["t1", "t2"],
        createdAt: "",
        updatedAt: "",
      },
      tripBills,
      ledger
    );
    expect(summary).toContain("TRIP BALI");
    expect(summary).toContain("Charlie");
    expect(summary).toContain("Alice");
  });
});

describe("Preferences & Friend Groups Storage", () => {
  beforeEach(() => {
    mockLocalStorage.clear();
  });

  it("persists app preferences and resolves WhatsApp phones from friend groups", () => {
    saveAppPreferences({ theme: "dark", defaultTaxRate: 11, defaultServiceRate: 5 });
    const prefs = getAppPreferences();
    expect(prefs.theme).toBe("dark");
    expect(prefs.defaultTaxRate).toBe(11);
    expect(prefs.defaultServiceRate).toBe(5);

    saveFriendGroup({
      id: "grp_1",
      name: "Tim Kantor",
      color: "bg-sky-100",
      members: [
        { name: "Andi", phone: "081234567890" },
        { name: "Rina" },
      ],
      createdAt: "",
      updatedAt: "",
    });

    expect(findSavedPhoneByName("andi")).toBe("081234567890");
    expect(findSavedPhoneByName("Rina")).toBeUndefined();

    const remaining = deleteFriendGroup("grp_1");
    expect(remaining).toHaveLength(0);
  });
});
