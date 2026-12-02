"use client";

import React, { Suspense, useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getAllBills,
  deleteBill,
  StoredBillRecord,
} from "@/lib/storage/bill-storage";
import { BILL_CATEGORIES, BillCategory } from "@/lib/types/bill";
import { computeReceivables } from "@/lib/reports/receivables";
import { formatCurrency, formatDateIndonesian, getBillTimestamp } from "@/lib/utils";
import { ReceivablesTab } from "@/components/history/receivables-tab";
import { TripLedgerTab } from "@/components/history/trip-ledger-tab";
import { DashboardSkeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  Receipt,
  Search,
  Trash2,
  ChevronRight,
  Clock,
  CheckCircle2,
  Calendar,
  Plus,
  ArrowUpDown,
  ChevronDown,
  X,
  Files,
  Wallet,
  Briefcase,
} from "lucide-react";

type HistoryMainTab = "bills" | "receivables" | "trips";

function HistoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const initialTab = (searchParams.get("tab") as HistoryMainTab) || "bills";
  const [activeTab, setActiveTab] = useState<HistoryMainTab>(
    ["bills", "receivables", "trips"].includes(initialTab) ? initialTab : "bills"
  );

  const [bills, setBills] = useState<StoredBillRecord[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "pending" | "completed">("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | BillCategory>("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "highest" | "lowest">("newest");
  const [loading, setLoading] = useState(true);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  useEffect(() => {
    const tabParam = searchParams.get("tab") as HistoryMainTab | null;
    if (tabParam && ["bills", "receivables", "trips"].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const loadData = async () => {
    const list = await getAllBills();
    setBills(list);
    setLoading(false);

    if (list.length > 0) {
      fetch("/api/bills/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bills: list }),
      }).catch(() => {});
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const receivables = useMemo(() => computeReceivables(bills), [bills]);

  const switchMainTab = (tab: HistoryMainTab) => {
    setActiveTab(tab);
    const url = tab === "bills" ? "/history" : `/history?tab=${tab}`;
    router.replace(url, { scroll: false });
  };

  const confirmDelete = async () => {
    if (deleteTargetId) {
      await deleteBill(deleteTargetId);
      setDeleteTargetId(null);
      await loadData();
      toast("Tagihan berhasil dihapus.", "info");
    }
  };

  const hasActiveFilter =
    search.trim().length > 0 || filter !== "all" || categoryFilter !== "all";

  const resetFilters = () => {
    setSearch("");
    setFilter("all");
    setCategoryFilter("all");
  };

  const filteredBills = useMemo(() => {
    return bills
      .filter((rec) => {
        const matchesSearch = rec.bill.title
          .toLowerCase()
          .includes(search.trim().toLowerCase());

        const allPaid = rec.result.participants.every(
          (p) => p.paymentStatus === "paid"
        );

        const matchesStatus =
          filter === "completed"
            ? allPaid
            : filter === "pending"
            ? !allPaid
            : true;

        const billCat: BillCategory = rec.bill.category || "food";
        const matchesCat =
          categoryFilter === "all" ? true : billCat === categoryFilter;

        return matchesSearch && matchesStatus && matchesCat;
      })
      .sort((a, b) => {
        if (sortBy === "newest") {
          const diff =
            getBillTimestamp(b.bill, b.updatedAt) -
            getBillTimestamp(a.bill, a.updatedAt);
          if (diff !== 0) return diff;
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
        }
        if (sortBy === "oldest") {
          const diff =
            getBillTimestamp(a.bill, a.updatedAt) -
            getBillTimestamp(b.bill, b.updatedAt);
          if (diff !== 0) return diff;
          return new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime();
        }
        if (sortBy === "highest") {
          return (b.result?.finalGrandTotal || 0) - (a.result?.finalGrandTotal || 0);
        }
        if (sortBy === "lowest") {
          return (a.result?.finalGrandTotal || 0) - (b.result?.finalGrandTotal || 0);
        }
        return 0;
      });
  }, [bills, search, filter, categoryFilter, sortBy]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-28 pt-4">
      <main className="max-w-xl mx-auto px-4 space-y-5">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Riwayat & Pelunasan
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Kelola tagihan, lacak piutang lintas transaksi, dan rekap trip bareng.
          </p>
        </div>

        {/* Main 3-Tab Switcher */}
        <div
          role="tablist"
          aria-label="Bagian riwayat"
          className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-2xl"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "bills"}
            onClick={() => switchMainTab("bills")}
            className={`py-2.5 px-2 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              activeTab === "bills"
                ? "bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Receipt className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tagihan ({bills.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "receivables"}
            onClick={() => switchMainTab("receivables")}
            className={`py-2.5 px-2 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              activeTab === "receivables"
                ? "bg-white dark:bg-slate-700 text-amber-700 dark:text-amber-300 shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Piutang</span>
            {receivables.pendingPeopleCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-amber-500 text-white font-extrabold tabular-nums">
                {receivables.pendingPeopleCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "trips"}
            onClick={() => switchMainTab("trips")}
            className={`py-2.5 px-2 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
              activeTab === "trips"
                ? "bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Trip / Acara</span>
          </button>
        </div>

        {/* Tab Content */}
        {loading ? (
          <DashboardSkeleton />
        ) : activeTab === "receivables" ? (
          <ReceivablesTab bills={bills} onRefresh={loadData} />
        ) : activeTab === "trips" ? (
          <TripLedgerTab allBills={bills} />
        ) : (
          <div className="space-y-4">
            {/* Search & Sort Controls */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Search className="w-4 h-4" aria-hidden="true" />
                </div>
                <input
                  type="text"
                  aria-label="Cari nama acara atau restoran"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama acara atau restoran…"
                  className="w-full pl-10 pr-9 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-slate-900 dark:text-white text-sm font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target shadow-2xs"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Hapus pencarian"
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="relative shrink-0">
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as "newest" | "oldest" | "highest" | "lowest")
                  }
                  className="appearance-none pl-8 pr-7 py-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-sky-500 focus:outline-none shadow-2xs cursor-pointer min-touch-target"
                  aria-label="Urutkan riwayat"
                >
                  <option value="newest">Terbaru</option>
                  <option value="oldest">Terlama</option>
                  <option value="highest">Terbesar</option>
                  <option value="lowest">Terkecil</option>
                </select>
                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              </div>
            </div>

            {/* Status Filter Pills */}
            <div className="flex gap-1.5 p-1 bg-slate-200/60 dark:bg-slate-800/70 rounded-xl">
              {[
                { id: "all", label: "Semua" },
                { id: "pending", label: "Belum Bayar" },
                { id: "completed", label: "Lunas" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id as "all" | "pending" | "completed")}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-colors min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    filter === tab.id
                      ? "bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Category Filter Chips */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar -mx-1 px-1">
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap border transition-colors ${
                  categoryFilter === "all"
                    ? "bg-slate-900 dark:bg-sky-600 text-white border-slate-900 dark:border-sky-600"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800"
                }`}
              >
                Semua Kategori
              </button>
              {BILL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap border transition-colors ${
                    categoryFilter === cat.id
                      ? "bg-sky-600 text-white border-sky-600"
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800"
                  }`}
                >
                  {cat.shortLabel}
                </button>
              ))}
            </div>

            {/* Bill List */}
            {filteredBills.length === 0 ? (
              hasActiveFilter && bills.length > 0 ? (
                <div className="p-10 text-center bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl space-y-3">
                  <Search className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Tidak ada tagihan yang cocok
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs mx-auto">
                    Coba ubah kata kunci pencarian atau reset filter kategori dan status.
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white text-xs font-bold rounded-xl transition-colors"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </button>
                </div>
              ) : (
                <div className="p-10 text-center bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl space-y-3">
                  <Receipt className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Belum ada riwayat tagihan
                  </p>
                  <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs mx-auto">
                    Buat tagihan baru dengan memotret struk atau memasukkan menu secara manual.
                  </p>
                  <Link
                    href="/create"
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Buat Tagihan Pertama</span>
                  </Link>
                </div>
              )
            ) : (
              <div className="space-y-3">
                {filteredBills.map((rec) => {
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
                    <div
                      key={rec.id}
                      className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs hover:border-sky-300 dark:hover:border-sky-700 transition-colors flex items-center justify-between gap-2 group"
                    >
                      <Link
                        href={`/bill/${rec.id}/result`}
                        className="flex-1 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xl"
                      >
                        <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                          <h3 className="font-bold text-slate-900 dark:text-white text-base truncate group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors">
                            {rec.bill.title}
                          </h3>
                          {catMeta && (
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${catMeta.bgClass}`}
                            >
                              {catMeta.shortLabel}
                            </span>
                          )}
                          {allPaid ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-full text-[10px] font-bold shrink-0">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              <span>Lunas</span>
                            </span>
                          ) : paidCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-full text-[10px] font-bold shrink-0">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              <span>
                                {paidCount}/{rec.result.participants.length} Lunas
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-full text-[10px] font-bold shrink-0">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              <span>Belum Bayar</span>
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                            {formatDateIndonesian(rec.bill.date || rec.updatedAt)}
                          </span>
                          <span aria-hidden="true">•</span>
                          <span>{rec.result.participants.length} Orang</span>
                          <span aria-hidden="true">•</span>
                          <span>{rec.bill.items.length} Menu</span>
                        </div>

                        <div className="mt-2 text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(
                            rec.result.finalGrandTotal,
                            rec.bill.currency
                          )}
                        </div>
                      </Link>

                      <div className="flex items-center gap-1 shrink-0">
                        <Link
                          href={`/create?duplicate=${rec.id}`}
                          aria-label={`Duplikat ${rec.bill.title}`}
                          title="Duplikat tagihan"
                          className="p-2 text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-xl transition-colors min-touch-target flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                        >
                          <Files className="w-4 h-4" aria-hidden="true" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTargetId(rec.id)}
                          className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-xl transition-colors min-touch-target flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                          aria-label={`Hapus ${rec.bill.title}`}
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <Link
                          href={`/bill/${rec.id}/result`}
                          aria-label={`Buka rincian ${rec.bill.title}`}
                          className="p-1 text-slate-300 dark:text-slate-600 group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors"
                        >
                          <ChevronRight className="w-5 h-5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={confirmDelete}
        title="Hapus Catatan Tagihan?"
        description="Riwayat tagihan ini beserta data perhitungan dan status pembayarannya akan dihapus secara permanen."
        confirmText="Ya, Hapus"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 max-w-xl mx-auto pt-8">
          <DashboardSkeleton />
        </div>
      }
    >
      <HistoryContent />
    </Suspense>
  );
}
