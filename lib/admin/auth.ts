import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";

const ADMIN_COOKIE_NAME = "smart_bill_admin_session";
const DEV_FALLBACK_SECRET = "smart-bill-dev-only-session-secret-not-for-prod";
const SESSION_DURATION_HOURS = 24 * 7; // 7 days

function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production";
}

function getSessionSecret(): string | null {
  const configured = process.env.ADMIN_SESSION_SECRET?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (isProductionEnv()) {
    return null; // Fail closed in production
  }
  return DEV_FALLBACK_SECRET;
}

export function getExpectedAdminCredentials(): { username: string; password: string } | null {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD?.trim();

  if (username && password) {
    return { username, password };
  }

  if (isProductionEnv()) {
    return null; // Fail closed in production: never allow default credentials
  }

  return {
    username: username || "admin",
    password: password || "admin123",
  };
}

export function isAdminConfigured(): boolean {
  return Boolean(getExpectedAdminCredentials() && getSessionSecret());
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function validateAdminCredentials(user: string, pass: string): boolean {
  if (typeof user !== "string" || typeof pass !== "string") return false;
  const expected = getExpectedAdminCredentials();
  if (!expected) return false;

  const userOk = timingSafeStringEqual(user.trim(), expected.username);
  const passOk = timingSafeStringEqual(pass.trim(), expected.password);
  return userOk && passOk;
}

export function generateAdminToken(username: string): string {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET is not configured in production.");
  }
  const expiresAt = Date.now() + SESSION_DURATION_HOURS * 3600 * 1000;
  const payload = `${username}:${expiresAt}`;
  const hmac = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `${Buffer.from(payload).toString("base64url")}.${hmac}`;
}

export function verifyAdminToken(
  token: string | undefined | null
): { isValid: boolean; username?: string } {
  if (!token || typeof token !== "string") return { isValid: false };

  const secret = getSessionSecret();
  if (!secret) return { isValid: false };

  const parts = token.split(".");
  if (parts.length !== 2) return { isValid: false };

  try {
    const payload = Buffer.from(parts[0], "base64url").toString("utf-8");
    const lastColon = payload.lastIndexOf(":");
    if (lastColon <= 0) return { isValid: false };

    const username = payload.slice(0, lastColon);
    const expiresAtStr = payload.slice(lastColon + 1);
    const expiresAt = parseInt(expiresAtStr, 10);

    if (isNaN(expiresAt) || Date.now() > expiresAt) {
      return { isValid: false };
    }

    const expectedHmac = crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");

    const providedBuf = Buffer.from(parts[1], "utf8");
    const expectedBuf = Buffer.from(expectedHmac, "utf8");
    if (
      providedBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(providedBuf, expectedBuf)
    ) {
      return { isValid: true, username };
    }
  } catch {
    return { isValid: false };
  }

  return { isValid: false };
}

export async function isAuthenticatedAdmin(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminToken(token).isValid;
}

export function verifyAdminRequest(req: NextRequest): boolean {
  const cookieToken = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  if (verifyAdminToken(cookieToken).isValid) return true;

  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.substring(7);
    return verifyAdminToken(token).isValid;
  }

  return false;
}

export { ADMIN_COOKIE_NAME };
