"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  CreditCard,
  Receipt,
  QrCode,
  ShieldCheck,
  ChevronRight,
  Info,
  Trash2,
  Briefcase,
  Edit3,
  Cloud,
  LogOut,
  RefreshCw,
  Download,
  Upload,
  KeyRound,
} from "lucide-react";
import {
  getAllBills,
  StoredBillRecord,
  clearAllBills,
  getUserProfile,
  saveUserProfile,
} from "@/lib/storage/bill-storage";
import { getFriendGroups } from "@/lib/storage/preferences-storage";
import {
  downloadBackupJson,
  restoreFromBackupJson,
} from "@/lib/storage/backup-restore";
import { HostPaymentProfile, CorporateReimbursementProfile } from "@/lib/types/bill";
import { UserProfile } from "@/lib/types/user";
import { PaymentProfileModal } from "@/components/bill/payment-profile-modal";
import { UserProfileModal } from "@/components/bill/user-profile-modal";
import { GroupManagerModal } from "@/components/bill/group-manager-modal";
import { AuthModal } from "@/components/auth/auth-modal";
import { ChangePasswordModal } from "@/components/auth/change-password-modal";
import { MonthlyAnalyticsCard } from "@/components/profile/monthly-analytics-card";
import { AppPreferencesCard } from "@/components/profile/app-preferences-card";
import { BaseModal, ConfirmDialog } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { formatCurrency } from "@/lib/utils";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { syncLocalBillsToSupabase, fetchBillsFromSupabase } from "@/lib/supabase/sync";
import {
  groupBillsByMonth,
  MonthSummary,
  exportMonthlyReportToExcel,
  generateMonthlyReportText,
} from "@/lib/reports/monthly-summary";

const PAYMENT_PROFILE_STORAGE_KEY = "smart_bill_payment_profile";
const CORPORATE_PROFILE_STORAGE_KEY = "smart_bill_corporate_profile";

