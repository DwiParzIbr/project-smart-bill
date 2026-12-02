"use client";

import React from "react";
import { BILL_CATEGORIES, BillCategory, BillData } from "@/lib/types/bill";
import { Calendar, ReceiptText, DollarSign, Tag, AlertCircle } from "lucide-react";

interface StepInfoProps {
  bill: BillData;
  onChange: (updated: Partial<BillData>) => void;
  titleError?: string | null;
}

export function StepInfo({ bill, onChange, titleError }: StepInfoProps) {
  const activeCategory: BillCategory = bill.category || "food";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Informasi Tagihan
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Beri nama acara, pilih kategori, dan tentukan tanggal tagihan.
        </p>
      </div>

      <div className="space-y-4">
        {/* Title */}
        <div>
          <label
            htmlFor="bill-title"
            className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2"
          >
            Nama Acara / Restoran
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <ReceiptText className="w-5 h-5" aria-hidden="true" />
            </div>
            <input
              id="bill-title"
              name="bill-title"
              type="text"
              autoComplete="off"
              value={bill.title}
              onChange={(e) => onChange({ title: e.target.value })}
              placeholder="Contoh: Makan Malam di Solaria…"
              aria-invalid={Boolean(titleError)}
              className={`w-full pl-11 pr-4 py-3.5 bg-white dark:bg-slate-900 border rounded-2xl text-slate-900 dark:text-white font-medium focus:ring-2 focus:outline-none min-touch-target transition-colors ${
                titleError
                  ? "border-rose-400 focus:ring-rose-500 focus:border-rose-500"
                  : "border-slate-200 dark:border-slate-700 focus:ring-sky-500 focus:border-sky-500"
              }`}
            />
          </div>
          {titleError && (
            <p className="mt-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{titleError}</span>
            </p>
          )}
        </div>

        {/* Category Picker */}
        <div>
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
            <Tag className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            Kategori Tagihan
          </span>
          <div className="flex flex-wrap gap-2">
            {BILL_CATEGORIES.map((cat) => {
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onChange({ category: cat.id })}
                  aria-pressed={isSelected}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    isSelected
                      ? "bg-sky-600 text-white border-sky-600 shadow-xs"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-sky-300 dark:hover:border-sky-700"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Date & Currency grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="bill-date"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2"
            >
              Tanggal
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Calendar className="w-5 h-5" aria-hidden="true" />
              </div>
              <input
                id="bill-date"
                name="bill-date"
                type="date"
                value={bill.date}
                onChange={(e) => onChange({ date: e.target.value })}
                className="w-full pl-11 pr-4 py-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:outline-none min-touch-target"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="bill-currency"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2"
            >
              Mata Uang
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <DollarSign className="w-5 h-5" aria-hidden="true" />
              </div>
              <select
                id="bill-currency"
                name="bill-currency"
                value={bill.currency}
                onChange={(e) => onChange({ currency: e.target.value })}
                className="w-full pl-11 pr-4 py-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:outline-none min-touch-target appearance-none"
              >
                <option value="IDR">Rupiah (IDR - Rp)</option>
                <option value="USD">US Dollar (USD - $)</option>
                <option value="SGD">Singapore Dollar (SGD - S$)</option>
                <option value="MYR">Malaysian Ringgit (MYR - RM)</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
