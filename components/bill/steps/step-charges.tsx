"use client";

import React from "react";
import {
  BillCharges,
  RoundingMode,
  RoundingStep,
  ServiceBasis,
  TaxBasis,
} from "@/lib/types/bill";
import {
  formatNumberInput,
  getCurrencySymbol,
  parseNumberInput,
} from "@/lib/utils";
import { Percent, ShieldCheck, Tag, PlusCircle, Coins } from "lucide-react";

interface StepChargesProps {
  charges: BillCharges;
  currency: string;
  onChange: (charges: BillCharges) => void;
}

export function StepCharges({ charges, currency, onChange }: StepChargesProps) {
  const currencySymbol = getCurrencySymbol(currency);

  const updateCharges = (patch: Partial<BillCharges>) => {
    onChange({ ...charges, ...patch });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Pajak, Layanan & Biaya Tambahan
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Atur persentase pajak restoran, service charge, diskon, dan pembulatan nominal.
        </p>
      </div>

      <div className="space-y-4">
        {/* Tax Card */}
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <Percent className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <label htmlFor="tax-rate" className="block text-sm font-bold text-slate-900 dark:text-white">
                  Pajak Restoran (PB1 / PPN)
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">Biasanya 10% atau 11%</p>
              </div>
            </div>
            <div className="flex items-center gap-1 w-24 shrink-0">
              <input
                id="tax-rate"
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                value={charges.taxRate || ""}
                onChange={(e) =>
                  updateCharges({ taxRate: parseFloat(e.target.value) || 0 })
                }
                placeholder="0"
                className="w-full px-2.5 py-2 text-right font-bold text-sm tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none min-touch-target"
              />
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">%</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs gap-2">
            <label htmlFor="tax-basis" className="text-slate-600 dark:text-slate-400">
              Dasar Pengenaan Pajak:
            </label>
            <select
              id="tax-basis"
              value={charges.taxBasis}
              onChange={(e) =>
                updateCharges({ taxBasis: e.target.value as TaxBasis })
              }
              className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none text-xs"
            >
              <option value="after_discount">Setelah Diskon</option>
              <option value="before_discount">Sebelum Diskon (Subtotal)</option>
            </select>
          </div>
        </div>

        {/* Service Charge Card */}
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <label htmlFor="service-rate" className="block text-sm font-bold text-slate-900 dark:text-white">
                  Service Charge
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">Biaya layanan tempat makan (opsional)</p>
              </div>
            </div>
            <div className="flex items-center gap-1 w-24 shrink-0">
              <input
                id="service-rate"
                type="number"
                inputMode="decimal"
                min="0"
                max="100"
                value={charges.serviceRate || ""}
                onChange={(e) =>
                  updateCharges({ serviceRate: parseFloat(e.target.value) || 0 })
                }
                placeholder="0"
                className="w-full px-2.5 py-2 text-right font-bold text-sm tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none min-touch-target"
              />
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">%</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs gap-2">
            <label htmlFor="service-basis" className="text-slate-600 dark:text-slate-400">
              Dasar Pengenaan Layanan:
            </label>
            <select
              id="service-basis"
              value={charges.serviceBasis}
              onChange={(e) =>
                updateCharges({ serviceBasis: e.target.value as ServiceBasis })
              }
              className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none text-xs"
            >
              <option value="before_discount">Subtotal Kotor</option>
              <option value="after_discount">Setelah Diskon</option>
            </select>
          </div>
        </div>

        {/* Discount Card */}
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Tag className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <label htmlFor="discount-val" className="block text-sm font-bold text-slate-900 dark:text-white">
                  Diskon Promosi
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">Voucher / potongan harga</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => updateCharges({ discountType: "percentage" })}
                  className={`px-2.5 py-1.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    charges.discountType === "percentage"
                      ? "bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  %
                </button>
                <button
                  type="button"
                  onClick={() => updateCharges({ discountType: "fixed" })}
                  className={`px-2.5 py-1.5 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                    charges.discountType === "fixed"
                      ? "bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-xs"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {currencySymbol}
                </button>
              </div>

              <input
                id="discount-val"
                type={charges.discountType === "percentage" ? "number" : "text"}
                inputMode={charges.discountType === "percentage" ? "decimal" : "numeric"}
                min="0"
                value={
                  charges.discountType === "percentage"
                    ? charges.discountValue || ""
                    : charges.discountValue > 0
                    ? formatNumberInput(charges.discountValue)
                    : ""
                }
                onChange={(e) => {
                  const val =
                    charges.discountType === "percentage"
                      ? parseFloat(e.target.value) || 0
                      : parseNumberInput(e.target.value);
                  updateCharges({ discountValue: val });
                }}
                placeholder="0"
                className="w-24 sm:w-28 px-2.5 py-2 text-right font-bold text-sm tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none min-touch-target"
              />
            </div>
          </div>
        </div>

        {/* Additional Fee */}
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                <PlusCircle className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <label htmlFor="additional-fee" className="block text-sm font-bold text-slate-900 dark:text-white">
                  Biaya Tambahan Lain
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400">Parkir, bungkus / takeaway, ongkir</p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span className="text-xs font-bold text-slate-400">{currencySymbol}</span>
              <input
                id="additional-fee"
                type="text"
                inputMode="numeric"
                value={charges.additionalFee > 0 ? formatNumberInput(charges.additionalFee) : ""}
                onChange={(e) =>
                  updateCharges({ additionalFee: parseNumberInput(e.target.value) })
                }
                placeholder="0"
                className="w-24 sm:w-28 px-2.5 py-2 text-right font-bold text-sm tabular-nums bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none min-touch-target"
              />
            </div>
          </div>
        </div>

        {/* Rounding Step & Mode */}
        <div className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl space-y-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <Coins className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Pembulatan Nominal</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Mempermudah transfer antar teman</p>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2 pt-1">
            {[
              { label: "Tanpa", step: 1 },
              { label: `${currencySymbol}100`, step: 100 },
              { label: `${currencySymbol}500`, step: 500 },
              { label: `${currencySymbol}1.000`, step: 1000 },
            ].map((opt) => (
              <button
                key={opt.step}
                type="button"
                onClick={() => updateCharges({ roundingStep: opt.step as RoundingStep })}
                className={`py-2 px-1 text-center font-bold text-xs rounded-xl border transition-colors min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  charges.roundingStep === opt.step
                    ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {charges.roundingStep > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <span className="text-slate-600 dark:text-slate-400">Arah Pembulatan:</span>
              <div className="flex bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5">
                {[
                  { label: "Terdekat", mode: "nearest" },
                  { label: "Ke Atas", mode: "up" },
                  { label: "Ke Bawah", mode: "down" },
                ].map((m) => (
                  <button
                    key={m.mode}
                    type="button"
                    onClick={() => updateCharges({ roundingMode: m.mode as RoundingMode })}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                      charges.roundingMode === m.mode
                        ? "bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
