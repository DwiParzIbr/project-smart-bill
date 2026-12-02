import {
  getAllBills,
  getHostPaymentProfile,
  getUserProfile,
  saveCompletedBill,
  saveHostPaymentProfile,
  saveUserProfile,
  StoredBillRecord,
} from "./bill-storage";
import {
  getAppPreferences,
  getFriendGroups,
  getTripEvents,
  saveAppPreferences,
  saveFriendGroup,
  saveTripEvent,
} from "./preferences-storage";
import { AppPreferences, FriendGroup, HostPaymentProfile, TripEvent } from "../types/bill";
import { UserProfile } from "../types/user";

export interface SmartBillBackupPayload {
  version: 1;
  exportedAt: string;
  bills: StoredBillRecord[];
  friendGroups: FriendGroup[];
  tripEvents: TripEvent[];
  preferences: AppPreferences;
  userProfile: UserProfile | null;
  paymentProfile: HostPaymentProfile | null;
}

export async function createBackupPayload(): Promise<SmartBillBackupPayload> {
  const bills = await getAllBills();
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    bills,
    friendGroups: getFriendGroups(),
    tripEvents: getTripEvents(),
    preferences: getAppPreferences(),
    userProfile: getUserProfile(),
    paymentProfile: getHostPaymentProfile(),
  };
}

export async function downloadBackupJson(): Promise<void> {
  if (typeof window === "undefined") return;
  const payload = await createBackupPayload();
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().split("T")[0].replace(/-/g, "");

  const link = document.createElement("a");
  link.href = url;
  link.download = `SmartBill_Backup_${dateStamp}.json`;
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface RestoreSummary {
  restoredBills: number;
  restoredGroups: number;
  restoredTrips: number;
}

export async function restoreFromBackupJson(jsonText: string): Promise<RestoreSummary> {
  if (!jsonText || jsonText.length > 10 * 1024 * 1024) {
    throw new Error("File backup kosong atau terlalu besar (maksimal 10 MB).");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Format file bukan JSON yang valid.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Struktur file backup tidak dikenali.");
  }

  const data = parsed as Partial<SmartBillBackupPayload>;
  if (!Array.isArray(data.bills) && !Array.isArray(data.friendGroups)) {
    throw new Error("File ini bukan file backup Smart Bill yang valid.");
  }

  let restoredBills = 0;
  if (Array.isArray(data.bills)) {
    for (const rec of data.bills.slice(0, 500)) {
      if (rec?.bill?.id && rec?.result && Array.isArray(rec.bill.participants)) {
        await saveCompletedBill(rec.bill, rec.result, { skipCloudSync: true });
        restoredBills++;
      }
    }
  }

  let restoredGroups = 0;
  if (Array.isArray(data.friendGroups)) {
    for (const grp of data.friendGroups.slice(0, 100)) {
      if (grp?.id && grp?.name && Array.isArray(grp.members)) {
        saveFriendGroup(grp, { skipCloudSync: true });
        restoredGroups++;
      }
    }
  }

  let restoredTrips = 0;
  if (Array.isArray(data.tripEvents)) {
    for (const trip of data.tripEvents.slice(0, 100)) {
      if (trip?.id && trip?.name && Array.isArray(trip.billIds)) {
        saveTripEvent(trip, { skipCloudSync: true });
        restoredTrips++;
      }
    }
  }

  if (data.preferences && typeof data.preferences === "object") {
    saveAppPreferences(data.preferences, { skipCloudSync: true });
  }
  if (data.userProfile && typeof data.userProfile === "object" && data.userProfile.name) {
    saveUserProfile(data.userProfile);
  }
  if (data.paymentProfile && typeof data.paymentProfile === "object") {
    saveHostPaymentProfile(data.paymentProfile);
  }

  return { restoredBills, restoredGroups, restoredTrips };
}