export default function ProfilePage() {
  const { toast } = useToast();

  const [bills, setBills] = useState<StoredBillRecord[]>([]);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>("");
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [paymentProfile, setPaymentProfile] = useState<HostPaymentProfile | null>(null);
  const [corporateProfile, setCorporateProfile] = useState<CorporateReimbursementProfile | null>(null);
  const [groupCount, setGroupCount] = useState(0);

  const [showUserProfileModal, setShowUserProfileModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showCorporateModal, setShowCorporateModal] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const backupInputRef = React.useRef<HTMLInputElement | null>(null);

  const [tempCorpProfile, setTempCorpProfile] = useState<CorporateReimbursementProfile>({
    companyName: "",
    employeeName: "",
    employeeId: "",
    department: "",
    expenseCategory: "Makan Siang Tim (Team Lunch)",
    notes: "",
  });

  useEffect(() => {
    getAllBills().then((list) => setBills(list));
    setGroupCount(getFriendGroups().length);

    const savedUser = getUserProfile();
    if (savedUser) setUserProfile(savedUser);

    try {
      const savedPay = localStorage.getItem(PAYMENT_PROFILE_STORAGE_KEY);
      if (savedPay) setPaymentProfile(JSON.parse(savedPay));
    } catch {
      // ignore
    }

    try {
      const savedCorp = localStorage.getItem(CORPORATE_PROFILE_STORAGE_KEY);
      if (savedCorp) {
        const parsed = JSON.parse(savedCorp);
        setCorporateProfile(parsed);
        setTempCorpProfile(parsed);
      }
    } catch {
      // ignore
    }

    if (isSupabaseConfigured()) {
      const supabase = createClient();
      if (supabase) {
        supabase.auth.getSession().then(({ data: { session } }) => {
          if (session?.user) {
            const user = session.user;
            setUserProfile((prev) => {
              const updated: UserProfile = {
                name: user.user_metadata?.full_name || prev?.name || "Pengguna Smart Bill",
                email: user.email || prev?.email,
                avatarColor: user.user_metadata?.avatar_color || prev?.avatarColor,
                phone: user.user_metadata?.phone || prev?.phone,
                bio: prev?.bio,
                isCloudSynced: true,
                createdAt: prev?.createdAt || user.created_at,
                updatedAt: new Date().toISOString(),
              };
              saveUserProfile(updated);
              return updated;
            });
            fetchBillsFromSupabase(user.id).then(() => {
              getAllBills().then((list) => setBills(list));
            });
          }
        });

        const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
          if (event === "SIGNED_IN" && session?.user) {
            const user = session.user;
            setUserProfile((prev) => {
              const updated: UserProfile = {
                name: user.user_metadata?.full_name || prev?.name || "Pengguna Smart Bill",
                email: user.email || prev?.email,
                avatarColor: user.user_metadata?.avatar_color || prev?.avatarColor,
                phone: user.user_metadata?.phone || prev?.phone,
                bio: prev?.bio,
                isCloudSynced: true,
                createdAt: prev?.createdAt || user.created_at,
                updatedAt: new Date().toISOString(),
              };
              saveUserProfile(updated);
              return updated;
            });
            fetchBillsFromSupabase(user.id).then(() => {
              getAllBills().then((list) => setBills(list));
            });
          } else if (event === "SIGNED_OUT") {
            setUserProfile((prev) => {
              if (!prev) return null;
              const updated: UserProfile = { ...prev, isCloudSynced: false };
              saveUserProfile(updated);
              return updated;
            });
          }
        });

        return () => {
          authListener.subscription.unsubscribe();
        };
      }
    }
  }, []);

  const displayName =
    userProfile?.name ||
    paymentProfile?.hostName ||
    corporateProfile?.employeeName ||
    "Pengguna Smart Bill";

  const avatarGradient = userProfile?.avatarColor || "from-sky-600 to-cyan-500";
  const totalSpent = bills.reduce((sum, b) => sum + (b.result?.finalGrandTotal || 0), 0);
  const totalPeople = bills.reduce((sum, b) => sum + (b.bill?.participants?.length || 0), 0);

  const monthlySummaries = useMemo(() => groupBillsByMonth(bills), [bills]);

  useEffect(() => {
    if (monthlySummaries.length > 0 && !selectedMonthKey) {
      setSelectedMonthKey(monthlySummaries[0].monthKey);
    }
  }, [monthlySummaries, selectedMonthKey]);

  const handleManualSync = async () => {
    if (!isSupabaseConfigured()) {
      toast("Koneksi Supabase belum aktif.", "warning");
      return;
    }
    const supabase = createClient();
    if (!supabase) return;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) {
      setShowAuthModal(true);
      return;
    }
    setIsSyncing(true);
    try {
      await syncLocalBillsToSupabase(session.user.id);
      await fetchBillsFromSupabase(session.user.id);
      const updatedBills = await getAllBills();
      setBills(updatedBills);
      toast("Semua data berhasil disinkronkan ke Cloud!");
    } catch {
      toast("Gagal menyinkronkan data.", "error");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSignOut = async () => {
    if (isSupabaseConfigured()) {
      const supabase = createClient();
      if (supabase) await supabase.auth.signOut();
    }
    if (userProfile) {
      const updated = { ...userProfile, isCloudSynced: false };
      setUserProfile(updated);
      saveUserProfile(updated);
    }
    toast("Berhasil keluar dari Akun Cloud.", "info");
  };

  const handleSaveUserProfile = (newProfile: UserProfile) => {
    setUserProfile(newProfile);
    saveUserProfile(newProfile);
    toast("Profil berhasil diperbarui!");
  };

  const handleAuthSuccess = (email: string) => {
    const current = userProfile || {
      name: displayName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const updated: UserProfile = {
      ...current,
      email,
      isCloudSynced: true,
      updatedAt: new Date().toISOString(),
    };
    setUserProfile(updated);
    saveUserProfile(updated);
    toast("Akun Cloud berhasil terhubung!");
  };

  const handleSavePaymentProfile = (newProfile: HostPaymentProfile) => {
    setPaymentProfile(newProfile);
    try {
      localStorage.setItem(PAYMENT_PROFILE_STORAGE_KEY, JSON.stringify(newProfile));
      toast("Rekening & QRIS berhasil disimpan!");
    } catch {
      toast("Gagal menyimpan profil pembayaran.", "error");
    }
  };

  const handleSaveCorporateProfile = () => {
    setCorporateProfile(tempCorpProfile);
    try {
      localStorage.setItem(CORPORATE_PROFILE_STORAGE_KEY, JSON.stringify(tempCorpProfile));
      toast("Profil Klaim Kantor disimpan!");
    } catch {
      toast("Gagal menyimpan profil kantor.", "error");
    }
    setShowCorporateModal(false);
  };

  const handleClearAll = async () => {
    await clearAllBills();
    setBills([]);
    setShowClearConfirm(false);
    toast("Semua riwayat tagihan lokal telah dihapus.", "info");
  };

  const handleExportMonthExcel = (summary: MonthSummary) => {
    exportMonthlyReportToExcel(summary);
    toast(`Rekap Excel ${summary.monthLabel} berhasil diunduh!`);
  };

  const handleCopyMonthText = async (summary: MonthSummary) => {
    const text = generateMonthlyReportText(summary);
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      toast(`Ringkasan ${summary.monthLabel} disalin ke clipboard!`);
    }
  };

  const handleExportBackup = async () => {
    try {
      await downloadBackupJson();
      toast("File backup JSON berhasil diunduh!");
    } catch {
      toast("Gagal membuat file backup.", "error");
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const summary = await restoreFromBackupJson(text);
      const updatedBills = await getAllBills();
      setBills(updatedBills);
      setGroupCount(getFriendGroups().length);
      toast(
        `Berhasil memulihkan ${summary.restoredBills} tagihan, ${summary.restoredGroups} grup, & ${summary.restoredTrips} trip!`
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : "Gagal memulihkan file backup.", "error");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 pb-28 pt-4">
      <main className="max-w-xl mx-auto px-4 space-y-5">
        {/* Profile Header Card */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-4 min-w-0">
              <div
                className={`w-16 h-16 rounded-2xl bg-gradient-to-tr ${avatarGradient} text-white flex items-center justify-center font-extrabold text-2xl shadow-md shrink-0`}
              >
                {displayName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-extrabold text-slate-900 dark:text-white text-lg truncate">
                    {displayName}
                  </h1>
                  <span className="px-2 py-0.5 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 text-[10px] font-bold rounded-full border border-sky-200 dark:border-sky-800 shrink-0">
                    {userProfile?.isCloudSynced ? "Cloud Active" : "PWA User"}
                  </span>
                </div>
                {userProfile?.bio ? (
                  <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5 italic">
                    &ldquo;{userProfile.bio}&rdquo;
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {corporateProfile?.companyName
                      ? `${corporateProfile.companyName} • ${corporateProfile.department || "Karyawan"}`
                      : userProfile?.phone || "Smart Bill"}
                  </p>
                )}
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {userProfile?.isCloudSynced
                    ? "Tersinkronisasi ke Cloud"
                    : "Data tersimpan aman di perangkat lokal"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowUserProfileModal(true)}
              className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 shrink-0 shadow-2xs min-touch-target"
            >
              <Edit3 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Ubah</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
            <div className="p-2.5 bg-slate-50 dark:bg-slate-800/70 rounded-2xl">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Tagihan</p>
              <p className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {bills.length}
              </p>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-slate-800/70 rounded-2xl">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Teman</p>
              <p className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {totalPeople} org
              </p>
            </div>
            <div className="p-2.5 bg-slate-50 dark:bg-slate-800/70 rounded-2xl">
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Total</p>
              <p className="text-xs font-extrabold text-sky-700 dark:text-sky-400 mt-1 truncate tabular-nums">
                {formatCurrency(totalSpent, "IDR")}
              </p>
            </div>
          </div>
        </div>

        {/* Cloud Sync Section */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  userProfile?.isCloudSynced
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400"
                    : "bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400"
                }`}
              >
                <Cloud className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                    Akun & Pencadangan Cloud
                  </h2>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 ${
                      userProfile?.isCloudSynced
                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {userProfile?.isCloudSynced ? "Terhubung" : "Mode Tamu"}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {userProfile?.isCloudSynced
                    ? `Aktif (${userProfile.email || "Akun Terhubung"})`
                    : "Cadangkan riwayat tagihan agar aman saat ganti perangkat"}
                </p>
              </div>
            </div>
            {userProfile?.isCloudSynced ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowChangePasswordModal(true)}
                  className="p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl transition-colors min-touch-target shrink-0 flex items-center justify-center"
                  title="Ubah Kata Sandi"
                  aria-label="Ubah Kata Sandi"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleManualSync}
                  disabled={isSyncing}
                  className="p-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl transition-colors min-touch-target shrink-0 flex items-center justify-center"
                  title="Sinkronkan Sekarang"
                  aria-label="Sinkronkan Sekarang"
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncing ? "animate-spin text-sky-600" : ""}`} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950 px-3 py-1.5 bg-rose-50 dark:bg-rose-950/60 rounded-xl transition-colors min-touch-target shrink-0 flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="text-xs font-bold text-sky-600 dark:text-sky-400 px-3 py-1.5 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 rounded-xl transition-colors min-touch-target shrink-0"
              >
                Masuk / Daftar
              </button>
            )}
          </div>
        </div>

        {/* Modular App Preferences, Dark Mode & Friend Groups */}
        <AppPreferencesCard
          onOpenGroupManager={() => setShowGroupModal(true)}
          groupCount={groupCount}
        />

        {/* Modular Monthly Analytics & Visual Charts */}
        <MonthlyAnalyticsCard
          monthlySummaries={monthlySummaries}
          selectedMonthKey={selectedMonthKey}
          onSelectMonth={setSelectedMonthKey}
          onExportExcel={handleExportMonthExcel}
          onCopyText={handleCopyMonthText}
        />

        {/* Payment Profile Section */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                  Rekening & QRIS Penagih
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Untuk menerima transfer dari rekan saat bagi tagihan
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPaymentModal(true)}
              className="text-xs font-bold text-sky-600 dark:text-sky-400 px-3 py-1.5 bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 rounded-xl transition-colors min-touch-target shrink-0"
            >
              {paymentProfile ? "Ubah" : "Atur"}
            </button>
          </div>

          {paymentProfile && paymentProfile.accounts.length > 0 ? (
            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {paymentProfile.accounts.map((acc, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-100 dark:border-slate-800"
                  >
                    <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300 px-1.5 py-0.5 bg-sky-100 dark:bg-sky-950 rounded">
                      {acc.provider}
                    </span>
                    <p className="text-xs font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
                      {acc.accountNumber}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      a.n {acc.accountHolder}
                    </p>
                  </div>
                ))}
              </div>

              {paymentProfile.qrisImageUrl && (
                <div className="p-3 bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <QrCode className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                        QRIS Tersimpan
                      </p>
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400">
                        Rekan dapat langsung scan QRIS Anda
                      </p>
                    </div>
                  </div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={paymentProfile.qrisImageUrl}
                    alt="QRIS Preview"
                    width={40}
                    height={40}
                    className="w-10 h-10 object-contain rounded-lg border border-emerald-200 bg-white"
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada rekening atau QRIS tersimpan.
              </p>
              <button
                type="button"
                onClick={() => setShowPaymentModal(true)}
                className="mt-2 text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline"
              >
                + Tambah Rekening / Upload QRIS Sekarang
              </button>
            </div>
          )}
        </div>

        {/* Corporate Reimbursement Profile */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Briefcase className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-slate-900 dark:text-white text-sm truncate">
                  Profil Klaim Kantor (Reimbursement)
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Untuk otomatisasi cetak PDF A4 & Excel klaim HRD/Finance
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCorporateModal(true)}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-xl transition-colors min-touch-target shrink-0"
            >
              {corporateProfile?.companyName ? "Ubah" : "Atur"}
            </button>
          </div>

          {corporateProfile?.companyName ? (
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-100 dark:border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Perusahaan:</span>
                <span className="font-bold text-slate-900 dark:text-white">{corporateProfile.companyName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Pemohon:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {corporateProfile.employeeName || "-"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">NIK / ID:</span>
                <span className="text-slate-800 dark:text-slate-200">{corporateProfile.employeeId || "-"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Divisi / Dept:</span>
                <span className="text-slate-800 dark:text-slate-200">{corporateProfile.department || "Operasional"}</span>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Belum ada data profil kantor tersimpan.
              </p>
              <button
                type="button"
                onClick={() => setShowCorporateModal(true)}
                className="mt-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                + Atur Nama Kantor & NIK Karyawan
              </button>
            </div>
          )}
        </div>

        {/* Storage & Danger Zone */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
          <h2 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
            <Info className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Penyimpanan & Data</span>
          </h2>

          <div className="space-y-2">
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportBackup}
              className="hidden"
            />

            <div className="grid grid-cols-2 gap-2 pb-1">
              <button
                type="button"
                onClick={handleExportBackup}
                className="py-2.5 px-3 bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 min-touch-target transition-colors"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Backup JSON</span>
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="py-2.5 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 min-touch-target transition-colors"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Restore JSON</span>
              </button>
            </div>

            <Link
              href="/history"
              className="flex items-center justify-between p-3 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-2xl transition-colors"
            >
              <div className="flex items-center gap-3">
                <Receipt className="w-4 h-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Lihat Semua Riwayat</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">Kelola tagihan, piutang, dan trip</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              disabled={bills.length === 0}
              className="w-full flex items-center justify-between p-3 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-400 rounded-2xl transition-colors disabled:opacity-50 disabled:pointer-events-none"
            >
              <div className="flex items-center gap-3">
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <div className="text-left">
                  <p className="text-xs font-bold">Bersihkan Riwayat Lokal</p>
                  <p className="text-[10px] text-rose-400">
                    Hapus {bills.length} tagihan yang tersimpan di perangkat ini
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-rose-400" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Footer Info */}
        <div className="text-center py-4 space-y-1">
          <p className="text-xs font-bold text-slate-600 dark:text-slate-400">Smart Bill</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Versi 2.0.0 • Progressive Web App (PWA)
          </p>
        </div>
      </main>

      {/* Modals */}
      <UserProfileModal
        isOpen={showUserProfileModal}
        onClose={() => setShowUserProfileModal(false)}
        initialProfile={userProfile}
        onSave={handleSaveUserProfile}
      />

      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onSuccess={handleAuthSuccess}
      />

      <PaymentProfileModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        initialProfile={paymentProfile}
        onSave={handleSavePaymentProfile}
      />

      <GroupManagerModal
        isOpen={showGroupModal}
        onClose={() => setShowGroupModal(false)}
        onGroupsUpdated={(updated) => setGroupCount(updated.length)}
      />

      <ChangePasswordModal
        isOpen={showChangePasswordModal}
        onClose={() => setShowChangePasswordModal(false)}
        onSuccess={() => toast("Kata sandi akun Cloud berhasil diubah!")}
      />

      <BaseModal
        isOpen={showCorporateModal}
        onClose={() => setShowCorporateModal(false)}
        title="Profil Klaim Kantor"
      >
        <div className="p-5 space-y-4">
          <div className="space-y-3">
            <div>
              <label htmlFor="corp-company" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nama Perusahaan / Kantor
              </label>
              <input
                id="corp-company"
                type="text"
                value={tempCorpProfile.companyName}
                onChange={(e) =>
                  setTempCorpProfile({ ...tempCorpProfile, companyName: e.target.value })
                }
                placeholder="Contoh: PT Maju Bersama…"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none min-touch-target"
              />
            </div>

            <div>
              <label htmlFor="corp-emp" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nama Pemohon (Karyawan)
              </label>
              <input
                id="corp-emp"
                type="text"
                value={tempCorpProfile.employeeName}
                onChange={(e) =>
                  setTempCorpProfile({ ...tempCorpProfile, employeeName: e.target.value })
                }
                placeholder="Contoh: Budi Santoso…"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none min-touch-target"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="corp-id" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  NIK / ID Karyawan
                </label>
                <input
                  id="corp-id"
                  type="text"
                  value={tempCorpProfile.employeeId || ""}
                  onChange={(e) =>
                    setTempCorpProfile({ ...tempCorpProfile, employeeId: e.target.value })
                  }
                  placeholder="EMP-12345"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none min-touch-target"
                />
              </div>

              <div>
                <label htmlFor="corp-dept" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Divisi / Dept
                </label>
                <input
                  id="corp-dept"
                  type="text"
                  value={tempCorpProfile.department || ""}
                  onChange={(e) =>
                    setTempCorpProfile({ ...tempCorpProfile, department: e.target.value })
                  }
                  placeholder="Operasional / HRD"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none min-touch-target"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCorporateModal(false)}
              className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 font-bold text-slate-700 dark:text-slate-200 rounded-xl text-xs min-touch-target"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleSaveCorporateProfile}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 font-bold text-white rounded-xl text-xs shadow-md min-touch-target"
            >
              Simpan Profil
            </button>
          </div>
        </div>
      </BaseModal>

      <ConfirmDialog
        isOpen={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        onConfirm={handleClearAll}
        title="Bersihkan Semua Riwayat Lokal?"
        description="Tindakan ini akan menghapus seluruh tagihan dari penyimpanan perangkat ini. Data yang sudah tersinkron ke Cloud tetap aman di akun Anda."
        confirmText="Ya, Hapus Semua"
        cancelText="Batal"
        variant="danger"
      />
    </div>
  );
}
