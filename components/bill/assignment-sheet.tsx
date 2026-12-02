"use client";

import React, { useState, useEffect, useId } from "react";
import { X, Check, Users, Percent, Coins, PieChart, Minus, Plus } from "lucide-react";
import { BillItem, ItemAssignment, Participant, ShareType } from "@/lib/types/bill";
import {
  formatCurrency,
  formatNumberInput,
  getCurrencySymbol,
  parseNumberInput,
} from "@/lib/utils";
import { AlertDialog } from "@/components/ui/modal";

interface AssignmentSheetProps {
  isOpen: boolean;
  onClose: () => void;
  item: BillItem | null;
  participants: Participant[];
  currency?: string;
  onSave: (itemId: string, assignments: ItemAssignment[]) => void;
}

export function AssignmentSheet({
  isOpen,
  onClose,
  item,
  participants,
  currency = "IDR",
  onSave,
}: AssignmentSheetProps) {
  const titleId = useId();
  const [shareType, setShareType] = useState<ShareType>("equal");
  const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
  const [percentageValues, setPercentageValues] = useState<Record<string, number>>({});
  const [fixedValues, setFixedValues] = useState<Record<string, number>>({});
  const [portionValues, setPortionValues] = useState<Record<string, number>>({});
  const [showAlert, setShowAlert] = useState(false);

  const currencySymbol = getCurrencySymbol(currency);

  useEffect(() => {
    if (!item) return;

    if (item.assignments.length > 0) {
      setShareType(item.assignments[0].shareType);
      setSelectedParticipants(item.assignments.map((a) => a.participantId));

      const pVals: Record<string, number> = {};
      const fVals: Record<string, number> = {};
      const porVals: Record<string, number> = {};
      item.assignments.forEach((a) => {
        if (a.shareType === "percentage") pVals[a.participantId] = a.shareValue;
        if (a.shareType === "fixed") fVals[a.participantId] = a.shareValue;
        if (a.shareType === "portion") porVals[a.participantId] = a.shareValue;
      });
      setPercentageValues(pVals);
      setFixedValues(fVals);
      setPortionValues(porVals);
    } else {
      setShareType("equal");
      setSelectedParticipants(participants.map((p) => p.id));
      setPercentageValues({});
      setFixedValues({});
      const defaultPortions: Record<string, number> = {};
      participants.forEach((p) => {
        defaultPortions[p.id] = 1;
      });
      setPortionValues(defaultPortions);
    }
  }, [item, participants]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !item) return null;

  const itemTotal = item.quantity * item.unitPrice;

  const totalPercent = selectedParticipants.reduce(
    (sum, id) => sum + (percentageValues[id] || 0),
    0
  );

  const totalFixed = selectedParticipants.reduce(
    (sum, id) => sum + (fixedValues[id] || 0),
    0
  );

  const totalPortions = selectedParticipants.reduce(
    (sum, id) => sum + (portionValues[id] ?? 1),
    0
  );

  const toggleParticipant = (id: string) => {
    if (selectedParticipants.includes(id)) {
      setSelectedParticipants(selectedParticipants.filter((p) => p !== id));
    } else {
      setSelectedParticipants([...selectedParticipants, id]);
      if (portionValues[id] === undefined) {
        setPortionValues((prev) => ({ ...prev, [id]: 1 }));
      }
    }
  };

  const adjustPortion = (id: string, delta: number) => {
    const current = portionValues[id] ?? 1;
    const next = Math.max(0.5, Math.round((current + delta) * 2) / 2);
    setPortionValues((prev) => ({ ...prev, [id]: next }));
  };

  const handleSave = () => {
    if (selectedParticipants.length === 0) {
      setShowAlert(true);
      return;
    }

    let assignments: ItemAssignment[] = [];

    if (shareType === "equal") {
      assignments = selectedParticipants.map((id) => ({
        id: `asg_${id}_${Date.now()}`,
        participantId: id,
        shareType: "equal",
        shareValue: 1,
      }));
    } else if (shareType === "portion") {
      assignments = selectedParticipants.map((id) => ({
        id: `asg_${id}_${Date.now()}`,
        participantId: id,
        shareType: "portion",
        shareValue: Math.max(0.5, portionValues[id] ?? 1),
      }));
    } else if (shareType === "percentage") {
      assignments = selectedParticipants.map((id) => ({
        id: `asg_${id}_${Date.now()}`,
        participantId: id,
        shareType: "percentage",
        shareValue: percentageValues[id] || 0,
      }));
    } else if (shareType === "fixed") {
      assignments = selectedParticipants.map((id) => ({
        id: `asg_${id}_${Date.now()}`,
        participantId: id,
        shareType: "fixed",
        shareValue: fixedValues[id] || 0,
      }));
    }

    onSave(item.id, assignments);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-xs p-0 sm:p-4 overscroll-contain animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col max-h-[88dvh] sm:max-h-[85vh] overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {/* Header */}
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="min-w-0 pr-2">
            <h3 id={titleId} className="text-base font-bold text-slate-900 dark:text-white truncate">
              {item.name}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {item.quantity} × {formatCurrency(item.unitPrice, currency)} ={" "}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {formatCurrency(itemTotal, currency)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 min-touch-target flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* 4-Mode Selector Tabs */}
        <div className="grid grid-cols-4 p-1 mx-4 mt-3 bg-slate-100 dark:bg-slate-800 rounded-xl gap-1 shrink-0">
          {[
            { id: "equal", label: "Rata", icon: Users },
            { id: "portion", label: "Porsi", icon: PieChart },
            { id: "percentage", label: "Persen", icon: Percent },
            { id: "fixed", label: "Nominal", icon: Coins },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setShareType(tab.id as ShareType)}
                className={`flex items-center justify-center gap-1 py-2 px-1 text-[11px] font-bold rounded-lg transition-colors min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  shareType === tab.id
                    ? "bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick select buttons */}
        <div className="flex items-center justify-between px-4 pt-3 text-xs shrink-0">
          <span className="font-medium text-slate-600 dark:text-slate-400">
            {shareType === "portion"
              ? "Atur porsi / kelipatan (misal 2x, 0.5x):"
              : "Siapa yang memesan?"}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSelectedParticipants(participants.map((p) => p.id))}
              className="text-sky-600 dark:text-sky-400 font-semibold hover:underline"
            >
              Semua
            </button>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <button
              type="button"
              onClick={() => setSelectedParticipants([])}
              className="text-slate-500 dark:text-slate-400 hover:underline"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Participant list */}
        <div className="p-4 overflow-y-auto overscroll-contain space-y-2.5 flex-1 min-h-0">
          {participants.map((participant) => {
            const isSelected = selectedParticipants.includes(participant.id);
            const pPortion = portionValues[participant.id] ?? 1;
            const portionShareEstimate =
              isSelected && totalPortions > 0
                ? Math.round((itemTotal * pPortion) / totalPortions)
                : 0;

            return (
              <div
                key={participant.id}
                className={`p-3 rounded-2xl border transition-colors ${
                  isSelected
                    ? "border-sky-500 bg-sky-50/40 dark:bg-sky-950/30"
                    : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 opacity-80"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleParticipant(participant.id)}
                    aria-pressed={isSelected}
                    className="flex items-center gap-3 text-left flex-1 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xl"
                  >
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                        isSelected
                          ? "bg-sky-600 text-white"
                          : "border-2 border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                      }`}
                    >
                      {isSelected && <Check className="w-4 h-4 stroke-[3]" aria-hidden="true" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {participant.name}
                      </p>
                      {shareType === "equal" && isSelected && (
                        <p className="text-xs text-sky-600 dark:text-sky-400 font-medium tabular-nums">
                          ≈ {formatCurrency(Math.floor(itemTotal / selectedParticipants.length), currency)}
                        </p>
                      )}
                      {shareType === "portion" && isSelected && (
                        <p className="text-xs text-sky-600 dark:text-sky-400 font-medium tabular-nums">
                          ≈ {formatCurrency(portionShareEstimate, currency)}
                        </p>
                      )}
                    </div>
                  </button>

                  {shareType === "portion" && isSelected && (
                    <div className="flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl p-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustPortion(participant.id, -0.5)}
                        aria-label={`Kurangi porsi ${participant.name}`}
                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 flex items-center justify-center text-slate-700 dark:text-slate-200"
                      >
                        <Minus className="w-3 h-3" aria-hidden="true" />
                      </button>
                      <span className="min-w-[38px] text-center text-xs font-extrabold text-slate-900 dark:text-white tabular-nums">
                        {pPortion}×
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustPortion(participant.id, 0.5)}
                        aria-label={`Tambah porsi ${participant.name}`}
                        className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 flex items-center justify-center text-slate-700 dark:text-slate-200"
                      >
                        <Plus className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  {shareType === "percentage" && isSelected && (
                    <div className="flex items-center gap-1 w-24 shrink-0">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        max="100"
                        placeholder="0"
                        aria-label={`Persentase untuk ${participant.name}`}
                        value={percentageValues[participant.id] ?? ""}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value) || 0;
                          setPercentageValues({
                            ...percentageValues,
                            [participant.id]: val,
                          });
                        }}
                        className="w-full px-2.5 py-1.5 text-right font-bold text-sm tabular-nums bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none"
                      />
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">%</span>
                    </div>
                  )}

                  {shareType === "fixed" && isSelected && (
                    <div className="flex items-center gap-1 w-32 shrink-0">
                      <span className="text-xs text-slate-400 font-medium">{currencySymbol}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="0"
                        aria-label={`Nominal untuk ${participant.name}`}
                        value={
                          fixedValues[participant.id] > 0
                            ? formatNumberInput(fixedValues[participant.id])
                            : ""
                        }
                        onChange={(e) => {
                          const val = parseNumberInput(e.target.value);
                          setFixedValues({
                            ...fixedValues,
                            [participant.id]: val,
                          });
                        }}
                        className="w-full px-2.5 py-1.5 text-right font-bold text-sm tabular-nums bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Validation info */}
        {shareType === "portion" && (
          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs shrink-0 tabular-nums">
            <span className="text-slate-600 dark:text-slate-400">Total Porsi:</span>
            <span className="font-bold text-sky-700 dark:text-sky-400">
              {totalPortions} porsi (Proporsional 100% Pas)
            </span>
          </div>
        )}

        {shareType === "percentage" && (
          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs shrink-0 tabular-nums">
            <span className="text-slate-600 dark:text-slate-400">Total Persentase:</span>
            <span
              className={`font-bold ${
                totalPercent === 100
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {totalPercent}% {totalPercent === 100 ? "✓ Pas" : `(Sisa ${100 - totalPercent}%)`}
            </span>
          </div>
        )}

        {shareType === "fixed" && (
          <div className="px-4 py-2 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs shrink-0 tabular-nums">
            <span className="text-slate-600 dark:text-slate-400">Total Nominal:</span>
            <span
              className={`font-bold ${
                totalFixed === itemTotal
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-amber-600 dark:text-amber-400"
              }`}
            >
              {formatCurrency(totalFixed, currency)}{" "}
              {totalFixed === itemTotal
                ? "✓ Pas"
                : `(Selisih ${formatCurrency(itemTotal - totalFixed, currency)})`}
            </span>
          </div>
        )}

        {/* Footer actions */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2.5 bg-white dark:bg-slate-900 shrink-0 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 py-3 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl shadow-md transition-colors active:scale-98 min-touch-target flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-500"
          >
            Simpan Pembagian
          </button>
        </div>
      </div>

      <AlertDialog
        isOpen={showAlert}
        onClose={() => setShowAlert(false)}
        title="Pilih Peserta"
        description="Pilih minimal 1 orang peserta yang memesan atau patungan untuk menu ini."
        variant="warning"
      />
    </div>
  );
}
