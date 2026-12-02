"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  getBillById,
  updatePaymentStatus,
  markAllParticipantsPaymentStatus,
  getHostPaymentProfile,
  saveHostPaymentProfile,
  saveCompletedBill,
  StoredBillRecord,
} from "@/lib/storage/bill-storage";
import { fetchPublicBillById } from "@/lib/supabase/sync";
import { formatCurrency, formatDateIndonesian } from "@/lib/utils";
import { shareBill, generateWhatsAppSummary } from "@/lib/sharing/share-utils";
import {
  BILL_CATEGORIES,
  BillPayer,
  HostPaymentProfile,
  ParticipantCalculation,
} from "@/lib/types/bill";
import { PaymentProfileModal } from "@/components/bill/payment-profile-modal";
import { QRISPreviewModal } from "@/components/bill/qris-preview-modal";
import { PersonalShareModal } from "@/components/bill/personal-share-modal";
import { DebtSimplificationCard } from "@/components/bill/debt-simplification-card";
import { ReceiptCardModal } from "@/components/bill/receipt-card-modal";
import { CorporateReimbursementModal } from "@/components/bill/corporate-reimbursement-modal";
import { ConfirmDialog } from "@/components/ui/modal";
import { ResultPageSkeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import confetti from "canvas-confetti";
import {
  Share2,
  Copy,
  Check,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Receipt,
  PartyPopper,
  CreditCard,
  QrCode,
  MessageCircle,
  Settings,
  Users,
  Briefcase,
  Pencil,
  Files,
  Globe,
} from "lucide-react";

export default function BillResultPage() {
  const params = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const billId = params.id as string;

  const [record, setRecord] = useState<StoredBillRecord | null>(null);
  const [isPublicView, setIsPublicView] = useState(false);
  const [profile, setProfile] = useState<HostPaymentProfile | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [copiedAccIndex, setCopiedAccIndex] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [filterStatus, setFilterStatus] = useState<"all" | "pending" | "paid">("all");
  const [showBulkConfirm, setShowBulkConfirm] = useState(false);
  const [bulkActionTarget, setBulkActionTarget] = useState<"paid" | "pending">("paid");

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showQrisModal, setShowQrisModal] = useState(false);
  const [showReceiptCardModal, setShowReceiptCardModal] = useState(false);
  const [showReimbursementModal, setShowReimbursementModal] = useState(false);
  const [sharingParticipant, setSharingParticipant] = useState<ParticipantCalculation | null>(null);

  useEffect(() => {
    if (!billId) return;

    const loadRecord = async () => {
      const localData = await getBillById(billId);
      if (localData) {
        setRecord(localData);
        setIsPublicView(false);
        setLoading(false);
      } else {
        // Fallback: fetch public shared bill from Supabase cloud
        const cloudData = await fetchPublicBillById(billId);
        if (cloudData) {
          setRecord(cloudData);
          setIsPublicView(true);
        }
        setLoading(false);
      }
    };

    loadRecord();

    const savedProfile = getHostPaymentProfile();
    if (savedProfile) {
      setProfile(savedProfile);
    }
  }, [billId]);

  const triggerConfetti = () => {
    try {
      if (
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }
      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.6 },
      });
    } catch {
      // ignore
    }
  };

  const handleTogglePayment = async (participantId: string) => {
    if (!record || isPublicView) return;

    const participant = record.result.participants.find(
      (p) => p.participantId === participantId
    );
    if (!participant) return;

    const newStatus =
      participant.paymentStatus === "paid" ? "pending" : "paid";

    await updatePaymentStatus(billId, participantId, newStatus);

    const updated = await getBillById(billId);
    if (updated) {
      setRecord({ ...updated });
      const allPaid = updated.result.participants.every(
        (p) => p.paymentStatus === "paid"
      );
      if (allPaid && newStatus === "paid") {
        triggerConfetti();
        toast("Hore! Semua peserta sudah lunas.");
      } else {
        toast(
          newStatus === "paid"
            ? `${participant.name} ditandai lunas.`
            : `${participant.name} ditandai belum lunas.`,
          "info"
        );
      }
    }
  };

  const handleExecuteBulkAction = async () => {
    if (isPublicView) return;
    setShowBulkConfirm(false);
    const updated = await markAllParticipantsPaymentStatus(billId, bulkActionTarget);
    if (updated) {
      setRecord({ ...updated });
      if (bulkActionTarget === "paid") {
        triggerConfetti();
        toast("Semua peserta ditandai lunas!");
      } else {
        toast("Status pembayaran direset ke belum lunas.", "info");
      }
    }
  };

  const handleSaveProfile = (newProfile: HostPaymentProfile) => {
    saveHostPaymentProfile(newProfile);
    setProfile(newProfile);
    toast("Rekening & QRIS penagih berhasil disimpan.");
  };

  const handleUpdatePayers = async (payers: BillPayer[]) => {
    if (!record || isPublicView) return;
    record.bill.payers = payers;
    await saveCompletedBill(record.bill, record.result);
    setRecord({ ...record });
    toast("Daftar pembayar di depan diperbarui.");
  };

  const handleCopyAccount = async (accountNumber: string, index: number) => {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(accountNumber);
      setCopiedAccIndex(index);
      toast("Nomor rekening disalin ke clipboard.");
      setTimeout(() => setCopiedAccIndex(null), 2200);
    }
  };

  const handleShare = async () => {
    if (!record) return;
    const res = await shareBill(record.bill, record.result, profile);
    if (res.method === "clipboard") {
      setCopiedSummary(true);
      toast("Ringkasan tagihan & link berhasil disalin!");
      setTimeout(() => setCopiedSummary(false), 2500);
    }
  };

  const handleCopySummaryText = async () => {
    if (!record) return;
    const text = generateWhatsAppSummary(record.bill, record.result, profile);
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      toast("Teks tagihan WhatsApp disalin!");
      setTimeout(() => setCopiedSummary(false), 2500);
    }
  };

  const handleUpdateReceiptImage = (imageUrl: string) => {
    if (!record || isPublicView) return;
    const updatedBill = { ...record.bill, receiptImageUrl: imageUrl };
    const updatedRecord = { ...record, bill: updatedBill };
    setRecord(updatedRecord);
    saveCompletedBill(updatedBill, record.result);
  };

  if (loading) {
    return <ResultPageSkeleton />;
  }

  if (!record) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-slate-50 dark:bg-slate-950 text-center">
        <Receipt className="w-12 h-12 text-slate-400 mb-3" aria-hidden="true" />
        <h2 className="text-lg font-bold text-slate-800 dark:text-white">
          Tagihan Tidak Ditemukan
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-xs mb-4">
          Tagihan ini mungkin telah dihapus atau belum disinkronkan ke Cloud oleh pembuatnya.
        </p>
        <Link
          href="/"
          className="px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-xl text-sm transition-colors"
        >
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const { bill, result } = record;
  const totalCount = result.participants.length;
  const paidParticipants = result.participants.filter(
    (p) => p.paymentStatus === "paid"
  );
  const paidCount = paidParticipants.length;
  const pendingCount = totalCount - paidCount;
  const allPaid = totalCount > 0 && paidCount === totalCount;

  const collectedAmount = paidParticipants.reduce(
    (sum, p) => sum + p.finalTotal,
    0
  );
  const percentCollected =
    result.finalGrandTotal > 0
      ? Math.min(100, Math.round((collectedAmount / result.finalGrandTotal) * 100))
      : 0;

  const filteredParticipants = result.participants.filter((p) => {
    if (filterStatus === "paid") return p.paymentStatus === "paid";
    if (filterStatus === "pending") return p.paymentStatus === "pending";
    return true;
  });

  const catMeta = BILL_CATEGORIES.find((c) => c.id === (bill.category || "food"));

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-28 pt-4">
      <main className="max-w-xl mx-auto px-4 space-y-5">
        {/* Top Bar: Back + Edit/Duplicate */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => router.push(isPublicView ? "/" : "/history")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-xl px-1"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{isPublicView ? "Ke Beranda" : "Lihat Riwayat"}</span>
          </button>

          <div className="flex items-center gap-1.5">
            {isPublicView ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-xs font-bold rounded-full">
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Link Bersama</span>
              </span>
            ) : (
              <>
                <Link
                  href={`/create?edit=${bill.id}`}
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-sky-300 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-colors min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <Pencil className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <span>Edit</span>
                </Link>
                <Link
                  href={`/create?duplicate=${bill.id}`}
                  aria-label="Duplikat tagihan"
                  title="Duplikat tagihan"
                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-sky-300 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-colors min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <Files className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  <span className="hidden sm:inline">Duplikat</span>
                </Link>
              </>
            )}

            {allPaid && (
              <div className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-xs font-bold rounded-full">
                <PartyPopper className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lunas</span>
              </div>
            )}
          </div>
        </div>

        {/* Grand Total Hero Card */}
        <div className="p-5 sm:p-6 bg-gradient-to-tr from-slate-900 via-slate-800 to-sky-950 text-white rounded-3xl shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="text-xs font-semibold text-sky-400 uppercase tracking-wider">
                Hasil Pembagian Tagihan
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold mt-0.5 tracking-tight break-words">
                {bill.title}
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {formatDateIndonesian(bill.date || record.updatedAt)} • {totalCount} Orang
              </p>
            </div>
            {catMeta && (
              <span className="px-2.5 py-1 bg-white/10 text-sky-200 text-[10px] font-bold rounded-full border border-white/15 shrink-0">
                {catMeta.shortLabel}
              </span>
            )}
          </div>

          <div className="pt-3 border-t border-slate-700/80 flex items-baseline justify-between gap-2">
            <div>
              <span className="text-xs text-slate-400">Total Tagihan</span>
              <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mt-0.5 tabular-nums">
                {formatCurrency(result.finalGrandTotal, bill.currency)}
              </div>
            </div>

            <div className="text-right shrink-0">
              <span className="text-xs text-slate-400">Status Bayar</span>
              <div className="text-sm font-bold text-emerald-400 mt-0.5 tabular-nums">
                {paidCount} / {totalCount} Lunas
              </div>
            </div>
          </div>
        </div>

        {/* Cleaner Action Hierarchy: Primary + Secondary */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleShare}
              className="py-3.5 px-4 bg-sky-600 hover:bg-sky-700 active:scale-98 text-white font-bold rounded-2xl shadow-md shadow-sky-600/20 transition-colors flex items-center justify-center gap-2 text-sm min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-500"
            >
              <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Bagikan Semua</span>
            </button>

            <button
              type="button"
              onClick={() => setShowReceiptCardModal(true)}
              className="py-3.5 px-4 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 active:scale-98 text-white font-bold rounded-2xl shadow-sm transition-colors flex items-center justify-center gap-2 text-sm min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <Receipt className="w-4 h-4 shrink-0 text-sky-400" aria-hidden="true" />
              <span>Struk Estetik</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopySummaryText}
              className="py-2.5 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-98 text-slate-800 dark:text-slate-200 font-bold rounded-2xl shadow-2xs transition-colors flex items-center justify-center gap-2 text-xs min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <span className="text-emerald-700 dark:text-emerald-400">Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                  <span>Salin Teks WA</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowReimbursementModal(true)}
              className="py-2.5 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-98 text-slate-800 dark:text-slate-200 font-bold rounded-2xl shadow-2xs transition-colors flex items-center justify-center gap-2 text-xs min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <Briefcase className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              <span>Klaim Reimburse</span>
            </button>
          </div>
        </div>

        {/* Multi-Payer Debt Simplification Card */}
        <DebtSimplificationCard
          bill={bill}
          participants={result.participants}
          onUpdatePayers={handleUpdatePayers}
        />

        {/* Host Payment Info & QRIS Card */}
        {!isPublicView && (
          <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                  <CreditCard className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Tujuan Transfer Penagih
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {profile?.hostName ? `a.n ${profile.hostName}` : "Rekening & QRIS untuk teman transfer"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPaymentModal(true)}
                className="py-1.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs flex items-center gap-1 transition-colors min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              >
                <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{profile?.accounts?.length ? "Ubah" : "Atur"}</span>
              </button>
            </div>

            {profile && (profile.accounts.length > 0 || profile.qrisImageUrl) ? (
              <div className="space-y-2.5 pt-1">
                {profile.accounts.map((acc, idx) => (
                  <div
                    key={acc.id || idx}
                    className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 rounded-2xl gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 text-[10px] font-extrabold rounded-md">
                          {acc.provider}
                        </span>
                        <span className="text-xs font-mono font-bold text-slate-900 dark:text-white truncate tabular-nums">
                          {acc.accountNumber}
                        </span>
                      </div>
                      {acc.accountHolder && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          a.n {acc.accountHolder}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyAccount(acc.accountNumber, idx)}
                      className="py-1.5 px-3 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs flex items-center gap-1 shadow-2xs transition-colors active:scale-95 shrink-0 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                    >
                      {copiedAccIndex === idx ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          <span className="text-emerald-700 dark:text-emerald-400">Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          <span>Salin</span>
                        </>
                      )}
                    </button>
                  </div>
                ))}

                {profile.qrisImageUrl && (
                  <button
                    type="button"
                    onClick={() => setShowQrisModal(true)}
                    className="w-full text-left flex items-center justify-between p-2.5 bg-gradient-to-r from-sky-50 to-cyan-50 dark:from-sky-950/60 dark:to-cyan-950/50 border border-sky-200 dark:border-sky-800 rounded-2xl cursor-pointer hover:border-sky-300 transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  >
                    <div className="flex items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={profile.qrisImageUrl}
                        alt="QRIS Thumbnail"
                        width={40}
                        height={40}
                        className="w-10 h-10 object-cover rounded-xl border border-sky-300 dark:border-sky-700 shadow-2xs"
                      />
                      <div>
                        <span className="text-xs font-bold text-sky-950 dark:text-sky-100 flex items-center gap-1">
                          <QrCode className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                          QRIS Pembayaran Siap
                        </span>
                        <p className="text-[11px] text-sky-700 dark:text-sky-300">
                          Klik untuk memperbesar & scan QRIS
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-sky-700 dark:text-sky-300 group-hover:underline pr-1">
                      Lihat →
                    </span>
                  </button>
                )}

                {profile.customNotes && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 italic px-1">
                    * {profile.customNotes}
                  </p>
                )}
              </div>
            ) : (
              <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-1.5">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Belum ada rekening atau QRIS tersimpan.
                </p>
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(true)}
                  className="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1"
                >
                  <span>+ Masukkan Rekening / QRIS Sekarang</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Settlement Tracker Progress Card */}
        <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-3xl shadow-xs space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Pelacak Pelunasan
              </span>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums truncate">
                {formatCurrency(collectedAmount, bill.currency)} /{" "}
                {formatCurrency(result.finalGrandTotal, bill.currency)}
              </h2>
            </div>

            <div className="text-right shrink-0">
              <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800 tabular-nums">
                {percentCollected}% Terkumpul
              </span>
            </div>
          </div>

          <div
            className="w-full bg-slate-100 dark:bg-slate-800 h-3 rounded-full overflow-hidden p-0.5"
            role="progressbar"
            aria-valuenow={percentCollected}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Persentase tagihan terkumpul"
          >
            <div
              className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-[width] duration-500 ease-out"
              style={{ width: `${percentCollected}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-0.5">
            <span>{paidCount} dari {totalCount} orang sudah transfer</span>
            {!isPublicView && (
              <button
                type="button"
                onClick={() => {
                  setBulkActionTarget(allPaid ? "pending" : "paid");
                  setShowBulkConfirm(true);
                }}
                className="text-sky-600 dark:text-sky-400 hover:underline font-bold min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded px-1"
              >
                {allPaid ? "Reset Semua" : "Tandai Semua Lunas"}
              </button>
            )}
          </div>

          {/* Filter Pills */}
          <div className="flex gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl">
            {[
              { id: "all", label: `Semua (${totalCount})` },
              { id: "pending", label: `Belum (${pendingCount})` },
              { id: "paid", label: `Lunas (${paidCount})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterStatus(tab.id as "all" | "pending" | "paid")}
                className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-colors min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                  filterStatus === tab.id
                    ? "bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Participants Breakdown Cards */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Rincian Per Orang ({filteredParticipants.length})
            </h2>
            {filterStatus !== "all" && (
              <button
                type="button"
                onClick={() => setFilterStatus("all")}
                className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
              >
                Tampilkan Semua
              </button>
            )}
          </div>

          {filteredParticipants.length === 0 ? (
            <div className="p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-center space-y-2">
              <Users className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" aria-hidden="true" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tidak ada peserta dengan status ini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredParticipants.map((p) => {
                const isPaid = p.paymentStatus === "paid";

                return (
                  <div
                    key={p.participantId}
                    className={`p-4 rounded-3xl border transition-colors ${
                      isPaid
                        ? "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900 shadow-2xs"
                        : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm shrink-0 ${
                            isPaid
                              ? "bg-emerald-600 text-white"
                              : "bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300"
                          }`}
                        >
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900 dark:text-white text-base truncate">
                            {p.name}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {p.items.length} Menu dipesan
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {formatCurrency(p.finalTotal, bill.currency)}
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full mt-0.5 ${
                            isPaid
                              ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300"
                              : "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300"
                          }`}
                        >
                          {isPaid ? (
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Clock className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>{isPaid ? "Lunas" : "Belum Bayar"}</span>
                        </span>
                      </div>
                    </div>

                    {/* Itemized breakdown */}
                    <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {p.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between gap-2">
                          <span className="text-slate-700 dark:text-slate-300 truncate">
                            • {it.itemName}
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white shrink-0">
                            {formatCurrency(it.allocatedAmount, bill.currency)}
                          </span>
                        </div>
                      ))}
                      {(p.proportionalTax > 0 || p.proportionalService > 0) && (
                        <div className="flex justify-between text-slate-400 dark:text-slate-500 text-[11px]">
                          <span>• Pajak & Layanan</span>
                          <span>
                            +{formatCurrency(
                              p.proportionalTax + p.proportionalService,
                              bill.currency
                            )}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Action Row */}
                    {isPublicView ? (
                      !isPaid && (
                        <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                          <a
                            href={`https://wa.me/?text=${encodeURIComponent(
                              `Halo! Saya *${p.name}* sudah transfer *${formatCurrency(
                                p.finalTotal,
                                bill.currency
                              )}* untuk tagihan *${bill.title}*. Mohon dicek ya! 🙏`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-colors min-touch-target"
                          >
                            <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Konfirmasi Saya Sudah Transfer (WA)</span>
                          </a>
                        </div>
                      )
                    ) : (
                      <div className="mt-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSharingParticipant(p)}
                          className="py-1.5 px-3 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-colors active:scale-95 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Kirim WA</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleTogglePayment(p.participantId)}
                          className={`py-1.5 px-3 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors active:scale-95 min-touch-target focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                            isPaid
                              ? "bg-emerald-100 dark:bg-emerald-950 hover:bg-emerald-200 dark:hover:bg-emerald-900 text-emerald-800 dark:text-emerald-300"
                              : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                          }`}
                        >
                          {isPaid ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                              <span>Tandai Belum Lunas</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                              <span>Tandai Sudah Bayar</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <PaymentProfileModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        initialProfile={profile}
        onSave={handleSaveProfile}
      />

      <QRISPreviewModal
        isOpen={showQrisModal}
        onClose={() => setShowQrisModal(false)}
        qrisImageUrl={profile?.qrisImageUrl}
        hostName={profile?.hostName}
      />

      <PersonalShareModal
        isOpen={!!sharingParticipant}
        onClose={() => setSharingParticipant(null)}
        bill={bill}
        participant={sharingParticipant}
        profile={profile}
      />

      <ConfirmDialog
        isOpen={showBulkConfirm}
        onClose={() => setShowBulkConfirm(false)}
        onConfirm={handleExecuteBulkAction}
        title={
          bulkActionTarget === "paid"
            ? "Tandai Semua Sudah Lunas?"
            : "Reset Status Pelunasan?"
        }
        description={
          bulkActionTarget === "paid"
            ? "Semua peserta akan ditandai lunas dan total pembayaran tercatat telah terkumpul 100%."
            : "Semua peserta akan dikembalikan ke status 'Belum Bayar'."
        }
        confirmText={
          bulkActionTarget === "paid"
            ? "Ya, Tandai Semua Lunas"
            : "Ya, Reset Status"
        }
        variant={bulkActionTarget === "paid" ? "primary" : "warning"}
      />

      <ReceiptCardModal
        isOpen={showReceiptCardModal}
        onClose={() => setShowReceiptCardModal(false)}
        bill={bill}
        result={result}
      />

      <CorporateReimbursementModal
        isOpen={showReimbursementModal}
        onClose={() => setShowReimbursementModal(false)}
        bill={bill}
        result={result}
        onUpdateReceiptImage={handleUpdateReceiptImage}
      />
    </div>
  );
}
