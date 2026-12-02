import { NextRequest, NextResponse } from "next/server";
import {
  validateAdminCredentials,
  generateAdminToken,
  isAdminConfigured,
  ADMIN_COOKIE_NAME,
} from "@/lib/admin/auth";
import { checkRateLimit, getClientIp } from "@/lib/server/rate-limit";

export async function POST(req: NextRequest) {
  try {
    if (!isAdminConfigured()) {
      return NextResponse.json(
        { error: "Portal admin belum dikonfigurasi di server." },
        { status: 503 }
      );
    }

    const clientIp = getClientIp(req);
    const rl = checkRateLimit(`admin_login:${clientIp}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan login. Coba lagi dalam ${rl.retryAfterSeconds} detik.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const { username, password } = body || {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password.trim() ||
      username.length > 128 ||
      password.length > 256
    ) {
      return NextResponse.json(
        { error: "Username dan password wajib diisi." },
        { status: 400 }
      );
    }

    const isValid = validateAdminCredentials(username, password);
    if (!isValid) {
      return NextResponse.json(
        { error: "Username atau password admin salah." },
        { status: 401 }
      );
    }

    const token = generateAdminToken(username.trim());
    const response = NextResponse.json({
      success: true,
      message: "Login admin berhasil.",
      username: username.trim(),
    });

    response.cookies.set({
      name: ADMIN_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan pada server saat memproses login." },
      { status: 500 }
    );
  }
}
