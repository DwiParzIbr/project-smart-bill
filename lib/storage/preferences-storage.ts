import { AppPreferences, FriendGroup, TripEvent } from "../types/bill";

const PREFERENCES_KEY = "smart_bill_app_preferences";
const GROUPS_KEY = "smart_bill_friend_groups";
const TRIPS_KEY = "smart_bill_trip_events";

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: "system",
  defaultTaxRate: 10,
  defaultServiceRate: 0,
  defaultCurrency: "IDR",
  defaultRoundingStep: 1,
};

function triggerCloudSettingsSync() {
  if (typeof window === "undefined") return;
  import("../supabase/sync")
    .then((mod) => mod.syncUserSettingsToSupabase())
    .catch(() => {});
}

export function getAppPreferences(): AppPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return { ...DEFAULT_PREFERENCES, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function saveAppPreferences(
  patch: Partial<AppPreferences>,
  options?: { skipCloudSync?: boolean }
): AppPreferences {
  const next = { ...getAppPreferences(), ...patch };
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PREFERENCES_KEY, JSON.stringify(next));
      if (!options?.skipCloudSync) triggerCloudSettingsSync();
    } catch (err) {
      console.error("Failed to save preferences", err);
    }
  }
  return next;
}

// ----------------- Friend Groups & Contacts -----------------

export function getFriendGroups(): FriendGroup[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(GROUPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveFriendGroup(
  group: FriendGroup,
  options?: { skipCloudSync?: boolean }
): FriendGroup[] {
  const existing = getFriendGroups();
  const idx = existing.findIndex((g) => g.id === group.id);
  const updated =
    idx >= 0
      ? existing.map((g) => (g.id === group.id ? group : g))
      : [group, ...existing];

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify(updated));
      if (!options?.skipCloudSync) triggerCloudSettingsSync();
    } catch (err) {
      console.error("Failed to save friend groups", err);
    }
  }
  return updated;
}

export function deleteFriendGroup(groupId: string): FriendGroup[] {
  const updated = getFriendGroups().filter((g) => g.id !== groupId);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify(updated));
      triggerCloudSettingsSync();
    } catch (err) {
      console.error("Failed to delete friend group", err);
    }
  }
  return updated;
}

/**
 * Looks up a saved WhatsApp phone number by participant name across all friend groups
 */
export function findSavedPhoneByName(name: string): string | undefined {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return undefined;
  const groups = getFriendGroups();
  for (const g of groups) {
    const found = g.members.find(
      (m) => m.name.trim().toLowerCase() === normalized && m.phone?.trim()
    );
    if (found?.phone) return found.phone.trim();
  }
  return undefined;
}

// ----------------- Trip / Multi-Bill Events -----------------

export function getTripEvents(): TripEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(TRIPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveTripEvent(
  trip: TripEvent,
  options?: { skipCloudSync?: boolean }
): TripEvent[] {
  const existing = getTripEvents();
  const idx = existing.findIndex((t) => t.id === trip.id);
  const updated =
    idx >= 0
      ? existing.map((t) => (t.id === trip.id ? trip : t))
      : [trip, ...existing];

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(TRIPS_KEY, JSON.stringify(updated));
      if (!options?.skipCloudSync) triggerCloudSettingsSync();
    } catch (err) {
      console.error("Failed to save trip events", err);
    }
  }
  return updated;
}

export function deleteTripEvent(tripId: string): TripEvent[] {
  const updated = getTripEvents().filter((t) => t.id !== tripId);
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(TRIPS_KEY, JSON.stringify(updated));
      triggerCloudSettingsSync();
    } catch (err) {
      console.error("Failed to delete trip event", err);
    }
  }
  return updated;
}
