"use client";

import React, { useState, useEffect } from "react";
import { StoredBillRecord } from "@/lib/storage/bill-storage";
import { TripEvent } from "@/lib/types/bill";
import {
  getTripEvents,
  saveTripEvent,
  deleteTripEvent,
} from "@/lib/storage/preferences-storage";
import {
  computeTripLedger,
  generateTripWhatsAppSummary,
} from "@/lib/reports/trip-ledger";
import { formatCurrency, formatDateIndonesian } from "@/lib/utils";
import { BaseModal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import {
  Briefcase,
  Plus,
  Trash2,
  Pencil,
  ArrowRight,
  Copy,
  Check,
  CheckCircle2,
  Receipt,
} from "lucide-react";

interface TripLedgerTabProps {
  allBills: StoredBillRecord[];
}

export function TripLedgerTab({ allBills }: TripLedgerTabProps) {
  const { toast } = useToast();
  const [trips, setTrips] = useState<TripEvent[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tripName, setTripName] = useState("");
  const [tripDesc, setTripDesc] = useState("");
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>([]);
  const [copiedTripId, setCopiedTripId] = useState<string | null>(null);

  useEffect(() => {
    setTrips(getTripEvents());
  }, []);

  const openCreateModal = () => {
    setEditingId(null);
    setTripName("");
    setTripDesc("");
    setSelectedBillIds([]);
    setShowModal(true);
  };

  const openEditModal = (trip: TripEvent) => {
    setEditingId(trip.id);
    setTripName(trip.name);
    setTripDesc(trip.description || "");
    setSelectedBillIds([...trip.billIds]);
    setShowModal(true);
  };

  const toggleBillSelection = (id: string) => {
    setSelectedBillIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSaveTrip = () => {
    const clean = tripName.trim();
    if (!clean || selectedBillIds.length === 0) {
      toast("Isi nama acara dan pilih minimal 1 tagihan.", "warning");
      return;
    }

    const now = new Date().toISOString();
    const payload: TripEvent = {
      id: editingId || `trip_${Date.now()}`,
      name: clean,
      description: tripDesc.trim() || undefined,
      billIds: selectedBillIds,
      createdAt: editingId
        ? trips.find((t) => t.id === editingId)?.createdAt || now
        : now,
      updatedAt: now,
    };

    const next = saveTripEvent(payload);
    setTrips(next);
    setShowModal(false);
    toast(editingId ? "Trip / Acara diperbarui!" : "Trip / Acara berhasil dibuat!");
  };

  const handleDeleteTrip = (id: string) => {
    const next = deleteTripEvent(id);
    setTrips(next);
    toast("Trip / Acara dihapus.", "info");
  };

  const handleCopyTripSummary = async (
    trip: TripEvent,
    tripBills: StoredBillRecord[]
  ) => {
    const ledger = computeTripLedger(tripBills);
    const text = generateTripWhatsAppSummary(trip, tripBills, ledger);
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      setCopiedTripId(trip.id);
      toast("Ringkasan transfer gabungan disalin!");
      setTimeout(() => setCopiedTripId(null), 2200);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-4 bg-gradient-to-r from-indigo-50 to-sky-50 dark:from-indigo-950/40 dark:to-sky-950/40 border border-indigo-200/80 dark:border-indigo-800/80 rounded-3xl flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-indigo-950 dark:text-indigo-100">
            Trip & Acara Multi-Tagihan
          </h2>
          <p className="text-xs text-indigo-700/80 dark:text-indigo-300/80 mt-0.5">
            Gabungkan beberapa struk liburan/acara menjadi 1 skema transfer paling ringkas.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-3.5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 shrink-0 min-touch-target transition-colors"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Buat Trip</span>
        </button>
      </div>

      {trips.length === 0 ? (
        <div className="p-10 text-center bg-white dark:bg-slate-900 border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl space-y-2.5">
          <Briefcase className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            Belum ada Trip atau Acara Gabungan
          </p>
          <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs mx-auto">
            Cocok untuk liburan bareng, road trip, atau outing kantor dengan banyak struk dan banyak penanggung.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {trips.map((trip) => {
            const tripBills = allBills.filter((b) => trip.billIds.includes(b.id));
            const ledger = computeTripLedger(tripBills);

            return (
              <div
                key={trip.id}
                className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xs space-y-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-extrabold text-slate-900 dark:text-white text-base truncate">
                      {trip.name}
                    </h3>
                    {trip.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {trip.description}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1.5 text-xs">
                      <span className="font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums">
                        {formatCurrency(ledger.totalSpend, ledger.currency)}
                      </span>
                      <span className="text-slate-300 dark:text-slate-600">•</span>
                      <span className="text-slate-500 dark:text-slate-400">
                        {ledger.billCount} Tagihan • {ledger.balances.length} Orang
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(trip)}
                      aria-label={`Edit trip ${trip.name}`}
                      className="p-2 text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-xl min-touch-target flex items-center justify-center"
                    >
                      <Pencil className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTrip(trip.id)}
                      aria-label={`Hapus trip ${trip.name}`}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-xl min-touch-target flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Settlements */}
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Transfer Gabungan ({ledger.settlements.length} Transaksi)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyTripSummary(trip, tripBills)}
                      className="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
                    >
                      {copiedTripId === trip.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          <span className="text-emerald-600">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Salin WA</span>
                        </>
                      )}
                    </button>
                  </div>

                  {ledger.settlements.length === 0 ? (
                    <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Semua peserta impas di trip ini!</span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {ledger.settlements.map((s, idx) => (
                        <div
                          key={idx}
                          className="p-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 rounded-xl flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-1.5 min-w-0 font-bold text-slate-800 dark:text-slate-100">
                            <span className="truncate">{s.fromName}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-indigo-500 shrink-0" aria-hidden="true" />
                            <span className="truncate">{s.toName}</span>
                          </div>
                          <span className="font-extrabold text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
                            {formatCurrency(s.amount, ledger.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Trip Modal */}
      <BaseModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? "Edit Trip / Acara" : "Buat Trip / Acara Baru"}
        position="sheet"
      >
        <div className="p-5 space-y-4">
          <div>
            <label
              htmlFor="trip-name"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
            >
              Nama Trip / Acara
            </label>
            <input
              id="trip-name"
              type="text"
              value={tripName}
              onChange={(e) => setTripName(e.target.value)}
              placeholder="Contoh: Liburan Bali 3H2M…"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none min-touch-target"
            />
          </div>

          <div>
            <label
              htmlFor="trip-desc"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
            >
              Catatan (Opsional)
            </label>
            <input
              id="trip-desc"
              type="text"
              value={tripDesc}
              onChange={(e) => setTripDesc(e.target.value)}
              placeholder="Contoh: Hotel, makan malam, & bensin…"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none min-touch-target"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Pilih Tagihan yang Termasuk ({selectedBillIds.length} dipilih)
            </span>
            {allBills.length === 0 ? (
              <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-xl text-xs text-slate-500 text-center">
                Belum ada tagihan tersimpan untuk digabungkan.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {allBills.map((rec) => {
                  const checked = selectedBillIds.includes(rec.id);
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => toggleBillSelection(rec.id)}
                      aria-pressed={checked}
                      className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                        checked
                          ? "bg-indigo-50 dark:bg-indigo-950/50 border-indigo-400 dark:border-indigo-700"
                          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                            checked
                              ? "bg-indigo-600 border-indigo-600 text-white"
                              : "border-slate-300 dark:border-slate-600"
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {rec.bill.title}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {formatDateIndonesian(rec.bill.date || rec.updatedAt)} •{" "}
                            {rec.result.participants.length} orang
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums shrink-0">
                        {formatCurrency(rec.result.finalGrandTotal, rec.bill.currency)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs min-touch-target"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveTrip}
              disabled={!tripName.trim() || selectedBillIds.length === 0}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs shadow-sm min-touch-target"
            >
              Simpan Trip
            </button>
          </div>
        </div>
      </BaseModal>
    </div>
  );
}
