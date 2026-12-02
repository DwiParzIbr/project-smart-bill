import { StoredBillRecord } from "../storage/bill-storage";
import { TripEvent } from "../types/bill";
import { formatCurrency } from "../utils";

export interface TripSettlement {
  fromName: string;
  toName: string;
  amount: number;
}

export interface TripPersonBalance {
  name: string;
  totalPaidUpfront: number;
  totalConsumed: number;
  netBalance: number; // positive = should receive money, negative = owes money
}

export interface TripLedgerResult {
  totalSpend: number;
  billCount: number;
  currency: string;
  balances: TripPersonBalance[];
  settlements: TripSettlement[];
}

/**
 * Combines multiple bills in a Trip / Event into 1 unified debt simplification plan.
 */
export function computeTripLedger(bills: StoredBillRecord[]): TripLedgerResult {
  if (bills.length === 0) {
    return {
      totalSpend: 0,
      billCount: 0,
      currency: "IDR",
      balances: [],
      settlements: [],
    };
  }

  const currency = bills[0].bill.currency || "IDR";
  const peopleMap = new Map<
    string,
    { name: string; totalPaidUpfront: number; totalConsumed: number }
  >();

  const ensurePerson = (rawName: string) => {
    const clean = rawName.trim() || "Peserta";
    const key = clean.toLowerCase();
    let entry = peopleMap.get(key);
    if (!entry) {
      entry = { name: clean, totalPaidUpfront: 0, totalConsumed: 0 };
      peopleMap.set(key, entry);
    }
    return entry;
  };

  let totalSpend = 0;

  for (const rec of bills) {
    const billTotal = rec.result?.finalGrandTotal || 0;
    totalSpend += billTotal;

    // 1. Add consumed amounts per participant
    for (const p of rec.result?.participants || []) {
      const entry = ensurePerson(p.name);
      entry.totalConsumed += p.finalTotal;
    }

    // 2. Add upfront paid amounts
    const participantNameById = new Map<string, string>();
    (rec.bill.participants || []).forEach((p) => {
      participantNameById.set(p.id, p.name);
    });

    if (rec.bill.payers && rec.bill.payers.length > 0) {
      for (const payer of rec.bill.payers) {
        const name = participantNameById.get(payer.participantId);
        if (name && payer.amount > 0) {
          const entry = ensurePerson(name);
          entry.totalPaidUpfront += payer.amount;
        }
      }
    } else if (rec.bill.participants && rec.bill.participants.length > 0) {
      // Default: first participant fronted the whole bill
      const first = ensurePerson(rec.bill.participants[0].name);
      first.totalPaidUpfront += billTotal;
    }
  }

  const balances: TripPersonBalance[] = Array.from(peopleMap.values())
    .map((p) => ({
      name: p.name,
      totalPaidUpfront: Math.round(p.totalPaidUpfront),
      totalConsumed: Math.round(p.totalConsumed),
      netBalance: Math.round(p.totalPaidUpfront - p.totalConsumed),
    }))
    .sort((a, b) => b.netBalance - a.netBalance);

  // Greedy minimum transfers settlement
  const debtors = balances
    .filter((b) => b.netBalance < -1)
    .map((b) => ({ name: b.name, amount: Math.abs(b.netBalance) }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.netBalance > 1)
    .map((b) => ({ name: b.name, amount: b.netBalance }))
    .sort((a, b) => b.amount - a.amount);

  const settlements: TripSettlement[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const transfer = Math.min(debtors[i].amount, creditors[j].amount);
    if (transfer > 0) {
      settlements.push({
        fromName: debtors[i].name,
        toName: creditors[j].name,
        amount: transfer,
      });
    }
    debtors[i].amount -= transfer;
    creditors[j].amount -= transfer;

    if (debtors[i].amount <= 1) i++;
    if (creditors[j].amount <= 1) j++;
  }

  return {
    totalSpend: Math.round(totalSpend),
    billCount: bills.length,
    currency,
    balances,
    settlements,
  };
}

export function generateTripWhatsAppSummary(
  trip: TripEvent,
  tripBills: StoredBillRecord[],
  ledger: TripLedgerResult
): string {
  const lines: string[] = [];
  lines.push(`🧳 *REKAP TRIP / ACARA: ${trip.name.toUpperCase()}*`);
  lines.push(`Total Pengeluaran: *${formatCurrency(ledger.totalSpend, ledger.currency)}* (${ledger.billCount} tagihan)`);
  lines.push("━━━━━━━━━━━━━━━━");

  lines.push("🧾 *Daftar Tagihan:*");
  tripBills.forEach((b, idx) => {
    lines.push(`${idx + 1}. ${b.bill.title}: ${formatCurrency(b.result.finalGrandTotal, b.bill.currency)}`);
  });

  lines.push("");
  lines.push("🔄 *Skema Transfer Gabungan (Cukup 1x Transfer):*");
  if (ledger.settlements.length === 0) {
    lines.push("✓ Semua sudah impas, tidak perlu transfer!");
  } else {
    ledger.settlements.forEach((s) => {
      lines.push(`• *${s.fromName}* ➔ Transfer *${formatCurrency(s.amount, ledger.currency)}* ke *${s.toName}*`);
    });
  }

  lines.push("");
  lines.push("_Dihitung otomatis via Smart Bill Splitter_");
  return lines.join("\n");
}
