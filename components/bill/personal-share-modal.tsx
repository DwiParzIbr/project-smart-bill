"use client";

import React, { useState, useEffect } from "react";
import {
  BillData,
  HostPaymentProfile,
  ParticipantCalculation,
} from "@/lib/types/bill";
import {
  generatePersonalWhatsAppMessage,
  buildWhatsAppUrl,
} from "@/lib/sharing/share-utils";
import { findSavedPhoneByName } from "@/lib/storage/preferences-storage";
import { formatCurrency } from "@/lib/utils";
import {
  X,
  MessageCircle,
  Copy,
  Check,
  ExternalLink,
  Phone,
  Sparkles,
  Share2,
} from "lucide-react";

interface PersonalShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  bill: BillData;
  participant: ParticipantCalculation | null;
  profile: HostPaymentProfile | null;
}

export function PersonalShareModal({
  isOpen,
  onClose,
  bill,
  participant,
  profile,
}: PersonalShareModalProps) {
  const [phone, setPhone] = useState("");
  const [copied, setCopied] = useState(false);
  const [hasNativeShare, setHasNativeShare] = useState(false);

  useEffect(() => {
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      setHasNativeShare(true);
    }
  }, []);

  // Auto-fill WhatsApp phone number from participant record or saved Friend Groups
  useEffect(() => {
    if (!isOpen || !participant) return;
    const rawParticipant = bill.participants.find(
      (p) => p.id === participant.participantId
    );
    const savedPhone =
      rawParticipant?.phone || findSavedPhoneByName(participant.name) || "";
    setPhone(savedPhone);
  }, [isOpen, participant, bill.participants]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !participant) return null;

  const message = generatePersonalWhatsAppMessage(bill, participant, profile);
  const waUrl = buildWhatsAppUrl(phone, message);

  const handleCopy = async () => {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Rincian Tagihan: ${bill.title}`,
          text: message,
        });
      } catch (err: any) {
        if (err.name !== "AbortError") {
          console.error("Native share error:", err);
        }
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-6 w-full max-w-md shadow-2xl border border-slate-100 dark:border-slate-800 space-y-4 my-6 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold border border-emerald-100 dark:border-emerald-900">
              <MessageCircle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Kirim WA ke {participant.name}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Total:{" "}
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {formatCurrency(participant.finalTotal, bill.currency)}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-touch-target flex items-center justify-center"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Optional Phone Number */}
        <div className="space-y-1">
          <label
            htmlFor="personal-wa-phone"
            className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider"
          >
            Nomor WhatsApp {participant.name} (Opsional)
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
              <Phone className="w-4 h-4" aria-hidden="true" />
            </div>
            <input
              id="personal-wa-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0812xxxxxxx"
              className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none min-touch-target"
            />
          </div>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Otomatis terisi jika tersimpan di Grup Teman, atau kosongkan untuk pilih kontak manual.
          </p>
        </div>

        {/* Message Preview Box */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
              <span>Pratinjau Pesan Personal</span>
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="text-xs text-sky-600 dark:text-sky-400 hover:underline font-bold flex items-center gap-1"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  <span className="text-emerald-700 dark:text-emerald-400">Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Salin Pesan</span>
                </>
              )}
            </button>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 rounded-2xl max-h-48 overflow-y-auto text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
            {message}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="py-3 px-4 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold rounded-2xl text-xs flex items-center justify-center gap-2 transition-colors active:scale-98 min-touch-target"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-600" />
                  <span>Salin Teks Saja</span>
                </>
              )}
            </button>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition active:scale-98 min-touch-target"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Buka WhatsApp</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
          </div>

          {hasNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="w-full py-2.5 px-4 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-emerald-800 font-bold rounded-2xl text-xs flex items-center justify-center gap-2 transition active:scale-98 min-touch-target"
            >
              <Share2 className="w-4 h-4 text-emerald-700" />
              <span>Kirim via Kontak HP (WhatsApp / Lainnya)</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
