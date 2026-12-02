"use client";

import React from "react";
import { ArrowRight, Calculator } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface StickySummaryBarProps {
  itemCount: number;
  participantCount: number;
  estimatedTotal: number;
  currency?: string;
  currentStep: number;
  totalSteps: number;
  onNext: () => void;
  onBack?: () => void;
  isNextDisabled?: boolean;
  isEditMode?: boolean;
}

export function StickySummaryBar({
  itemCount,
  participantCount,
  estimatedTotal,
  currency = "IDR",
  currentStep,
  totalSteps,
  onNext,
  onBack,
  isNextDisabled = false,
  isEditMode = false,
}: StickySummaryBarProps) {
  const isFinalStep = currentStep === totalSteps;

  return (
    <div className="fixed bottom-0 inset-x-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
      <div className="max-w-md sm:max-w-2xl mx-auto flex items-center justify-between gap-3">
        {/* Summary Info */}
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
            <span>{participantCount} Orang</span>
            <span aria-hidden="true">•</span>
            <span>{itemCount} Menu</span>
          </div>
          <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate tabular-nums">
            {formatCurrency(estimatedTotal, currency)}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 shrink-0">
          {onBack && currentStep > 1 && (
            <button
              type="button"
              onClick={onBack}
              className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-sm hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 transition-colors flex items-center justify-center shadow-xs min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              Kembali
            </button>
          )}

          <button
            type="button"
            onClick={onNext}
            disabled={isNextDisabled}
            className={`h-11 px-5 rounded-xl font-bold text-sm text-white shadow-md transition-colors flex items-center justify-center gap-2 active:scale-95 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-500 ${
              isNextDisabled
                ? "bg-slate-300 dark:bg-slate-700 cursor-not-allowed text-slate-500 dark:text-slate-400 shadow-none"
                : isFinalStep
                ? "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-emerald-600/25"
                : "bg-sky-600 hover:bg-sky-700 shadow-sky-600/25"
            }`}
          >
            {isFinalStep ? (
              <>
                <Calculator className="w-4 h-4" aria-hidden="true" />
                <span>{isEditMode ? "Simpan Perubahan" : "Lihat Hasil Split"}</span>
              </>
            ) : (
              <>
                <span>Lanjut</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
