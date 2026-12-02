"use client";

import React, { useState, useEffect, useMemo } from "react";
import { FriendGroup, Participant } from "@/lib/types/bill";
import {
  UserPlus,
  X,
  User,
  Sparkles,
  Users,
  History,
  ChevronDown,
  ChevronUp,
  Settings2,
  Phone,
} from "lucide-react";
import { AlertDialog } from "@/components/ui/modal";
import { GroupManagerModal } from "@/components/bill/group-manager-modal";
import { getPastParticipants, PastParticipant } from "@/lib/storage/bill-storage";
import { getFriendGroups, findSavedPhoneByName } from "@/lib/storage/preferences-storage";

interface StepParticipantsProps {
  participants: Participant[];
  onChange: (participants: Participant[]) => void;
}

const AVATAR_COLORS = [
  "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
  "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
  "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800",
  "bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800",
];

export function StepParticipants({
  participants,
  onChange,
}: StepParticipantsProps) {
  const [nameInput, setNameInput] = useState("");
  const [showAlert, setShowAlert] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [friendGroups, setFriendGroups] = useState<FriendGroup[]>([]);
  const [pastParticipants, setPastParticipants] = useState<PastParticipant[]>([]);
  const [showAllPast, setShowAllPast] = useState(false);
  const [isInputFocused, setIsInputFocused] = useState(false);

  useEffect(() => {
    setFriendGroups(getFriendGroups());
    getPastParticipants().then((list) => {
      setPastParticipants(list);
    });
  }, []);

  const availablePastParticipants = useMemo(() => {
    return pastParticipants.filter(
      (past) =>
        !participants.some(
          (active) => active.name.trim().toLowerCase() === past.name.trim().toLowerCase()
        )
    );
  }, [pastParticipants, participants]);

  const matchingSuggestions = useMemo(() => {
    const q = nameInput.trim().toLowerCase();
    if (!q) return [];
    return availablePastParticipants.filter((past) =>
      past.name.toLowerCase().includes(q)
    );
  }, [nameInput, availablePastParticipants]);

  const addParticipant = (nameToAdd?: string, phone?: string) => {
    const finalName = (nameToAdd || nameInput).trim();
    if (!finalName) return;

    const isDuplicate = participants.some(
      (p) => p.name.trim().toLowerCase() === finalName.toLowerCase()
    );
    if (isDuplicate) {
      setNameInput("");
      return;
    }

    const resolvedPhone = phone || findSavedPhoneByName(finalName);

    const newParticipant: Participant = {
      id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: finalName,
      displayOrder: participants.length,
      phone: resolvedPhone,
    };

    onChange([...participants, newParticipant]);
    setNameInput("");
  };

  const applyFriendGroup = (group: FriendGroup) => {
    const nextList = [...participants];
    // If current participants are only default placeholders ("Saya", "Teman 1") and group has >=2 members, replace cleanly
    const isDefaultPlaceholders =
      nextList.length === 2 &&
      nextList[0].id === "p1" &&
      nextList[1].id === "p2" &&
      nextList[1].name === "Teman 1";

    const baseList = isDefaultPlaceholders ? [] : nextList;

    group.members.forEach((member, idx) => {
      const exists = baseList.some(
        (p) => p.name.trim().toLowerCase() === member.name.trim().toLowerCase()
      );
      if (!exists) {
        baseList.push({
          id: `p_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
          name: member.name.trim(),
          phone: member.phone,
          displayOrder: baseList.length,
        });
      }
    });

    if (baseList.length > 0) {
      onChange(baseList);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (
        matchingSuggestions.length > 0 &&
        matchingSuggestions[0].name.toLowerCase() === nameInput.trim().toLowerCase()
      ) {
        addParticipant(matchingSuggestions[0].name);
      } else {
        addParticipant();
      }
    }
  };

  const removeParticipant = (id: string) => {
    if (participants.length <= 1) {
      setShowAlert(true);
      return;
    }
    onChange(participants.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Daftar Peserta
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Tambahkan siapa saja yang ikut makan atau pilih 1-tap dari Grup Teman.
        </p>
      </div>

      {/* Input box & Autocomplete */}
      <div className="relative">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <User className="w-5 h-5" aria-hidden="true" />
            </div>
            <input
              type="text"
              aria-label="Ketik nama peserta"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onFocus={() => setIsInputFocused(true)}
              onBlur={() => setTimeout(() => setIsInputFocused(false), 200)}
              onKeyDown={handleKeyDown}
              placeholder="Ketik nama peserta…"
              autoComplete="off"
              className="w-full pl-11 pr-4 py-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:outline-none min-touch-target text-base shadow-2xs"
            />
          </div>
          <button
            type="button"
            onClick={() => addParticipant()}
            aria-label="Tambah peserta"
            className="px-5 py-3.5 bg-sky-600 hover:bg-sky-700 active:scale-95 text-white font-bold rounded-2xl shadow-sm transition-colors flex items-center gap-2 min-touch-target shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-sky-500"
          >
            <UserPlus className="w-5 h-5" aria-hidden="true" />
            <span className="hidden sm:inline">Tambah</span>
          </button>
        </div>

        {/* Autocomplete dropdown */}
        {isInputFocused && matchingSuggestions.length > 0 && (
          <div className="absolute left-0 right-16 top-full mt-1.5 z-20 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-lg overflow-hidden animate-in fade-in slide-in-from-top-1">
            <div className="p-2 border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-sky-500" aria-hidden="true" />
              <span>Saran dari Transaksi Lampau</span>
            </div>
            <div className="max-h-48 overflow-y-auto">
              {matchingSuggestions.slice(0, 5).map((match) => (
                <button
                  key={match.name}
                  type="button"
                  onMouseDown={() => addParticipant(match.name)}
                  className="w-full px-3.5 py-2.5 text-left flex items-center justify-between hover:bg-sky-50 dark:hover:bg-sky-950/60 text-slate-800 dark:text-slate-200 transition-colors text-sm font-medium"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 font-bold text-xs flex items-center justify-center">
                      {match.name.charAt(0).toUpperCase()}
                    </div>
                    <span>{match.name}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-normal">
                    {match.usageCount}x ikut
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Friend Groups 1-Tap Picker */}
      <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
            <Users className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
            <span>Grup Teman (1-Tap)</span>
          </div>
          <button
            type="button"
            onClick={() => setShowGroupModal(true)}
            className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
          >
            <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{friendGroups.length > 0 ? "Kelola Grup" : "+ Buat Grup"}</span>
          </button>
        </div>

        {friendGroups.length === 0 ? (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Simpan sirkel pertemanan (misal: &ldquo;Tim Kantor&rdquo;) beserta no. WA agar tidak perlu ketik satu per satu.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {friendGroups.map((grp) => (
              <button
                key={grp.id}
                type="button"
                onClick={() => applyFriendGroup(grp)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-transform active:scale-95 min-touch-target ${grp.color}`}
              >
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{grp.name}</span>
                <span className="opacity-75 text-[10px]">({grp.members.length})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Quick-Pick Chips: Pernah Ikut Sebelumnya */}
      {availablePastParticipants.length > 0 && (
        <div className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
              <History className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span>Pernah Ikut Sebelumnya</span>
            </div>
            {availablePastParticipants.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllPast(!showAllPast)}
                className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-0.5"
              >
                <span>{showAllPast ? "Ringkas" : `Semua (${availablePastParticipants.length})`}</span>
                {showAllPast ? (
                  <ChevronUp className="w-3 h-3" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3 h-3" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(showAllPast ? availablePastParticipants : availablePastParticipants.slice(0, 8)).map(
              (past) => (
                <button
                  key={past.name}
                  type="button"
                  onClick={() => addParticipant(past.name)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/60 border border-slate-200/80 dark:border-slate-700 hover:border-sky-300 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-sky-800 dark:hover:text-sky-300 transition-colors active:scale-95 shadow-2xs group min-touch-target"
                >
                  <span className="w-5 h-5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sky-700 dark:text-sky-300 font-bold text-[10px] flex items-center justify-center">
                    {past.name.charAt(0).toUpperCase()}
                  </span>
                  <span>{past.name}</span>
                  <span className="text-[10px] text-slate-400 font-normal">
                    +{past.usageCount}x
                  </span>
                </button>
              )
            )}
          </div>
        </div>
      )}

      {/* Participants List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
          <span>{participants.length} Orang Terdaftar</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {participants.map((p, idx) => {
            const colorClass = AVATAR_COLORS[idx % AVATAR_COLORS.length];
            return (
              <div
                key={p.id}
                className="flex items-center justify-between p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs transition-colors group hover:border-slate-300 dark:hover:border-slate-700"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm border shrink-0 ${colorClass}`}
                  >
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-white text-sm sm:text-base truncate block">
                      {p.name}
                    </span>
                    {p.phone && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <Phone className="w-2.5 h-2.5" aria-hidden="true" />
                        <span>{p.phone}</span>
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeParticipant(p.id)}
                  className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-xl transition-colors min-touch-target flex items-center justify-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  aria-label={`Hapus ${p.name}`}
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <GroupManagerModal
        isOpen={showGroupModal}
        onClose={() => setShowGroupModal(false)}
        onGroupsUpdated={(updated) => setFriendGroups(updated)}
      />

      <AlertDialog
        isOpen={showAlert}
        onClose={() => setShowAlert(false)}
        title="Minimal 1 Peserta"
        description="Tagihan harus memiliki minimal 1 orang peserta untuk menghitung pembagian pembayaran."
        variant="warning"
      />
    </div>
  );
}
