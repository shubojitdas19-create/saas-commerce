import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import * as bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { users } from "@repo/db";
import { and, eq } from "drizzle-orm";
import {
  SUPER_ADMIN_COOKIE_NAME,
  signSuperAdminToken,
  verifySuperAdminToken,
  type SuperAdminTokenPayload,
} from "./super-admin-token";

export const SUPER_ADMIN_OTP_COOKIE_NAME = "vanij_super_admin_otp";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours
const OTP_TTL_SECONDS = 60 * 5; // 5 minutes

// ---------------------------------------------------------
// 1. EMAIL ALLOWLIST
// ---------------------------------------------------------
export function isAllowedSuperAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const allowedListRaw = process.env.SUPER_ADMIN_ALLOWED_EMAILS || "";
  const singleEnvEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();

  const allowedSet = new Set(
    allowedListRaw
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );

  if (singleEnvEmail) {
    allowedSet.add(singleEnvEmail);
  }

  // If an allowlist is configured, strictly enforce it
  if (allowedSet.size > 0) {
    return allowedSet.has(normalized);
  }

  return true;
}

// ---------------------------------------------------------
// 2. RATE LIMITING (Brute-Force Protection)
// ---------------------------------------------------------
interface RateLimitEntry {
  attempts: number;
  windowStart: number;
  lockedUntil?: number;
}

const loginRateLimitStore = new Map<string, RateLimitEntry>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes

export function checkLoginRateLimit(key: string): {
  allowed: boolean;
  retryAfterSeconds?: number;
} {
  const now = Date.now();
  const entry = loginRateLimitStore.get(key);

  if (!entry) return { allowed: true };

  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }

  if (now - entry.windowStart > WINDOW_MS) {
    loginRateLimitStore.delete(key);
    return { allowed: true };
  }

  return { allowed: true };
}

export function recordFailedLogin(key: string): void {
  const now = Date.now();
  const entry = loginRateLimitStore.get(key);

  if (!entry || now - entry.windowStart > WINDOW_MS) {
    loginRateLimitStore.set(key, { attempts: 1, windowStart: now });
    return;
  }

  const nextAttempts = entry.attempts + 1;
  if (nextAttempts >= MAX_ATTEMPTS) {
    loginRateLimitStore.set(key, {
      attempts: nextAttempts,
      windowStart: entry.windowStart,
      lockedUntil: now + LOCKOUT_MS,
    });
  } else {
    loginRateLimitStore.set(key, {
      attempts: nextAttempts,
      windowStart: entry.windowStart,
    });
  }
}

export function clearLoginRateLimit(key: string): void {
  loginRateLimitStore.delete(key);
}

// ---------------------------------------------------------
// 3. CREDENTIAL VERIFICATION
// ---------------------------------------------------------
export interface AuthenticatedSuperAdmin {
  id: string;
  email: string;
  name: string;
}

export async function verifySuperAdminCredentials(
  emailInput: string,
  passwordInput: string
): Promise<AuthenticatedSuperAdmin | null> {
  const email = emailInput.trim().toLowerCase();
  if (!email || !passwordInput) return null;

  if (!isAllowedSuperAdminEmail(email)) {
    return null;
  }

  // 1. Check DB users with role === "super_admin"
  try {
    const dbUser = await db.query.users.findFirst({
      where: and(eq(users.email, email), eq(users.role, "super_admin")),
    });

    if (dbUser && dbUser.passwordHash) {
      const valid = await bcrypt.compare(passwordInput, dbUser.passwordHash);
      if (valid) {
        return {
          id: dbUser.id,
          email: dbUser.email,
          name: dbUser.name,
        };
      }
    }
  } catch (err) {
    console.error("Super admin DB lookup error:", err);
  }

  // 2. Fallback: Check env-configured super admin (email + bcrypt hash)
  const envEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const rawEnvHash = process.env.SUPER_ADMIN_PASSWORD_HASH?.trim();
  const b64EnvHash = process.env.SUPER_ADMIN_PASSWORD_HASH_B64?.trim();
  const envHash =
    rawEnvHash && rawEnvHash.startsWith("$2")
      ? rawEnvHash
      : b64EnvHash
        ? Buffer.from(b64EnvHash, "base64").toString("utf8").trim()
        : undefined;

  if (envEmail && envHash && email === envEmail) {
    const valid = await bcrypt.compare(passwordInput, envHash);
    if (valid) {
      return {
        id: "env-super-admin",
        email: envEmail,
        name: process.env.SUPER_ADMIN_NAME?.trim() || "Master Control",
      };
    }
  }

  return null;
}

// ---------------------------------------------------------
// 4. SESSION COOKIES & GUARDS
// ---------------------------------------------------------
async function shouldUseSecureCookie(): Promise<boolean> {
  const hdrs = await headers();
  const proto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (proto === "https") return true;
  if (proto === "http") return false;

  const host = (hdrs.get("host") || "").toLowerCase();
  if (
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("[::1]")
  ) {
    return false;
  }

  return process.env.NODE_ENV === "production";
}

export async function createSuperAdminSessionCookie(
  user: AuthenticatedSuperAdmin
): Promise<void> {
  const token = await signSuperAdminToken(user, SESSION_TTL_SECONDS);
  const cookieStore = await cookies();
  const secure = await shouldUseSecureCookie();
  cookieStore.set(SUPER_ADMIN_COOKIE_NAME, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSuperAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SUPER_ADMIN_COOKIE_NAME);
  cookieStore.delete(SUPER_ADMIN_OTP_COOKIE_NAME);
}

