"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Zap,
  Users,
  Minus,
  Plus,
  Copy,
  Check,
  Save,
  Sparkles,
} from "lucide-react";
import {
  BILL_CATEGORIES,
  BillCategory,
  BillData,
  FriendGroup,
  Participant,
  RoundingStep,
} from "@/lib/types/bill";
import {
  formatCurrency,
  formatNumberInput,
  getCurrencySymbol,
  parseNumberInput,
} from "@/lib/utils";
import { calculateBill } from "@/lib/calculation/engine";
import {
  saveCompletedBill,
  getHostPaymentProfile,
} from "@/lib/storage/bill-storage";
import {
  getAppPreferences,
  getFriendGroups,
} from "@/lib/storage/preferences-storage";
import { useToast } from "@/components/ui/toast";

export default function QuickSplitPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<BillCategory>("food");
  const [currency, setCurrency] = useState("IDR");
  const [rawSubtotal, setRawSubtotal] = useState("");
  const [peopleCount, setPeopleCount] = useState(4);
  const [customNames, setCustomNames] = useState<string[]>([]);
  const [taxRate, setTaxRate] = useState(0);
  const [serviceRate, setServiceRate] = useState(0);
  const [roundingStep, setRoundingStep] = useState<RoundingStep>(1);
  const [groups, setGroups] = useState<FriendGroup[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const prefs = getAppPreferences();
    setCurrency(prefs.defaultCurrency || "IDR");
    setTaxRate(prefs.defaultTaxRate ?? 0);
    setServiceRate(prefs.defaultServiceRate ?? 0);
    setRoundingStep(prefs.defaultRoundingStep || 1);
    setGroups(getFriendGroups());
  }, []);

  const subtotalNum = parseNumberInput(rawSubtotal);
  const currencySymbol = getCurrencySymbol(currency);

  const participants: Participant[] = useMemo(() => {
    const count = Math.max(1, peopleCount);
    return Array.from({ length: count }, (_, idx) => ({
      id: `qp_${idx + 1}`,
      name: customNames[idx]?.trim() || (idx === 0 ? "Saya" : `Teman ${idx}`),
      displayOrder: idx,
    }));
  }, [peopleCount, customNames]);

  const calculation = useMemo(() => {
    const items =
      subtotalNum > 0
        ? [
            {
              id: "quick_item_1",
              name: title.trim() || "Total Tagihan Patungan",
              quantity: 1,
              unitPrice: subtotalNum,
              totalPrice: subtotalNum,
              assignments: participants.map((p) => ({
                id: `qasg_${p.id}`,
                participantId: p.id,
                shareType: "equal" as const,
                shareValue: 1,
              })),
            },
          ]
        : [];

    return calculateBill(participants, items, {
      taxRate,
      taxBasis: "after_discount",
      serviceRate,
      serviceBasis: "before_discount",
      discountType: "percentage",
      discountValue: 0,
      additionalFee: 0,
      roundingStep,
      roundingMode: "nearest",
    });
  }, [subtotalNum, title, participants, taxRate, serviceRate, roundingStep]);

  const perPersonAmount =
    calculation.participants[0]?.finalTotal || 0;

  const applyGroup = (group: FriendGroup) => {
    if (group.members.length === 0) return;
    setPeopleCount(group.members.length);
    setCustomNames(group.members.map((m) => m.name));
    toast(`Grup "${group.name}" (${group.members.length} orang) diterapkan!`, "info");
  };

  const handleCopyWA = async () => {
    if (subtotalNum <= 0) {
      toast("Masukkan total tagihan terlebih dahulu.", "warning");
      return;
    }

    const profile = getHostPaymentProfile();
    const lines: string[] = [];
    lines.push(`⚡ *PATUNGAN CEPAT: ${(title.trim() || "Makan Bersama").toUpperCase()}*`);
    lines.push(`Total Tagihan: *${formatCurrency(calculation.finalGrandTotal, currency)}*`);
    if (taxRate > 0 || serviceRate > 0) {
      lines.push(
        `_(Termasuk${taxRate > 0 ? ` Pajak ${taxRate}%` : ""}${serviceRate > 0 ? ` Service ${serviceRate}%` : ""})_`
      );
    }
    lines.push(`Dibagi Rata: *${peopleCount} Orang*`);
    lines.push(`━━━━━━━━━━━━━━━━`);
    lines.push(`💸 *Per Orang: ${formatCurrency(perPersonAmount, currency)}*`);

    if (profile && profile.accounts.length > 0) {
      lines.push("");
      lines.push(`💳 *Transfer ke${profile.hostName ? ` (${profile.hostName})` : ""}:*`);
      profile.accounts.forEach((acc) => {
        lines.push(`• ${acc.provider}: ${acc.accountNumber}${acc.accountHolder ? ` a.n ${acc.accountHolder}` : ""}`);
      });
    }
    lines.push("");
    lines.push("_Dihitung via Smart Bill Splitter_");

    if (navigator.clipboard) {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      toast("Ringkasan Bagi Cepat disalin ke clipboard!");
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleSaveToHistory = async () => {
    if (subtotalNum <= 0) {
      toast("Masukkan total tagihan terlebih dahulu.", "warning");
      return;
    }

    const now = new Date().toISOString();
    const billId =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `bill_quick_${Date.now()}`;

    const bill: BillData = {
      id: billId,
      title: title.trim() || "Patungan Cepat",
      currency,
      date: now.split("T")[0],
      category,
      participants,
      items: [
        {
          id: `item_quick_${Date.now()}`,
          name: title.trim() || "Total Tagihan Patungan",
          quantity: 1,
          unitPrice: subtotalNum,
          totalPrice: subtotalNum,
          assignments: participants.map((p) => ({
            id: `asg_${p.id}`,
            participantId: p.id,
            shareType: "equal",
            shareValue: 1,
          })),
        },
      ],
      charges: {
        taxRate,
        taxBasis: "after_discount",
        serviceRate,
        serviceBasis: "before_discount",
        discountType: "percentage",
        discountValue: 0,
        additionalFee: 0,
        roundingStep,
        roundingMode: "nearest",
      },
      status: "calculated",
      source: "quick",
      createdAt: now,
      updatedAt: now,
    };

    await saveCompletedBill(bill, calculation);
    toast("Tersimpan ke Riwayat! Anda kini bisa melacak pelunasan per orang.");
    router.push(`/bill/${bill.id}/result`);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-24 pt-4">
      <main className="max-w-xl mx-auto px-4 space-y-5">
        {/* Top Navigation */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xl px-1"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Kembali</span>
          </button>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-full text-[11px] font-bold">
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Mode 1-Layar</span>
          </span>
        </div>

        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Bagi Cepat (Quick Split)
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Masukkan total struk & jumlah orang untuk langsung melihat bagian masing-masing.
          </p>
        </div>

        {/* Live Result Hero */}
        <div className="p-5 bg-gradient-to-tr from-slate-900 via-slate-800 to-sky-950 text-white rounded-3xl shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-400">
              Estimasi Per Orang
            </span>
            <span className="text-xs font-semibold text-slate-300 tabular-nums">
              {peopleCount} Orang
            </span>
          </div>
          <div className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums">
            {formatCurrency(perPersonAmount, currency)}
          </div>
          <div className="pt-2.5 border-t border-slate-700/80 flex items-center justify-between text-xs text-slate-300 tabular-nums">
            <span>Total Akhir (termasuk pajak/biaya)</span>
            <span className="font-bold text-white">
              {formatCurrency(calculation.finalGrandTotal, currency)}
            </span>
          </div>
        </div>

        {/* Input Card */}
        <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs space-y-4">
          {/* Total Bill Amount */}
          <div>
            <label
              htmlFor="quick-total"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
            >
              Total Tagihan (Subtotal)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-sm font-bold text-slate-400">
                  {currencySymbol}
                </span>
                <input
                  id="quick-total"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={rawSubtotal}
                  onChange={(e) => {
                    const num = parseNumberInput(e.target.value);
                    setRawSubtotal(num > 0 ? formatNumberInput(num) : "");
                  }}
                  placeholder="250.000"
                  className="w-full pl-11 pr-4 py-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-lg font-extrabold text-slate-900 dark:text-white tabular-nums focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none min-touch-target"
                />
              </div>
              <select
                aria-label="Pilih mata uang"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="px-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
              >
                <option value="IDR">IDR</option>
                <option value="USD">USD</option>
                <option value="SGD">SGD</option>
                <option value="MYR">MYR</option>
              </select>
            </div>
          </div>

          {/* People Counter */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                Jumlah Orang
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPeopleCount(Math.max(2, peopleCount - 1))}
                  aria-label="Kurangi jumlah orang"
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="w-8 text-center text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {peopleCount}
                </span>
                <button
                  type="button"
                  onClick={() => setPeopleCount(Math.min(50, peopleCount + 1))}
                  aria-label="Tambah jumlah orang"
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-6 gap-1.5">
              {[2, 3, 4, 5, 6, 8].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => {
                    setPeopleCount(num);
                    setCustomNames([]);
                  }}
                  className={`py-2 rounded-xl text-xs font-bold border transition-colors min-touch-target ${
                    peopleCount === num
                      ? "bg-sky-600 text-white border-sky-600"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>

            {/* 1-tap Friend Group shortcuts */}
            {groups.length > 0 && (
              <div className="pt-1 flex flex-wrap gap-1.5 items-center">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-sky-500" aria-hidden="true" />
                  Grup:
                </span>
                {groups.map((grp) => (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => applyGroup(grp)}
                    className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-[11px] font-bold hover:bg-sky-100 transition-colors"
                  >
                    {grp.name} ({grp.members.length})
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Optional Tax, Service & Rounding */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label
                htmlFor="quick-tax"
                className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1"
              >
                Pajak / PB1 (%)
              </label>
              <input
                id="quick-tax"
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                value={taxRate || ""}
                onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white tabular-nums focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
              />
            </div>

            <div>
              <label
                htmlFor="quick-service"
                className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1"
              >
                Service / Tip (%)
              </label>
              <input
                id="quick-service"
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                value={serviceRate || ""}
                onChange={(e) => setServiceRate(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white tabular-nums focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
              />
            </div>
          </div>

          <div>
            <span className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1.5">
              Pembulatan
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: "Tanpa", step: 1 },
                { label: `${currencySymbol}100`, step: 100 },
                { label: `${currencySymbol}500`, step: 500 },
                { label: `${currencySymbol}1.000`, step: 1000 },
              ].map((opt) => (
                <button
                  key={opt.step}
                  type="button"
                  onClick={() => setRoundingStep(opt.step as RoundingStep)}
                  className={`py-2 text-xs font-bold rounded-xl border transition-colors min-touch-target ${
                    roundingStep === opt.step
                      ? "bg-sky-600 text-white border-sky-600"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Optional Event Name & Category */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div>
              <label
                htmlFor="quick-title"
                className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1"
              >
                Nama Acara (Opsional)
              </label>
              <input
                id="quick-title"
                type="text"
                autoComplete="off"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Ngopi Sore Bareng…"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {BILL_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                    category === cat.id
                      ? "bg-sky-600 text-white border-sky-600"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {cat.shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopyWA}
            className="py-3.5 px-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-white font-bold rounded-2xl text-sm flex items-center justify-center gap-2 shadow-xs min-touch-target transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span className="text-emerald-600 dark:text-emerald-400">Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span>Salin Teks WA</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSaveToHistory}
            className="py-3.5 px-4 bg-sky-600 hover:bg-sky-700 active:scale-98 text-white font-bold rounded-2xl text-sm flex items-center justify-center gap-2 shadow-md shadow-sky-600/20 min-touch-target transition-colors"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>Simpan & Lacak Bayar</span>
          </button>
        </div>
      </main>
    </div>
  );
}
