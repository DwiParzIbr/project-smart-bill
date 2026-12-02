"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  StoredBillRecord,
  getHostPaymentProfile,
  updatePaymentStatus,
} from "@/lib/storage/bill-storage";
import { findSavedPhoneByName } from "@/lib/storage/preferences-storage";
import {
  computeReceivables,
  generateCombinedWhatsAppReminder,
  PersonReceivable,
} from "@/lib/reports/receivables";
import { buildWhatsAppUrl } from "@/lib/sharing/share-utils";
import { formatCurrency, formatDateIndonesian } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import {
  CheckCircle2,
  MessageCircle,
  Copy,
  CheckCheck,
  Wallet,
  ExternalLink,
} from "lucide-react";

interface ReceivablesTabProps {
  bills: StoredBillRecord[];
  onRefresh: () => Promise<void>;
}

export function ReceivablesTab({ bills, onRefresh }: ReceivablesTabProps) {
  const { toast } = useToast();
  const overview = useMemo(() => computeReceivables(bills), [bills]);

  const handleCopyReminder = async (person: PersonReceivable) => {
    const profile = getHostPaymentProfile();
    const text = generateCombinedWhatsAppReminder(person, profile);
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      toast(`Pengingat gabungan untuk ${person.name} disalin!`);
    }
  };

  const handleOpenWhatsApp = (person: PersonReceivable) => {
    const profile = getHostPaymentProfile();
    const text = generateCombinedWhatsAppReminder(person, profile);
    const savedPhone = findSavedPhoneByName(person.name) || "";
    const url = buildWhatsAppUrl(savedPhone, text);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleMarkPersonPaidAll = async (person: PersonReceivable) => {
    for (const entry of person.entries) {
      await updatePaymentStatus(entry.billId, entry.participantId, "paid");
    }
    await onRefresh();
    toast(`Semua tagihan atas nama ${person.name} ditandai lunas!`);
  };

  if (overview.byPerson.length === 0) {
    return (
      <div className="p-10 text-center bg-white dark:bg-slate-900 border border-dashed border-emerald-200 dark:border-emerald-900 rounded-3xl space-y-2.5">
        <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" aria-hidden="true" />
        <p className="text-sm font-bold text-slate-800 dark:text-white">
          Semua Tagihan Sudah Lunas!
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
          Tidak ada teman yang memiliki tunggakan patungan saat ini.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Overview Summary */}
      <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-200 dark:border-amber-800 rounded-3xl flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Total Belum Terkumpul
            </p>
            <p className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
              {formatCurrency(overview.totalPendingAmount, "IDR")}
            </p>
            <p className="text-xs text-amber-800/80 dark:text-amber-300/80">
              {overview.pendingPeopleCount} orang dari {overview.unpaidBillsCount} tagihan
            </p>
          </div>
        </div>
      </div>

      {/* Per-Person Cards */}
      <div className="space-y-3">
        {overview.byPerson.map((person) => (
          <div
            key={person.key}
            className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-extrabold text-sm flex items-center justify-center shrink-0">
                  {person.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-slate-900 dark:text-white text-base truncate">
                    {person.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {person.billCount} tagihan belum dibayar
                  </p>
                </div>
              </div>

              <div className="text-right shrink-0">
                <span className="text-lg font-extrabold text-amber-700 dark:text-amber-400 tabular-nums">
                  {formatCurrency(person.totalOwed, person.currency)}
                </span>
              </div>
            </div>

            {/* Individual bills list */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              {person.entries.map((entry) => (
                <Link
                  key={`${entry.billId}_${entry.participantId}`}
                  href={`/bill/${entry.billId}/result`}
                  className="flex items-center justify-between text-xs py-1 px-2 -mx-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors gap-2"
                >
                  <span className="text-slate-600 dark:text-slate-300 truncate">
                    • {entry.billTitle}{" "}
                    <span className="text-slate-400">
                      ({formatDateIndonesian(entry.date)})
                    </span>
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums shrink-0">
                    {formatCurrency(entry.amount, person.currency)}
                  </span>
                </Link>
              ))}
            </div>

            {/* Actions */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenWhatsApp(person)}
                className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 min-touch-target transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tagih WA</span>
                <ExternalLink className="w-3 h-3 opacity-80" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => handleCopyReminder(person)}
                aria-label={`Salin pengingat untuk ${person.name}`}
                className="p-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl min-touch-target flex items-center justify-center transition-colors"
              >
                <Copy className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => handleMarkPersonPaidAll(person)}
                className="py-2 px-3 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 font-bold rounded-xl text-xs flex items-center gap-1 min-touch-target transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lunas</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
