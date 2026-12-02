"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  Camera,
  Edit3,
  Receipt,
  ChevronRight,
  Zap,
  Clock,
  Cloud,
  FileEdit,
  X,
  Users,
  Wallet,
  Sparkles,
} from "lucide-react";
import {
  getAllBills,
  getDraft,
  clearDraft,
  getUserProfile,
  StoredBillRecord,
} from "@/lib/storage/bill-storage";
import { BILL_CATEGORIES, BillData } from "@/lib/types/bill";
import { UserProfile } from "@/lib/types/user";
import { computeReceivables } from "@/lib/reports/receivables";
import { formatCurrency, formatDateIndonesian } from "@/lib/utils";
import { DashboardSkeleton } from "@/components/ui/skeleton";

export default function HomePage() {
  const [bills, setBills] = useState<StoredBillRecord[]>([]);
  const [activeDraft, setActiveDraft] = useState<BillData | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setUserProfile(getUserProfile());

    Promise.all([getAllBills(), getDraft()]).then(([list, draft]) => {
      setBills(list);
      if (draft && (draft.items.length > 0 || (draft.title && draft.title !== "Makan Bersama"))) {
        setActiveDraft(draft);
      }
      setLoading(false);
    });
  }, []);

  const recentBills = useMemo(() => bills.slice(0, 4), [bills]);
  const receivables = useMemo(() => computeReceivables(bills), [bills]);

  const greetingName = userProfile?.name?.trim()
    ? userProfile.name.trim().split(" ")[0]
    : null;

  const handleDismissDraft = async () => {
    await clearDraft();
    setActiveDraft(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-28 pt-4">
      <main className="max-w-xl mx-auto px-4 space-y-5">
        {/* Hero Greeting */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider">
              {greetingName ? `Halo, ${greetingName}` : "Smart Bill Splitter"}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight mt-0.5 text-balance">
              Mau bagi tagihan apa hari ini?
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Hitung tagihan bareng secara adil, cepat, dan transparan tanpa ribet.
            </p>
          </div>

          {userProfile?.isCloudSynced && (
            <Link
              href="/profile"
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-full text-[11px] font-bold shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cloud</span>
            </Link>
          )}
        </div>

        {/* Resume Draft Banner */}
        {activeDraft && (
          <div className="p-3.5 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 rounded-2xl flex items-center justify-between gap-3 animate-in fade-in duration-200">
            <Link
              href="/create"
              className="flex items-center gap-3 min-w-0 flex-1 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xl"
            >
              <div className="w-10 h-10 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <FileEdit className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-sky-950 dark:text-sky-100 truncate group-hover:underline">
                  Lanjutkan Draft: {activeDraft.title || "Tanpa Judul"}
                </p>
                <p className="text-[11px] text-sky-700 dark:text-sky-300">
                  {activeDraft.items.length} menu • {activeDraft.participants.length} peserta tersimpan
                </p>
              </div>
            </Link>
            <button
              type="button"
              onClick={handleDismissDraft}
              aria-label="Hapus draft tersimpan"
              className="p-2 text-sky-600 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-900/60 rounded-xl transition-colors min-touch-target flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Primary Action Cards */}
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            {/* Scan Struk Card */}
            <Link
              href="/scan"
              className="p-4 sm:p-5 bg-gradient-to-tr from-sky-600 via-sky-500 to-cyan-500 text-white rounded-3xl shadow-lg shadow-sky-500/20 transition-transform active:scale-98 group min-touch-target flex flex-col justify-between h-36 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-500"
            >
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-white/20 backdrop-blur-xs flex items-center justify-center">
                  <Camera className="w-5 h-5 text-white" aria-hidden="true" />
                </div>
                <span className="text-[10px] font-bold bg-white/20 px-2 py-0.5 rounded-full">
                  AI OCR
                </span>
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                  Scan Struk
                </h2>
                <p className="text-[11px] sm:text-xs text-sky-100 mt-0.5 line-clamp-2">
                  Foto struk & baca menu otomatis
                </p>
              </div>
            </Link>

            {/* Input Manual Card */}
            <Link
              href="/create"
              className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-300 dark:hover:border-sky-700 text-slate-900 dark:text-white rounded-3xl shadow-xs transition-colors active:scale-98 group min-touch-target flex flex-col justify-between h-36 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <div className="flex items-center justify-between">
                <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center">
                  <Edit3 className="w-5 h-5" aria-hidden="true" />
                </div>
                <span className="text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 px-2 py-0.5 rounded-full">
                  Detail
                </span>
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                  Input Manual
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  Ketik menu & bagi per pesanan
                </p>
              </div>
            </Link>
          </div>

          {/* Quick Split 1-Screen Banner */}
          <Link
            href="/quick-split"
            className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-300 dark:hover:border-amber-700 rounded-2xl shadow-xs transition-colors flex items-center justify-between gap-3 group min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Bagi Cepat (1 Layar)
                  </h2>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                    5 Detik
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Langsung bagi rata total tagihan tanpa perlu ketik menu
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors shrink-0" aria-hidden="true" />
          </Link>
        </div>

        {/* Unpaid Receivables Summary Widget (shown when user has unpaid bills) */}
        {!loading && receivables.unpaidBillsCount > 0 && (
          <Link
            href="/history?tab=receivables"
            className="block p-4 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-200/90 dark:border-amber-800/80 rounded-3xl shadow-xs hover:border-amber-300 dark:hover:border-amber-700 transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Belum Terkumpul ({receivables.unpaidBillsCount} Tagihan)
                  </p>
                  <p className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {formatCurrency(receivables.totalPendingAmount, "IDR")}
                  </p>
                  <p className="text-xs text-amber-800/80 dark:text-amber-300/80 flex items-center gap-1 mt-0.5">
                    <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{receivables.pendingPeopleCount} teman belum melunasi</span>
                  </p>
                </div>
              </div>
              <span className="px-3 py-1.5 bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-xl text-xs font-bold shrink-0 group-hover:bg-amber-600 group-hover:text-white group-hover:border-amber-600 transition-colors">
                Tagih
              </span>
            </div>
          </Link>
        )}

        {/* Feature Highlights only for first-time users with 0 bills */}
        {!loading && bills.length === 0 && (
          <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">100% Adil</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Pajak proporsional</div>
            </div>
            <div className="p-2 space-y-1 border-x border-slate-100 dark:border-slate-800">
              <div className="font-bold text-slate-900 dark:text-white">Zero-Drift</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Tanpa error desimal</div>
            </div>
            <div className="p-2 space-y-1">
              <div className="font-bold text-slate-900 dark:text-white">Cloud & Offline</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">PWA installable</div>
            </div>
          </div>
        )}

        {/* Recent Bills Section */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Tagihan Terakhir
            </h2>
            <Link
              href="/history"
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded"
            >
              <span>Semua Riwayat</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <DashboardSkeleton />
          ) : recentBills.length === 0 ? (
            <div className="p-8 bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl text-center space-y-2">
              <Receipt className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" aria-hidden="true" />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Belum ada riwayat tagihan.
              </p>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Mulai split bill pertama Anda dengan Scan Struk, Input Manual, atau Bagi Cepat!
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {recentBills.map((rec) => {
                const allPaid = rec.result.participants.every(
                  (p) => p.paymentStatus === "paid"
                );
                const paidCount = rec.result.participants.filter(
                  (p) => p.paymentStatus === "paid"
                ).length;
                const catMeta = BILL_CATEGORIES.find(
                  (c) => c.id === (rec.bill.category || "food")
                );

                return (
                  <Link
                    key={rec.id}
                    href={`/bill/${rec.id}/result`}
                    className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xs hover:border-sky-300 dark:hover:border-sky-700 transition-colors flex items-center justify-between gap-3 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900 dark:text-white text-sm truncate">
                          {rec.bill.title}
                        </span>
                        {catMeta && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border shrink-0 ${catMeta.bgClass}`}
                          >
                            {catMeta.shortLabel}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <span>{formatDateIndonesian(rec.bill.date || rec.updatedAt)}</span>
                        <span aria-hidden="true">•</span>
                        <span>{rec.result.participants.length} Orang</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-slate-900 dark:text-white text-sm tabular-nums">
                        {formatCurrency(
                          rec.result.finalGrandTotal,
                          rec.bill.currency
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 border ${
                          allPaid
                            ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                            : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                        }`}
                      >
                        {!allPaid && <Clock className="w-2.5 h-2.5" aria-hidden="true" />}
                        {allPaid
                          ? "Lunas"
                          : `${paidCount}/${rec.result.participants.length} Lunas`}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Shortcut to Trip Ledger */}
        <Link
          href="/history?tab=trips"
          className="p-4 bg-gradient-to-r from-indigo-50 to-sky-50 dark:from-indigo-950/40 dark:to-sky-950/40 border border-indigo-200/80 dark:border-indigo-800/80 rounded-2xl flex items-center justify-between gap-3 hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-indigo-950 dark:text-indigo-100">
                Mode Trip & Acara Multi-Tagihan
              </p>
              <p className="text-[11px] text-indigo-700/80 dark:text-indigo-300/80 truncate">
                Gabungkan beberapa struk liburan jadi 1 ringkasan transfer
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-indigo-400 shrink-0" aria-hidden="true" />
        </Link>
      </main>
    </div>
  );
}
