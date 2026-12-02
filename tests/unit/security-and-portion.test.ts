import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { sanitizeSpreadsheetCell } from "@/lib/utils";
import { calculateItemAllocations } from "@/lib/calculation/engine";
import { checkRateLimit, resetRateLimitsForTest } from "@/lib/server/rate-limit";
import { resolveAllowedGeminiModels, ALLOWED_GEMINI_MODELS } from "@/lib/ocr/gemini-models";
import { isAdminConfigured, validateAdminCredentials } from "@/lib/admin/auth";
import { upsertTransactionFromBill, deleteTransaction } from "@/lib/server/transaction-store";
import { createDefaultBill } from "@/lib/storage/default-bill";
import { calculateBill } from "@/lib/calculation/engine";
import { generateReimbursementCSV } from "@/lib/export/reimbursement-csv-generator";
import { restoreFromBackupJson } from "@/lib/storage/backup-restore";

describe("Security Controls", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetRateLimitsForTest();
  });

  it("fails closed for admin auth in production when env vars are missing (SEC-01)", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.ADMIN_USERNAME;
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_SESSION_SECRET;

    expect(isAdminConfigured()).toBe(false);
    expect(validateAdminCredentials("admin", "admin123")).toBe(false);
  });

  it("accepts configured production admin credentials (SEC-01)", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.ADMIN_USERNAME = "superadmin";
    process.env.ADMIN_PASSWORD = "StrongPassword#2026";
    process.env.ADMIN_SESSION_SECRET = "a-very-long-random-production-secret-key";

    expect(isAdminConfigured()).toBe(true);
    expect(validateAdminCredentials("superadmin", "StrongPassword#2026")).toBe(true);
    expect(validateAdminCredentials("admin", "admin123")).toBe(false);
  });

  it("enforces rate limits per key (SEC-04/SEC-05)", () => {
    resetRateLimitsForTest();
    expect(checkRateLimit("test_ip", 2, 60000).allowed).toBe(true);
    expect(checkRateLimit("test_ip", 2, 60000).allowed).toBe(true);
    const blocked = checkRateLimit("test_ip", 2, 60000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("strictly allowlists Gemini OCR models against path injection (SEC-04 & BUG-01)", () => {
    const malicious = resolveAllowedGeminiModels("../../v1/evil?foo=bar");
    expect(malicious).toEqual([...ALLOWED_GEMINI_MODELS]);
    expect(malicious[0]).toBe("gemini-2.5-flash");

    const valid = resolveAllowedGeminiModels("gemini-2.0-flash");
    expect(valid[0]).toBe("gemini-2.0-flash");
  });

  it("neutralizes CSV/Excel formula injection payloads (SEC-07)", () => {
    expect(sanitizeSpreadsheetCell("=SUM(A1:A5)")).toBe("'=SUM(A1:A5)");
    expect(sanitizeSpreadsheetCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeSpreadsheetCell("-100")).toBe("'-100");
    expect(sanitizeSpreadsheetCell("@import")).toBe("'@import");
    expect(sanitizeSpreadsheetCell("Nasi Goreng")).toBe("Nasi Goreng");
    expect(sanitizeSpreadsheetCell(50000)).toBe(50000);

    const bill = createDefaultBill();
    bill.title = "=HYPERLINK(\"http://evil.example\")";
    const result = calculateBill(bill.participants, bill.items, bill.charges);
    const csv = generateReimbursementCSV(bill, result);
    expect(csv).toContain("'=HYPERLINK");
  });

  it("rejects malformed backup JSON inputs safely", async () => {
    await expect(restoreFromBackupJson("not-json")).rejects.toThrow("JSON");
    await expect(restoreFromBackupJson("{}")).rejects.toThrow("backup");
  });
});

describe("Portion Split Mode & Admin paidCount Bug Fix", () => {
  it("splits an item proportionally by portion with zero drift", () => {
    // Item 100.000 split 3x vs 1x => 75.000 & 25.000
    const res = calculateItemAllocations(100000, [
      { id: "a1", participantId: "p1", shareType: "portion", shareValue: 3 },
      { id: "a2", participantId: "p2", shareType: "portion", shareValue: 1 },
    ]);
    expect(res).toEqual([
      { participantId: "p1", amount: 75000 },
      { participantId: "p2", amount: 25000 },
    ]);

    // Odd total 100 split 1x, 1x, 1x => 34, 33, 33 (exact sum 100)
    const odd = calculateItemAllocations(100, [
      { id: "a1", participantId: "p1", shareType: "portion", shareValue: 1 },
      { id: "a2", participantId: "p2", shareType: "portion", shareValue: 1 },
      { id: "a3", participantId: "p3", shareType: "portion", shareValue: 1 },
    ]);
    expect(odd.reduce((s, r) => s + r.amount, 0)).toBe(100);
  });

  it("accurately counts paid participants from result.participants in Admin store (BUG-03)", () => {
    const bill = createDefaultBill();
    bill.id = `tx_paid_bug_${Date.now()}`;
    bill.source = "quick";
    bill.items = [
      {
        id: "it1",
        name: "Paket Patungan",
        quantity: 1,
        unitPrice: 100000,
        totalPrice: 100000,
        assignments: bill.participants.map((p) => ({
          id: `a_${p.id}`,
          participantId: p.id,
          shareType: "equal",
          shareValue: 1,
        })),
      },
    ];
    const result = calculateBill(bill.participants, bill.items, bill.charges);
    result.participants[0].paymentStatus = "paid";

    const rec = upsertTransactionFromBill(bill, result);
    expect(rec.paidCount).toBe(1);
    expect(rec.status).toBe("partial");
    expect(rec.source).toBe("quick");

    deleteTransaction(bill.id);
  });
});
