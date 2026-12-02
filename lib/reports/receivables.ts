import { StoredBillRecord } from "../storage/bill-storage";
import { HostPaymentProfile } from "../types/bill";
import { formatCurrency } from "../utils";

export interface PersonReceivable {
  key: string;
  name: string;
  totalOwed: number;
  currency: string;
  billCount: number;
  entries: {
    billId: string;
    billTitle: string;
    date: string;
    amount: number;
    participantId: string;
  }[];
}

export interface ReceivablesOverview {
  totalPendingAmount: number;
  unpaidBillsCount: number;
  pendingPeopleCount: number;
  byPerson: PersonReceivable[];
}

/**
 * Aggregates all unpaid participant amounts across bills (grouped by normalized name + currency).
 */
export function computeReceivables(bills: StoredBillRecord[]): ReceivablesOverview {
  const personMap = new Map<string, PersonReceivable>();
  let totalPendingAmount = 0;
  let unpaidBillsCount = 0;

  for (const rec of bills) {
    const currency = rec.bill.currency || "IDR";
    const pendingParticipants = (rec.result?.participants || []).filter(
      (p) => p.paymentStatus !== "paid" && p.finalTotal > 0
    );

    if (pendingParticipants.length > 0) {
      unpaidBillsCount++;
    }

    for (const p of pendingParticipants) {
      totalPendingAmount += p.finalTotal;
      const cleanName = p.name.trim();
      const key = `${cleanName.toLowerCase()}__${currency}`;

      const existing = personMap.get(key);
      const entry = {
        billId: rec.id,
        billTitle: rec.bill.title,
        date: rec.bill.date || rec.updatedAt,
        amount: p.finalTotal,
        participantId: p.participantId,
      };

      if (existing) {
        existing.totalOwed += p.finalTotal;
        existing.billCount += 1;
        existing.entries.push(entry);
      } else {
        personMap.set(key, {
          key,
          name: cleanName,
          totalOwed: p.finalTotal,
          currency,
          billCount: 1,
          entries: [entry],
        });
      }
    }
  }

  const byPerson = Array.from(personMap.values()).sort(
    (a, b) => b.totalOwed - a.totalOwed
  );

  return {
    totalPendingAmount,
    unpaidBillsCount,
    pendingPeopleCount: byPerson.length,
    byPerson,
  };
}

export function generateCombinedWhatsAppReminder(
  person: PersonReceivable,
  profile?: HostPaymentProfile | null
): string {
  const lines: string[] = [];
  lines.push(`Halo ${person.name}! 👋`);
  lines.push(
    `Izin mengingatkan rincian patungan yang belum lunas (${person.billCount} tagihan):`
  );
  lines.push("");

  person.entries.forEach((e, i) => {
    lines.push(
      `${i + 1}. *${e.billTitle}* (${e.date}) — *${formatCurrency(e.amount, person.currency)}*`
    );
  });

  lines.push("");
  lines.push(
    `💰 *Total Tagihan: ${formatCurrency(person.totalOwed, person.currency)}*`
  );

  if (profile && profile.accounts.length > 0) {
    lines.push("");
    lines.push(`💳 *Transfer ke${profile.hostName ? ` (${profile.hostName})` : ""}:*`);
    profile.accounts.forEach((acc) => {
      lines.push(
        `• ${acc.provider}: ${acc.accountNumber}${acc.accountHolder ? ` a.n ${acc.accountHolder}` : ""}`
      );
    });
  }

  lines.push("");
  lines.push("Terima kasih banyak ya! 🙏");
  return lines.join("\n");
}
