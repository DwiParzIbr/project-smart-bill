import { createClient, isSupabaseConfigured } from "./client";
import { getAllBills, saveCompletedBill, StoredBillRecord } from "../storage/bill-storage";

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
 * Fetches a single bill by ID from Supabase for public share links (works across devices).
 */
export async function fetchPublicBillById(billId: string): Promise<StoredBillRecord | null> {
  if (!isSupabaseConfigured() || !billId) return null;
  const supabase = createClient();
  if (!supabase) return null;

  try {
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
 * Pushes all locally stored IndexedDB bills to Supabase under the authenticated user.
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
 * Pulls bills from Supabase and restores them to the user's local device storage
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
