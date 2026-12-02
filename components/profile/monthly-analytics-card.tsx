"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  BarChart3,
  CalendarDays,
  FileSpreadsheet,
  Copy,
  ArrowUpRight,
  PieChart,
} from "lucide-react";
import { BILL_CATEGORIES, BillCategory } from "@/lib/types/bill";
import { MonthSummary } from "@/lib/reports/monthly-summary";
import { formatCurrency, formatDateIndonesian } from "@/lib/utils";

interface MonthlyAnalyticsCardProps {
  monthlySummaries: MonthSummary[];
  selectedMonthKey: string;
  onSelectMonth: (key: string) => void;
  onExportExcel: (summary: MonthSummary) => void;
  onCopyText: (summary: MonthSummary) => void;
}

export function MonthlyAnalyticsCard({
  monthlySummaries,
  selectedMonthKey,
  onSelectMonth,
  onExportExcel,
  onCopyText,
}: MonthlyAnalyticsCardProps) {
  const activeMonthSummary = useMemo(() => {
    if (monthlySummaries.length === 0) return null;
    return (
      monthlySummaries.find((m) => m.monthKey === selectedMonthKey) ||
      monthlySummaries[0]
    );
  }, [monthlySummaries, selectedMonthKey]);

  // Up to 6 recent months ordered chronologically for bar chart
  const chartMonths = useMemo(() => {
    return [...monthlySummaries].slice(0, 6).reverse();
  }, [monthlySummaries]);

  const maxChartAmount = useMemo(() => {
    return Math.max(1, ...chartMonths.map((m) => m.totalAmount));
  }, [chartMonths]);

  // Category breakdown for the active month
  const categoryBreakdown = useMemo(() => {
    if (!activeMonthSummary) return [];
    const totals = new Map<BillCategory, { amount: number; count: number }>();

    for (const b of activeMonthSummary.bills) {
      const cat: BillCategory = b.bill.category || "food";
      const prev = totals.get(cat) || { amount: 0, count: 0 };
      totals.set(cat, {
        amount: prev.amount + (b.result?.finalGrandTotal || 0),
        count: prev.count + 1,
      });
    }

    const sumAll = Math.max(1, activeMonthSummary.totalAmount);
    return Array.from(totals.entries())
      .map(([catId, data]) => {
        const meta =
          BILL_CATEGORIES.find((c) => c.id === catId) ||
          BILL_CATEGORIES[BILL_CATEGORIES.length - 1];
        return {
          ...meta,
          amount: data.amount,
          count: data.count,
          percent: Math.round((data.amount / sumAll) * 100),
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [activeMonthSummary]);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-bold text-slate-900 dark:text-white text-sm truncate">
              Rekapan & Analitik Bulanan
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Tren pengeluaran, kategori & status pelunasan
            </p>
          </div>
        </div>
        {activeMonthSummary && (
          <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 rounded-full shrink-0">
            {activeMonthSummary.monthLabel}
          </span>
        )}
      </div>

      {monthlySummaries.length === 0 ? (
        <div className="p-6 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-2">
          <CalendarDays className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" aria-hidden="true" />
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Belum ada data tagihan bulanan
          </p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 max-w-xs mx-auto">
            Setelah Anda membuat dan menyimpan tagihan, grafik & ringkasan pengeluaran per bulan akan otomatis tercatat di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Interactive Bar Chart (last 6 months) */}
          {chartMonths.length > 0 && (
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                  Tren Pengeluaran ({chartMonths.length} Bulan)
                </span>
                <span className="text-[10px] text-slate-400">Ketuk batang untuk pilih bulan</span>
              </div>
              <div className="grid grid-cols-6 gap-2 items-end h-28 pt-2">
                {chartMonths.map((m) => {
                  const pct = Math.max(12, Math.round((m.totalAmount / maxChartAmount) * 100));
                  const isSelected = activeMonthSummary?.monthKey === m.monthKey;
                  const shortMonth = m.monthLabel.split(" ")[0].slice(0, 3);

                  return (
                    <button
                      key={m.monthKey}
                      type="button"
                      onClick={() => onSelectMonth(m.monthKey)}
                      aria-label={`Pilih bulan ${m.monthLabel}, total ${formatCurrency(m.totalAmount, "IDR")}`}
                      aria-pressed={isSelected}
                      className="flex flex-col items-center justify-end h-full gap-1.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg"
                    >
                      <div className="w-full flex-1 flex items-end justify-center">
                        <div
                          className={`w-full max-w-[34px] rounded-t-lg transition-all duration-300 ${
                            isSelected
                              ? "bg-gradient-to-t from-sky-600 to-cyan-400 shadow-sm shadow-sky-500/30"
                              : "bg-slate-200 dark:bg-slate-700 group-hover:bg-sky-300 dark:group-hover:bg-sky-700"
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-bold leading-none ${
                          isSelected
                            ? "text-sky-700 dark:text-sky-400"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {shortMonth}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Month Selector Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none -mx-1 px-1">
            {monthlySummaries.map((m) => (
              <button
                key={m.monthKey}
                type="button"
                onClick={() => onSelectMonth(m.monthKey)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  activeMonthSummary?.monthKey === m.monthKey
                    ? "bg-slate-900 dark:bg-sky-600 text-white shadow-xs"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {m.monthLabel} ({m.totalBills})
              </button>
            ))}
          </div>

          {activeMonthSummary && (
            <>
              {/* KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                    Total
                  </p>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 truncate tabular-nums">
                    {formatCurrency(activeMonthSummary.totalAmount, "IDR")}
                  </p>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                    Tagihan
                  </p>
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                    {activeMonthSummary.totalBills} sesi
                  </p>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                    Pelunasan
                  </p>
                  <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                    {activeMonthSummary.paidBills}/{activeMonthSummary.totalBills}{" "}
                    <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">Lunas</span>
                  </p>
                </div>

                <div className="p-3 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-100 dark:border-slate-800">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                    Rata-Rata
                  </p>
                  <p className="text-sm font-extrabold text-sky-700 dark:text-sky-400 mt-1 truncate tabular-nums">
                    {formatCurrency(activeMonthSummary.averagePerBill, "IDR")}
                  </p>
                </div>
              </div>

              {/* Category Breakdown */}
              {categoryBreakdown.length > 0 && (
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                    <PieChart className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>Distribusi Kategori</span>
                  </div>
                  <div className="space-y-2">
                    {categoryBreakdown.map((cat) => (
                      <div key={cat.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {cat.label}{" "}
                            <span className="text-slate-400 font-normal">({cat.count})</span>
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                            {formatCurrency(cat.amount, "IDR")}{" "}
                            <span className="text-[10px] text-slate-400 font-semibold">
                              {cat.percent}%
                            </span>
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{
                              width: `${Math.max(4, cat.percent)}%`,
                              backgroundColor: cat.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Export Actions */}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onExportExcel(activeMonthSummary)}
                  className="flex-1 py-2.5 px-3 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 active:scale-98 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 min-touch-target"
                >
                  <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
                  <span>Unduh Excel ({activeMonthSummary.monthKey})</span>
                </button>

                <button
                  type="button"
                  onClick={() => onCopyText(activeMonthSummary)}
                  className="py-2.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-98 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 min-touch-target"
                  title="Salin Ringkasan Teks"
                >
                  <Copy className="w-4 h-4 text-slate-500" aria-hidden="true" />
                  <span>Salin</span>
                </button>
              </div>

              {/* Bills in Month */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
                  <span>Daftar Tagihan {activeMonthSummary.monthLabel}</span>
                  <Link
                    href="/history"
                    className="text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-0.5 text-[11px]"
                  >
                    <span>Semua Riwayat</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </Link>
                </div>

                <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                  {activeMonthSummary.bills.map((b) => {
                    const isPaid = b.result.participants.every(
                      (p) => p.paymentStatus === "paid"
                    );
                    return (
                      <Link
                        key={b.id}
                        href={`/bill/${b.id}/result`}
                        className="p-3 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl flex items-center justify-between transition-colors group"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                            {b.bill.title}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {formatDateIndonesian(b.bill.date || b.updatedAt)} •{" "}
                            {b.bill.participants.length} orang
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                            {formatCurrency(b.result.finalGrandTotal, b.bill.currency)}
                          </p>
                          <span
                            className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded ${
                              isPaid
                                ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                                : "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            {isPaid ? "Lunas" : "Belum Lunas"}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