export async function getSuperAdminSession(): Promise<SuperAdminTokenPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SUPER_ADMIN_COOKIE_NAME)?.value;
  const payload = await verifySuperAdminToken(token);

  if (!payload) return null;
  if (!isAllowedSuperAdminEmail(payload.email)) return null;

  // Verify DB user still exists with super_admin role (unless env-based)
  if (payload.sub !== "env-super-admin") {
    try {
      const dbUser = await db.query.users.findFirst({
        where: and(eq(users.id, payload.sub), eq(users.role, "super_admin")),
        columns: { id: true, email: true, name: true },
      });
      if (!dbUser) return null;
    } catch {
      return null;
    }
  }

  return payload;
}

export async function requireSuperAdmin(): Promise<SuperAdminTokenPayload> {
  const session = await getSuperAdminSession();
  if (!session) {
    redirect("/admin-login");
  }
  return session;
}

export async function requireSuperAdminAction(): Promise<SuperAdminTokenPayload> {
  const session = await getSuperAdminSession();
  if (!session) {
    throw new Error("Unauthorized: Super Admin authentication required.");
  }
  return session;
}

export async function requireSuperAdminApi(): Promise<
  | { session: SuperAdminTokenPayload; response?: never }
  | { session?: never; response: NextResponse }
> {
  const session = await getSuperAdminSession();
  if (!session) {
    return {
      response: NextResponse.json(
        { success: false, error: "Unauthorized: Super Admin authentication required." },
        { status: 401 }
      ),
    };
  }
  return { session };
}

// ---------------------------------------------------------
// 5. OPTIONAL 2FA EMAIL OTP (via Resend)
// ---------------------------------------------------------
function getOtpHmacSecret(): string {
  const secret = process.env.SUPER_ADMIN_SESSION_SECRET || process.env.ENCRYPTION_KEY;
  if (!secret) throw new Error("Missing signing secret for OTP.");
  return `${secret}:vanij-super-admin-otp-v1`;
}

function hashOtp(otp: string, email: string, exp: number): string {
  return crypto
    .createHmac("sha256", getOtpHmacSecret())
    .update(`${otp}:${email.toLowerCase()}:${exp}`)
    .digest("hex");
}

export function isTwoFactorEnabled(): boolean {
  return process.env.SUPER_ADMIN_2FA_ENABLED === "true";
}

export async function createAndSendOtpChallenge(
  user: AuthenticatedSuperAdmin
): Promise<{ success: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { success: false, error: "Email 2FA is enabled but RESEND_API_KEY is missing." };
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  const exp = Math.floor(Date.now() / 1000) + OTP_TTL_SECONDS;
  const otpHash = hashOtp(otp, user.email, exp);

  const challengePayload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      name: user.name,
      exp,
      hash: otpHash,
    })
  ).toString("base64url");

  const sig = crypto
    .createHmac("sha256", getOtpHmacSecret())
    .update(challengePayload)
    .digest("base64url");

  const from =
    process.env.RESEND_FROM_SECURITY || "Vanij Security <security@ninthwave.in>";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [user.email],
        subject: `Vanij Console Security Code: ${otp}`,
        html: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; border-radius: 12px;">
            <h2 style="margin: 0 0 8px; color: #18181b;">Vanij Super Admin Verification</h2>
            <p style="color: #52525b; font-size: 14px; line-height: 1.5;">
              Use the 6-digit security code below to complete your sign-in to <strong>vanij.ninthwave.in</strong>. This code expires in 5 minutes.
            </p>
            <div style="margin: 20px 0; padding: 16px; background: #f4f4f5; border-radius: 8px; text-align: center; font-size: 28px; font-weight: 700; letter-spacing: 6px; color: #18181b;">
              ${otp}
            </div>
            <p style="color: #71717a; font-size: 12px;">
              If you did not attempt to sign in, someone may know your password—change it immediately.
            </p>
          </div>
        `,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Resend 2FA OTP failed:", errText);
      return { success: false, error: "Failed to send verification code email." };
    }

    const cookieStore = await cookies();
    const secure = await shouldUseSecureCookie();
    cookieStore.set(SUPER_ADMIN_OTP_COOKIE_NAME, `${challengePayload}.${sig}`, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: OTP_TTL_SECONDS,
    });

    return { success: true };
  } catch (err) {
    console.error("2FA OTP send error:", err);
    return { success: false, error: "Failed to send verification code." };
  }
}

export async function verifyOtpChallenge(
  otpInput: string
): Promise<AuthenticatedSuperAdmin | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SUPER_ADMIN_OTP_COOKIE_NAME)?.value;
  if (!raw) return null;

  const parts = raw.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [challengePayload, sig] = parts;

  const expectedSig = crypto
    .createHmac("sha256", getOtpHmacSecret())
    .update(challengePayload)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(challengePayload, "base64url").toString("utf8")
    ) as {
      sub: string;
      email: string;
      name: string;
      exp: number;
      hash: string;
    };

    const now = Math.floor(Date.now() / 1000);
    if (parsed.exp <= now) return null;

    const candidateHash = hashOtp(otpInput.trim(), parsed.email, parsed.exp);
    const hashBuf = Buffer.from(parsed.hash, "hex");
    const candBuf = Buffer.from(candidateHash, "hex");
    if (hashBuf.length !== candBuf.length || !crypto.timingSafeEqual(hashBuf, candBuf)) {
      return null;
    }

    cookieStore.delete(SUPER_ADMIN_OTP_COOKIE_NAME);
    return { id: parsed.sub, email: parsed.email, name: parsed.name };
  } catch {
    return null;
  }
}
