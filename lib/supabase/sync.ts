import { createClient, isSupabaseConfigured } from "./client";
import {
  getAllBills,
  getHostPaymentProfile,
  saveCompletedBill,
  saveHostPaymentProfile,
  StoredBillRecord,
} from "../storage/bill-storage";
import {
  getAppPreferences,
  getFriendGroups,
  getTripEvents,
  saveAppPreferences,
  saveFriendGroup,
  saveTripEvent,
} from "../storage/preferences-storage";

export interface SyncResult {
  success: boolean;
  uploadedCount: number;
  downloadedCount: number;
  error?: string;
}

async function upsertRecordWithClient(
  supabase: NonNullable<ReturnType<typeof createClient>>,
  userId: string,
  record: StoredBillRecord
): Promise<boolean> {
  const bill = record.bill;
  const result = record.result;

  const { error: billError } = await supabase.from("bills").upsert({
    id: bill.id,
    user_id: userId,
    title: bill.title,
    currency: bill.currency || "IDR",
    date: bill.date || record.updatedAt,
    status: bill.status || "calculated",
    source: bill.source || "manual",
    receipt_image_url: bill.receiptImageUrl || null,
    subtotal: result?.subtotal || 0,
    tax: result?.taxAmount || 0,
    service: result?.serviceChargeAmount || 0,
    discount: result?.discountAmount || 0,
    grand_total: result?.finalGrandTotal || 0,
    charges: bill.charges || {},
    payers: bill.payers || [],
    raw_bill_data: bill,
    raw_result_data: result,
    updated_at: new Date().toISOString(),
  });

  if (billError) {
    console.error("Failed to sync bill to Supabase:", billError);
    return false;
  }

  if (result?.participants && result.participants.length > 0) {
    const participantRows = result.participants.map((p, idx) => ({
      id: `${bill.id}_${p.participantId}`,
      bill_id: bill.id,
      name: p.name,
      display_order: idx,
      payment_status: p.paymentStatus || "pending",
      allocated_amount: p.finalTotal || 0,
      paid_at: p.paidAt || null,
    }));
    await supabase.from("bill_participants").upsert(participantRows);
  }

  if (bill.items && bill.items.length > 0) {
    const itemRows = bill.items.map((item) => ({
      id: `${bill.id}_${item.id}`,
      bill_id: bill.id,
      name: item.name,
      quantity: item.quantity,
      unit_price: item.unitPrice,
      total_price: item.totalPrice,
      assignments: item.assignments || [],
    }));
    await supabase.from("bill_items").upsert(itemRows);
  }

  return true;
}

/**
 * Automatically syncs a single bill record to Supabase if the user has an active session.
 */
export async function syncSingleBillInBackground(record: StoredBillRecord): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = createClient();
  if (!supabase) return;

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return;
    await upsertRecordWithClient(supabase, session.user.id, record);
  } catch {
    // Fail silently when offline
  }
}

/**
 * Deletes a bill from Supabase in background if the user has an active session.
 */
export async function deleteBillFromSupabaseInBackground(billId: string): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const supabase = createClient();
  if (!supabase) return;

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user) return;
    await supabase
      .from("bills")
      .delete()
      .eq("id", billId)
      .eq("user_id", session.user.id);
  } catch {
    // Fail silently when offline
  }
}

/**
 * Fetches a single bill by exact ID via secure RPC `get_shared_bill`
 * (prevents full-table enumeration by anon callers).
 */
