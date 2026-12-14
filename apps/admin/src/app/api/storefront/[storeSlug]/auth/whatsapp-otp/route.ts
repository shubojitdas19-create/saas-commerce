import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { stores } from "@repo/db";
import { eq } from "drizzle-orm";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

const OTP_SECRET = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "presentique-otp-secret-key";
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  return null;
}

function signPayload(payload: object): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", OTP_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
}

function verifyToken<T>(token: string): T | null {
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const expectedSig = crypto.createHmac("sha256", OTP_SECRET).update(parts[0]).digest("base64url");
  const a = Buffer.from(parts[1]);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export async function OPTIONS() {
  return NextResponse.json({}, { status: 200, headers: CORS_HEADERS });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true, name: true, slug: true },
    });

    if (!store) {
      return NextResponse.json({ success: false, error: "Store not found" }, { status: 404, headers: CORS_HEADERS });
    }

    const body = await req.json();
    const { action, phone: rawPhone, otp, challengeToken, name } = body;
    const phone = normalizePhone(String(rawPhone || ""));

    if (!phone) {
      return NextResponse.json(
        { success: false, error: "Enter a valid 10-digit Indian mobile number" },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    if (action === "send") {
      const now = Date.now();
      const rl = rateLimitMap.get(phone);
      if (rl && rl.resetAt > now && rl.count >= 5) {
        return NextResponse.json(
          { success: false, error: "Too many OTP requests. Please try again in 10 minutes." },
          { status: 429, headers: CORS_HEADERS }
        );
      }
      rateLimitMap.set(phone, {
        count: rl && rl.resetAt > now ? rl.count + 1 : 1,
        resetAt: rl && rl.resetAt > now ? rl.resetAt : now + 10 * 60 * 1000,
      });

      const code = String(crypto.randomInt(100000, 999999));
      const otpHash = crypto.createHmac("sha256", OTP_SECRET).update(`${phone}:${code}`).digest("hex");
      const challenge = signPayload({
        phone,
        otpHash,
        storeSlug,
        exp: now + 5 * 60 * 1000,
      });

      // Send via Meta WhatsApp Cloud API if configured
      const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
      const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
      let sentLive = false;

      if (waToken && waPhoneId) {
        try {
          const waRes = await fetch(`https://graph.facebook.com/v19.0/${waPhoneId}/messages`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${waToken}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              to: `91${phone}`,
              type: "text",
              text: { body: `Your ${store.name} verification OTP is ${code}. Valid for 5 minutes.` },
            }),
          });
          sentLive = waRes.ok;
        } catch (err) {
          console.warn("WhatsApp OTP send error:", err);
        }
      }

      return NextResponse.json(
        {
          success: true,
          challengeToken: challenge,
          sentLive,
          // Exposed only when live WhatsApp API is not configured so dev/QA can verify
          ...(sentLive ? {} : { devOtp: code }),
        },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    if (action === "verify") {
      if (!otp || !challengeToken) {
        return NextResponse.json(
          { success: false, error: "OTP and challenge token are required" },
          { status: 400, headers: CORS_HEADERS }
        );
      }

      const decoded = verifyToken<{ phone: string; otpHash: string; storeSlug: string; exp: number }>(
        String(challengeToken)
      );
      if (!decoded || decoded.storeSlug !== storeSlug || decoded.phone !== phone) {
        return NextResponse.json(
          { success: false, error: "Invalid OTP session" },
          { status: 401, headers: CORS_HEADERS }
        );
      }
      if (Date.now() > decoded.exp) {
        return NextResponse.json(
          { success: false, error: "OTP has expired. Request a new one." },
          { status: 401, headers: CORS_HEADERS }
        );
      }

      const submittedHash = crypto
        .createHmac("sha256", OTP_SECRET)
        .update(`${phone}:${String(otp).trim()}`)
        .digest("hex");

      const a = Buffer.from(submittedHash);
      const b = Buffer.from(decoded.otpHash);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return NextResponse.json(
          { success: false, error: "Incorrect OTP. Please try again." },
          { status: 401, headers: CORS_HEADERS }
        );
      }

      const sessionToken = signPayload({
        id: `wa_${phone}`,
        phone,
        provider: "whatsapp",
        storeSlug,
        exp: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days persistent login
      });

      return NextResponse.json(
        {
          success: true,
          user: {
            id: `wa_${phone}`,
            name: String(name || "").trim() || `Customer (${phone.slice(-4)})`,
            phone,
            provider: "whatsapp",
            token: sessionToken,
          },
        },
        { status: 200, headers: CORS_HEADERS }
      );
    }

    return NextResponse.json({ success: false, error: "Unsupported action" }, { status: 400, headers: CORS_HEADERS });
  } catch (error) {
    console.error("WhatsApp OTP Auth Error:", error);
    return NextResponse.json({ success: false, error: "Authentication error" }, { status: 500, headers: CORS_HEADERS });
  }
}
