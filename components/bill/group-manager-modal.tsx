"use client";

import React, { useState, useEffect } from "react";
import { BaseModal } from "@/components/ui/modal";
import { FriendContact, FriendGroup } from "@/lib/types/bill";
import {
  getFriendGroups,
  saveFriendGroup,
  deleteFriendGroup,
} from "@/lib/storage/preferences-storage";
import { Users, Plus, Trash2, Pencil, Phone, UserPlus, Check } from "lucide-react";

const GROUP_COLORS = [
  "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
  "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  "bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800",
  "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
];

interface GroupManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGroupsUpdated?: (groups: FriendGroup[]) => void;
}

export function GroupManagerModal({
  isOpen,
  onClose,
  onGroupsUpdated,
}: GroupManagerModalProps) {
  const [groups, setGroups] = useState<FriendGroup[]>([]);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  // Form state
  const [groupName, setGroupName] = useState("");
  const [groupColor, setGroupColor] = useState(GROUP_COLORS[0]);
  const [members, setMembers] = useState<FriendContact[]>([]);
  const [memberName, setMemberName] = useState("");
  const [memberPhone, setMemberPhone] = useState("");

  useEffect(() => {
    if (isOpen) {
      setGroups(getFriendGroups());
      resetForm();
    }
  }, [isOpen]);

  const resetForm = () => {
    setIsCreating(false);
    setEditingGroupId(null);
    setGroupName("");
    setGroupColor(GROUP_COLORS[0]);
    setMembers([]);
    setMemberName("");
    setMemberPhone("");
  };

  const startCreate = () => {
    resetForm();
    setIsCreating(true);
  };

  const startEdit = (group: FriendGroup) => {
    setEditingGroupId(group.id);
    setIsCreating(true);
    setGroupName(group.name);
    setGroupColor(group.color || GROUP_COLORS[0]);
    setMembers([...group.members]);
    setMemberName("");
    setMemberPhone("");
  };

  const handleAddMember = () => {
    const cleanName = memberName.trim();
    if (!cleanName) return;
    const exists = members.some(
      (m) => m.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (exists) {
      setMemberName("");
      return;
    }
    setMembers([
      ...members,
      { name: cleanName, phone: memberPhone.trim() || undefined },
    ]);
    setMemberName("");
    setMemberPhone("");
  };

  const handleRemoveMember = (index: number) => {
    setMembers(members.filter((_, idx) => idx !== index));
  };

  const handleSaveGroup = () => {
    const cleanTitle = groupName.trim();
    if (!cleanTitle || members.length === 0) return;

    const now = new Date().toISOString();
    const payload: FriendGroup = {
      id: editingGroupId || `grp_${Date.now()}`,
      name: cleanTitle,
      color: groupColor,
      members,
      createdAt: editingGroupId
        ? groups.find((g) => g.id === editingGroupId)?.createdAt || now
        : now,
      updatedAt: now,
    };

    const next = saveFriendGroup(payload);
    setGroups(next);
    if (onGroupsUpdated) onGroupsUpdated(next);
    resetForm();
  };

  const handleDeleteGroup = (id: string) => {
    const next = deleteFriendGroup(id);
    setGroups(next);
    if (onGroupsUpdated) onGroupsUpdated(next);
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={isCreating ? (editingGroupId ? "Ubah Grup Teman" : "Buat Grup Teman Baru") : "Grup & Kontak Teman"}
      maxWidthClass="max-w-md"
      position="sheet"
    >
      <div className="p-5 space-y-4">
        {isCreating ? (
          <div className="space-y-4">
            <div>
              <label
                htmlFor="group-name"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5"
              >
                Nama Grup / Sirkel
              </label>
              <input
                id="group-name"
                type="text"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Contoh: Tim Kantor, Geng Futsal…"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
              />
            </div>

            <div>
              <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                Warna Label
              </span>
              <div className="flex gap-2">
                {GROUP_COLORS.map((cls, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setGroupColor(cls)}
                    aria-label={`Pilih warna ${i + 1}`}
                    className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-transform ${cls} ${
                      groupColor === cls ? "ring-2 ring-sky-500 scale-105" : ""
                    }`}
                  >
                    {groupColor === cls && <Check className="w-4 h-4" aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                Tambah Anggota & No. WhatsApp (Opsional)
              </span>
              <div className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddMember();
                    }
                  }}
                  placeholder="Nama…"
                  aria-label="Nama anggota"
                  className="col-span-5 px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  value={memberPhone}
                  onChange={(e) => setMemberPhone(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddMember();
                    }
                  }}
                  placeholder="0812… (opsional)"
                  aria-label="Nomor WhatsApp anggota"
                  className="col-span-5 px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:ring-2 focus:ring-sky-500 focus:outline-none min-touch-target"
                />
                <button
                  type="button"
                  onClick={handleAddMember}
                  aria-label="Tambah anggota ke grup"
                  className="col-span-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl flex items-center justify-center min-touch-target transition-colors"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {members.length > 0 && (
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {members.map((m, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {m.name}
                      </p>
                      {m.phone && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          <span>{m.phone}</span>
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMember(idx)}
                      aria-label={`Hapus ${m.name}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={resetForm}
                className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs min-touch-target"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveGroup}
                disabled={!groupName.trim() || members.length === 0}
                className="flex-1 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs shadow-sm min-touch-target"
              >
                Simpan Grup ({members.length})
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Simpan sirkel pertemanan beserta nomor WhatsApp agar Anda bisa menambahkan seluruh anggota dalam 1 tap saat split bill.
            </p>

            <button
              type="button"
              onClick={startCreate}
              className="w-full py-3 px-4 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 shadow-sm min-touch-target transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Buat Grup Teman Baru</span>
            </button>

            {groups.length === 0 ? (
              <div className="p-6 bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl text-center space-y-1.5">
                <Users className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" aria-hidden="true" />
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Belum ada grup tersimpan
                </p>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  Buat grup seperti &ldquo;Tim Kantor&rdquo; atau &ldquo;Anak Kost&rdquo; untuk mempercepat input.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {groups.map((grp) => (
                  <div
                    key={grp.id}
                    className="p-3.5 bg-white dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg text-xs font-bold border truncate ${
                            grp.color || GROUP_COLORS[0]
                          }`}
                        >
                          {grp.name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                          {grp.members.length} orang
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(grp)}
                          aria-label={`Ubah grup ${grp.name}`}
                          className="p-2 text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/60 rounded-xl"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteGroup(grp.id)}
                          aria-label={`Hapus grup ${grp.name}`}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/60 rounded-xl"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {grp.members.map((m, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 dark:bg-slate-900 text-slate-700 dark:text-slate-300 rounded-lg text-[11px] font-medium"
                        >
                          <span>{m.name}</span>
                          {m.phone && (
                            <Phone className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          )}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </BaseModal>
  );
}
