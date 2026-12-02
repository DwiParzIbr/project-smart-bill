"use client";

import React, { useMemo } from "react";
import { BillData } from "@/lib/types/bill";
import { calculateBill } from "@/lib/calculation/engine";
import { formatCurrency } from "@/lib/utils";
import { CheckCircle2, AlertTriangle } from "lucide-react";

interface StepReviewProps {
  bill: BillData;
}

export function StepReview({ bill }: StepReviewProps) {
  const result = useMemo(() => {
    return calculateBill(bill.participants, bill.items, bill.charges);
  }, [bill]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Review & Verifikasi Tagihan
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Periksa kembali rincian dan nominal akhir sebelum membagikan hasil ke peserta.
        </p>
      </div>

      {/* Grand Total Summary Card */}
      <div className="p-5 bg-gradient-to-br from-slate-900 to-slate-800 dark:from-slate-800 dark:to-slate-900 text-white rounded-3xl shadow-lg border border-slate-700/50 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider">
              Total Pembayaran
            </span>
            <h3 className="text-2xl sm:text-3xl font-extrabold mt-0.5 tabular-nums">
              {formatCurrency(result.finalGrandTotal, bill.currency)}
            </h3>
          </div>
          {result.isBalanced ? (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full text-xs font-semibold shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Total Pas</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full text-xs font-semibold shrink-0 tabular-nums">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Selisih: {result.discrepancy}</span>
            </div>
          )}
        </div>

        {/* Breakdown lines */}
        <div className="pt-3 border-t border-slate-700/80 space-y-1.5 text-xs text-slate-300 tabular-nums">
          <div className="flex justify-between">
            <span>Subtotal ({bill.items.length} menu)</span>
            <span className="font-semibold text-white">
              {formatCurrency(result.subtotal, bill.currency)}
            </span>
          </div>

          {result.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-400">
              <span>Diskon</span>
              <span className="font-semibold">
                -{formatCurrency(result.discountAmount, bill.currency)}
              </span>
            </div>
          )}

          {result.serviceChargeAmount > 0 && (
            <div className="flex justify-between">
              <span>Service Charge ({bill.charges.serviceRate}%)</span>
              <span className="font-semibold text-white">
                +{formatCurrency(result.serviceChargeAmount, bill.currency)}
              </span>
            </div>
          )}

          {result.taxAmount > 0 && (
            <div className="flex justify-between">
              <span>Pajak Restoran ({bill.charges.taxRate}%)</span>
              <span className="font-semibold text-white">
                +{formatCurrency(result.taxAmount, bill.currency)}
              </span>
            </div>
          )}

          {result.additionalFeeAmount > 0 && (
            <div className="flex justify-between">
              <span>Biaya Tambahan</span>
              <span className="font-semibold text-white">
                +{formatCurrency(result.additionalFeeAmount, bill.currency)}
              </span>
            </div>
          )}

          {result.roundingAdjustment !== 0 && (
            <div className="flex justify-between text-sky-300">
              <span>Penyesuaian Pembulatan</span>
              <span className="font-semibold">
                {result.roundingAdjustment > 0 ? "+" : ""}
                {formatCurrency(result.roundingAdjustment, bill.currency)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Breakdown per Participant */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          Nominal Masing-Masing Peserta ({result.participants.length} Orang)
        </h3>

        <div className="space-y-2.5">
          {result.participants.map((p) => (
            <div
              key={p.participantId}
              className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 font-bold text-xs flex items-center justify-center shrink-0">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                      {p.name}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {p.items.length} pesanan
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {formatCurrency(p.finalTotal, bill.currency)}
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                {p.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between text-[11px] gap-2">
                    <span className="truncate text-slate-700 dark:text-slate-300">
                      • {it.itemName}
                    </span>
                    <span className="font-medium shrink-0">
                      {formatCurrency(it.allocatedAmount, bill.currency)}
                    </span>
                  </div>
                ))}
                {(p.proportionalTax > 0 || p.proportionalService > 0) && (
                  <div className="flex justify-between text-[11px] text-slate-400 dark:text-slate-500">
                    <span>• Pajak & Layanan</span>
                    <span>
                      +{formatCurrency(p.proportionalTax + p.proportionalService, bill.currency)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
