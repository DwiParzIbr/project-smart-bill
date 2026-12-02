"use client";

import React, { Suspense, useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Stepper } from "@/components/mobile/stepper";
import { StickySummaryBar } from "@/components/bill/sticky-summary-bar";
import { StepInfo } from "@/components/bill/steps/step-info";
import { StepParticipants } from "@/components/bill/steps/step-participants";
import { StepItems } from "@/components/bill/steps/step-items";
import { StepAssignments } from "@/components/bill/steps/step-assignments";
import { StepCharges } from "@/components/bill/steps/step-charges";
import { StepReview } from "@/components/bill/steps/step-review";
import { BillData } from "@/lib/types/bill";
import { createDefaultBill } from "@/lib/storage/default-bill";
import {
  saveDraft,
  getDraft,
  clearDraft,
  getBillById,
  saveCompletedBill,
} from "@/lib/storage/bill-storage";
import { calculateBill } from "@/lib/calculation/engine";
import { RotateCcw, ArrowLeft, CheckCircle2, Edit3 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { DashboardSkeleton } from "@/components/ui/skeleton";

type StepKey = "info" | "participants" | "items" | "assignments" | "charges" | "review";

interface StepConfig {
  key: StepKey;
  title: string;
  shortTitle: string;
}

const ALL_MANUAL_STEPS: StepConfig[] = [
  { key: "info", title: "Informasi", shortTitle: "Info" },
  { key: "participants", title: "Peserta", shortTitle: "Peserta" },
  { key: "items", title: "Menu", shortTitle: "Menu" },
  { key: "assignments", title: "Pemesan", shortTitle: "Bagi" },
  { key: "charges", title: "Pajak & Biaya", shortTitle: "Biaya" },
  { key: "review", title: "Review", shortTitle: "Review" },
];

const SCAN_STEPS: StepConfig[] = [
  { key: "info", title: "Informasi", shortTitle: "Info" },
  { key: "participants", title: "Peserta", shortTitle: "Peserta" },
  { key: "assignments", title: "Pemesan", shortTitle: "Bagi" },
  { key: "charges", title: "Pajak & Biaya", shortTitle: "Biaya" },
  { key: "review", title: "Review", shortTitle: "Review" },
];

function CreateBillContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const editId = searchParams.get("edit");
  const duplicateId = searchParams.get("duplicate");

  const [currentStep, setCurrentStep] = useState(1);
  const [bill, setBill] = useState<BillData>(createDefaultBill());
  const [isLoaded, setIsLoaded] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [itemsError, setItemsError] = useState<string | null>(null);
  const [existingPaidMap, setExistingPaidMap] = useState<Record<string, { status: "pending" | "paid"; paidAt?: string }>>({});

  // Load existing bill (edit/duplicate) or draft on mount
  useEffect(() => {
    const init = async () => {
      if (editId) {
        const record = await getBillById(editId);
        if (record) {
          setBill(record.bill);
          setIsEditMode(true);
          const paidMap: Record<string, { status: "pending" | "paid"; paidAt?: string }> = {};
          record.result.participants.forEach((p) => {
            paidMap[p.participantId] = { status: p.paymentStatus, paidAt: p.paidAt };
          });
          setExistingPaidMap(paidMap);
          setIsLoaded(true);
          return;
        }
      }

      if (duplicateId) {
        const record = await getBillById(duplicateId);
        if (record) {
          const newId =
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `bill_${Date.now()}`;
          const nowIso = new Date().toISOString();
          setBill({
            ...record.bill,
            id: newId,
            title: `${record.bill.title} (Salinan)`,
            date: nowIso.split("T")[0],
            status: "draft",
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          setIsEditMode(false);
          setIsLoaded(true);
          toast("Tagihan diduplikasi. Silakan sesuaikan sebelum disimpan.", "info");
          return;
        }
      }

      const saved = await getDraft();
      if (saved && saved.items) {
        setBill(saved);
      }
      setIsLoaded(true);
    };
    init();
  }, [editId, duplicateId, toast]);

  // Auto-save draft on changes (only when not editing a finalized bill)
  useEffect(() => {
    if (isLoaded && !isEditMode) {
      saveDraft(bill);
    }
  }, [bill, isLoaded, isEditMode]);

  const isFromScan = !isEditMode && (bill.source === "scan" || Boolean(bill.receiptImageUrl));

  const steps = useMemo(() => {
    const rawConfigs = isFromScan ? SCAN_STEPS : ALL_MANUAL_STEPS;
    return rawConfigs.map((s, idx) => ({
      id: idx + 1,
      key: s.key,
      title: s.title,
      shortTitle: s.shortTitle,
    }));
  }, [isFromScan]);

  useEffect(() => {
    if (currentStep > steps.length) {
      setCurrentStep(steps.length);
    }
  }, [currentStep, steps.length]);

  const activeStep = steps[currentStep - 1] || steps[0];
  const activeStepKey = activeStep.key;

  const estimatedTotal = useMemo(() => {
    const calc = calculateBill(bill.participants, bill.items, bill.charges);
    return calc.finalGrandTotal;
  }, [bill]);

  const handleNext = async () => {
    if (activeStepKey === "info" && !bill.title.trim()) {
      setTitleError("Silakan masukkan nama acara, resto, atau tagihan sebelum melanjutkan.");
      const el = document.getElementById("bill-title");
      el?.focus();
      return;
    }
    setTitleError(null);

    if (activeStepKey === "participants" && bill.participants.length === 0) {
      toast("Tambahkan minimal 1 orang peserta.", "warning");
      return;
    }
    if (activeStepKey === "items" && bill.items.length === 0) {
      setItemsError("Tambahkan minimal 1 menu pesanan beserta harganya sebelum melanjutkan.");
      const el = document.getElementById("item-name");
      el?.focus();
      return;
    }
    setItemsError(null);

    if (currentStep < steps.length) {
      setCurrentStep(currentStep + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const finalResult = calculateBill(bill.participants, bill.items, bill.charges);

      // Preserve existing paid statuses when editing a bill
      if (isEditMode) {
        finalResult.participants = finalResult.participants.map((p) => {
          const prev = existingPaidMap[p.participantId];
          if (prev) {
            return { ...p, paymentStatus: prev.status, paidAt: prev.paidAt };
          }
          return p;
        });
      }

      const allPaid =
        finalResult.participants.length > 0 &&
        finalResult.participants.every((p) => p.paymentStatus === "paid");

      const finalizedBill: BillData = {
        ...bill,
        status: allPaid ? "completed" : "calculated",
        updatedAt: new Date().toISOString(),
      };

      await saveCompletedBill(finalizedBill, finalResult);
      if (!isEditMode) {
        await clearDraft();
      }
      toast(isEditMode ? "Perubahan tagihan berhasil disimpan!" : "Tagihan berhasil dihitung & disimpan!");
      router.push(`/bill/${finalizedBill.id}/result`);
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const executeResetDraft = () => {
    clearDraft();
    setBill(createDefaultBill());
    setCurrentStep(1);
    setTitleError(null);
    setItemsError(null);
    toast("Draft formulir direset.", "info");
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 max-w-xl mx-auto pt-8">
        <DashboardSkeleton />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-32">
      <Stepper
        currentStep={currentStep}
        steps={steps}
        onSelectStep={(step) => {
          if (step <= currentStep || bill.items.length > 0 || isEditMode) {
            setCurrentStep(step);
          }
        }}
      />

      <main className="max-w-xl mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-4">
          <button
            type="button"
            onClick={() => router.push(isEditMode && editId ? `/bill/${editId}/result` : "/")}
            className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 font-medium transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg px-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEditMode ? "Batal Edit" : "Ke Beranda"}</span>
          </button>

          {isEditMode ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 rounded-full text-[11px] font-bold">
              <Edit3 className="w-3 h-3" aria-hidden="true" />
              Mode Edit Tagihan
            </span>
          ) : (
            <div className="flex items-center gap-3">
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                Draft tersimpan
              </span>
              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className="text-xs text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center gap-1 transition-colors py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg px-1"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Form</span>
              </button>
            </div>
          )}
        </div>

        {activeStepKey === "info" && (
          <StepInfo
            bill={bill}
            titleError={titleError}
            onChange={(patch) => {
              if (patch.title && titleError) setTitleError(null);
              setBill((prev) => ({ ...prev, ...patch }));
            }}
          />
        )}

        {activeStepKey === "participants" && (
          <StepParticipants
            participants={bill.participants}
            onChange={(participants) =>
              setBill((prev) => ({ ...prev, participants }))
            }
          />
        )}

        {activeStepKey === "items" && (
          <StepItems
            items={bill.items}
            currency={bill.currency}
            stepError={itemsError}
            onChange={(items) => {
              if (items.length > 0 && itemsError) setItemsError(null);
              setBill((prev) => ({ ...prev, items }));
            }}
          />
        )}

        {activeStepKey === "assignments" && (
          <StepAssignments
            items={bill.items}
            participants={bill.participants}
            currency={bill.currency}
            onChange={(items) => setBill((prev) => ({ ...prev, items }))}
          />
        )}

        {activeStepKey === "charges" && (
          <StepCharges
            charges={bill.charges}
            currency={bill.currency}
            onChange={(charges) => setBill((prev) => ({ ...prev, charges }))}
          />
        )}

        {activeStepKey === "review" && <StepReview bill={bill} />}
      </main>

      <StickySummaryBar
        itemCount={bill.items.length}
        participantCount={bill.participants.length}
        estimatedTotal={estimatedTotal}
        currency={bill.currency}
        currentStep={currentStep}
        totalSteps={steps.length}
        onNext={handleNext}
        onBack={handleBack}
        isEditMode={isEditMode}
      />

      <ConfirmDialog
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={executeResetDraft}
        title="Hapus Draft Tagihan?"
        description="Semua data nama tagihan, peserta, dan daftar menu yang sedang Anda isi akan dihapus dan formulir kembali ke awal. Tindakan ini tidak dapat dibatalkan."
        confirmText="Ya, Hapus Draft"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}

export default function CreateBillPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 max-w-xl mx-auto pt-8">
          <DashboardSkeleton />
        </div>
      }
    >
      <CreateBillContent />
    </Suspense>
  );
}
