"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  clearSuperAdminSessionCookie,
  createAndSendOtpChallenge,
  createSuperAdminSessionCookie,
  isTwoFactorEnabled,
  recordFailedLogin,
  verifyOtpChallenge,
  verifySuperAdminCredentials,
} from "@/lib/super-admin-auth";

async function getClientRateLimitKey(suffix: string): Promise<string> {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for");
  const ip =
    (forwarded ? forwarded.split(",")[0]?.trim() : null) ||
    hdrs.get("x-real-ip")?.trim() ||
    "unknown";
  return `${ip}:${suffix.toLowerCase()}`;
}

export async function loginSuperAdminAction(
  email: string,
  password: string
): Promise<{
  success: boolean;
  requiresOtp?: boolean;
  error?: string;
}> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password) {
    return { success: false, error: "Email and password are required." };
  }

  const rateKey = await getClientRateLimitKey(normalizedEmail);
  const rateCheck = checkLoginRateLimit(rateKey);
  if (!rateCheck.allowed) {
    const mins = Math.ceil((rateCheck.retryAfterSeconds || 60) / 60);
    return {
      success: false,
      error: `Too many failed attempts. Please try again in ${mins} minute(s).`,
    };
  }

  const admin = await verifySuperAdminCredentials(normalizedEmail, password);
  if (!admin) {
    recordFailedLogin(rateKey);
    return { success: false, error: "Invalid email or password." };
  }

  clearLoginRateLimit(rateKey);

  if (isTwoFactorEnabled()) {
    const otpResult = await createAndSendOtpChallenge(admin);
    if (!otpResult.success) {
      return {
        success: false,
        error: otpResult.error || "Unable to send 2FA security code.",
      };
    }
    return { success: true, requiresOtp: true };
  }

  await createSuperAdminSessionCookie(admin);
  return { success: true, requiresOtp: false };
}

export async function verifySuperAdminOtpAction(otp: string): Promise<{
  success: boolean;
  error?: string;
}> {
  const rateKey = await getClientRateLimitKey("otp-verify");
  const rateCheck = checkLoginRateLimit(rateKey);
  if (!rateCheck.allowed) {
    const mins = Math.ceil((rateCheck.retryAfterSeconds || 60) / 60);
    return {
      success: false,
      error: `Too many verification attempts. Please try again in ${mins} minute(s).`,
    };
  }

  const admin = await verifyOtpChallenge(otp);
  if (!admin) {
    recordFailedLogin(rateKey);
    return { success: false, error: "Invalid or expired verification code." };
  }

  clearLoginRateLimit(rateKey);
  await createSuperAdminSessionCookie(admin);
  return { success: true };
}

export async function logoutSuperAdminAction(): Promise<void> {
  await clearSuperAdminSessionCookie();
  redirect("/admin-login");
}