export async function fetchPublicBillById(billId: string): Promise<StoredBillRecord | null> {
  if (!isSupabaseConfigured() || !billId || billId.length > 128) return null;
  const supabase = createClient();
  if (!supabase) return null;

  try {
    // Primary: call secure SECURITY DEFINER RPC
    const { data: rpcRows, error: rpcError } = await supabase.rpc(
      "get_shared_bill",
      { p_bill_id: billId }
    );

    if (!rpcError && Array.isArray(rpcRows) && rpcRows.length > 0) {
      const row = rpcRows[0];
      if (row.raw_bill_data && row.raw_result_data) {
        return {
          id: row.id,
          bill: row.raw_bill_data,
          result: row.raw_result_data,
          updatedAt: row.updated_at || new Date().toISOString(),
        };
      }
    }

    // Fallback: direct query (works for authenticated owner or before RPC migration is run)
    const { data, error } = await supabase
      .from("bills")
      .select("id, raw_bill_data, raw_result_data, updated_at")
      .eq("id", billId)
      .maybeSingle();

    if (error || !data || !data.raw_bill_data || !data.raw_result_data) {
      return null;
    }

    return {
      id: data.id,
      bill: data.raw_bill_data,
      result: data.raw_result_data,
      updatedAt: data.updated_at || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/**
 * Syncs Friend Groups, Trip Events, Preferences & Payment Profile into `profiles.settings`.
 */
export async function syncUserSettingsToSupabase(userId?: string): Promise<void> {
  if (!isSupabaseConfigured() || typeof window === "undefined") return;
  const supabase = createClient();
  if (!supabase) return;

  try {
    let uid = userId;
    if (!uid) {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      uid = session?.user?.id;
    }
    if (!uid) return;

    const settingsPayload = {
      friendGroups: getFriendGroups(),
      tripEvents: getTripEvents(),
      preferences: getAppPreferences(),
      paymentProfile: getHostPaymentProfile(),
      syncedAt: new Date().toISOString(),
    };

    await supabase
      .from("profiles")
      .update({
        settings: settingsPayload,
        updated_at: new Date().toISOString(),
      })
      .eq("id", uid);
  } catch {
    // Gracefully skip if settings column isn't migrated yet or offline
  }
}

/**
 * Pulls Friend Groups, Trip Events, Preferences & Payment Profile from `profiles.settings`.
 */
export async function fetchUserSettingsFromSupabase(userId: string): Promise<void> {
  if (!isSupabaseConfigured() || typeof window === "undefined") return;
  const supabase = createClient();
  if (!supabase) return;

  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("settings")
      .eq("id", userId)
      .maybeSingle();

    if (error || !data?.settings || typeof data.settings !== "object") return;
    const s = data.settings as Record<string, unknown>;

    if (Array.isArray(s.friendGroups)) {
      for (const grp of s.friendGroups) {
        if (grp && typeof grp === "object" && "id" in grp && "name" in grp) {
          saveFriendGroup(grp as never, { skipCloudSync: true });
        }
      }
    }

    if (Array.isArray(s.tripEvents)) {
      for (const trip of s.tripEvents) {
        if (trip && typeof trip === "object" && "id" in trip && "name" in trip) {
          saveTripEvent(trip as never, { skipCloudSync: true });
        }
      }
    }

    if (s.preferences && typeof s.preferences === "object") {
      saveAppPreferences(s.preferences as never, { skipCloudSync: true });
    }

    if (s.paymentProfile && typeof s.paymentProfile === "object") {
      const existingPay = getHostPaymentProfile();
      if (!existingPay || existingPay.accounts.length === 0) {
        saveHostPaymentProfile(s.paymentProfile as never);
      }
    }
  } catch {
    // Ignore if offline or schema not updated yet
  }
}

/**
 * Pushes all locally stored IndexedDB bills + user settings to Supabase.
 */
export async function syncLocalBillsToSupabase(userId: string): Promise<SyncResult> {
  if (!isSupabaseConfigured()) {
    return { success: false, uploadedCount: 0, downloadedCount: 0, error: "Supabase not configured" };
  }

  const supabase = createClient();
  if (!supabase) {
    return { success: false, uploadedCount: 0, downloadedCount: 0, error: "Client not initialized" };
  }

  try {
    const localRecords = await getAllBills();
    let uploadedCount = 0;

    for (const record of localRecords) {
      const ok = await upsertRecordWithClient(supabase, userId, record);
      if (ok) uploadedCount++;
    }

    await syncUserSettingsToSupabase(userId);

    return {
      success: true,
      uploadedCount,
      downloadedCount: 0,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown sync error";
    console.error("Sync error:", err);
    return {
      success: false,
      uploadedCount: 0,
      downloadedCount: 0,
      error: message,
    };
  }
}

/**
 * Pulls bills and settings from Supabase and restores them locally.
 */
export async function fetchBillsFromSupabase(userId: string): Promise<SyncResult> {
  if (!isSupabaseConfigured()) {
    return { success: false, uploadedCount: 0, downloadedCount: 0, error: "Supabase not configured" };
  }

  const supabase = createClient();
  if (!supabase) {
    return { success: false, uploadedCount: 0, downloadedCount: 0, error: "Client not initialized" };
  }

  try {
    await fetchUserSettingsFromSupabase(userId);

    const { data: bills, error } = await supabase
      .from("bills")
      .select("*")
      .eq("user_id", userId)
      .order("date", { ascending: false });

    if (error || !bills) {
      return { success: false, uploadedCount: 0, downloadedCount: 0, error: error?.message };
    }

    let downloadedCount = 0;
    for (const row of bills) {
      if (row.raw_bill_data && row.raw_result_data) {
        await saveCompletedBill(row.raw_bill_data, row.raw_result_data, {
          skipCloudSync: true,
        });
        downloadedCount++;
      }
    }

    return {
      success: true,
      uploadedCount: 0,
      downloadedCount,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch cloud bills";
    return {
      success: false,
      uploadedCount: 0,
      downloadedCount: 0,
      error: message,
    };
  }
}
