"use client";

import React, { useState, useEffect } from "react";
import { Sun, Moon, Monitor, SlidersHorizontal, Users, ChevronRight } from "lucide-react";
import { AppPreferences, RoundingStep, ThemePreference } from "@/lib/types/bill";
import {
  getAppPreferences,
  saveAppPreferences,
  getFriendGroups,
} from "@/lib/storage/preferences-storage";
import { useTheme } from "@/components/providers/theme-provider";
import { useToast } from "@/components/ui/toast";

interface AppPreferencesCardProps {
  onOpenGroupManager: () => void;
  groupCount: number;
}

export function AppPreferencesCard({
  onOpenGroupManager,
  groupCount,
}: AppPreferencesCardProps) {
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();
  const [prefs, setPrefs] = useState<AppPreferences>(getAppPreferences());

  useEffect(() => {
    setPrefs(getAppPreferences());
  }, []);

  const updatePref = (patch: Partial<AppPreferences>) => {
    const next = saveAppPreferences(patch);
    setPrefs(next);
    toast("Preferensi bawaan disimpan.");
  };

  const themeOptions: { id: ThemePreference; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "light", label: "Terang", icon: Sun },
    { id: "dark", label: "Gelap", icon: Moon },
    { id: "system", label: "Sistem", icon: Monitor },
  ];

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
          <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
        </div>
        <div>
          <h2 className="font-bold text-slate-900 dark:text-white text-sm">
            Tampilan, Grup & Preferensi Default
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Atur tema gelap, grup teman, serta pajak bawaan
          </p>
        </div>
      </div>

      {/* Friend Groups shortcut */}
      <button
        type="button"
        onClick={onOpenGroupManager}
        className="w-full p-3.5 bg-sky-50/70 dark:bg-sky-950/40 hover:bg-sky-100/70 dark:hover:bg-sky-950/70 border border-sky-200/80 dark:border-sky-800/80 rounded-2xl flex items-center justify-between gap-3 transition-colors min-touch-target text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-sky-950 dark:text-sky-100">
              Grup & Kontak WhatsApp Teman
            </p>
            <p className="text-[11px] text-sky-700 dark:text-sky-300 truncate">
              {groupCount > 0
                ? `${groupCount} grup tersimpan siap pakai 1-tap`
                : "Buat sirkel teman & nomor WA untuk split lebih cepat"}
            </p>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-sky-500 shrink-0" aria-hidden="true" />
      </button>

      {/* Theme Selector */}
      <div className="space-y-1.5">
        <span className="block text-xs font-bold text-slate-700 dark:text-slate-300">
          Tema Aplikasi
        </span>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
          {themeOptions.map((opt) => {
            const Icon = opt.icon;
            const isActive = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                aria-pressed={isActive}
                className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  isActive
                    ? "bg-white dark:bg-slate-700 text-sky-700 dark:text-sky-300 shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Default Tax & Service Rates */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div>
          <label
            htmlFor="pref-tax"
            className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1"
          >
            Default PB1 (%)
          </label>
          <input
            id="pref-tax"
            type="number"
            inputMode="decimal"
            min="0"
            max="100"
            value={prefs.defaultTaxRate}
            onChange={(e) =>
              updatePref({ defaultTaxRate: parseFloat(e.target.value) || 0 })
            }
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white tabular-nums focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
          />
        </div>

        <div>
          <label
            htmlFor="pref-service"
            className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1"
          >
            Service (%)
          </label>
          <input
            id="pref-service"
            type="number"
            inputMode="decimal"
            min="0"
            max="100"
            value={prefs.defaultServiceRate}
            onChange={(e) =>
              updatePref({ defaultServiceRate: parseFloat(e.target.value) || 0 })
            }
            className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white tabular-nums focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
          />
        </div>

        <div>
          <label
            htmlFor="pref-currency"
            className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1"
          >
            Mata Uang
          </label>
          <select
            id="pref-currency"
            value={prefs.defaultCurrency}
            onChange={(e) => updatePref({ defaultCurrency: e.target.value })}
            className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
          >
            <option value="IDR">IDR (Rp)</option>
            <option value="USD">USD ($)</option>
            <option value="SGD">SGD (S$)</option>
            <option value="MYR">MYR (RM)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="pref-rounding"
            className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1"
          >
            Pembulatan
          </label>
          <select
            id="pref-rounding"
            value={prefs.defaultRoundingStep}
            onChange={(e) =>
              updatePref({
                defaultRoundingStep: parseInt(e.target.value, 10) as RoundingStep,
              })
            }
            className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
          >
            <option value={1}>Tanpa</option>
            <option value={100}>100</option>
            <option value={500}>500</option>
            <option value={1000}>1.000</option>
          </select>
        </div>
      </div>
    </div>
  );
}
