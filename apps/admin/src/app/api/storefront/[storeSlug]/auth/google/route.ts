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

const AUTH_SECRET = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "presentique-otp-secret-key";

function signSession(payload: object): string {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", AUTH_SECRET).update(data).digest("base64url");
  return `${data}.${sig}`;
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
      columns: { id: true, slug: true },
    });

    if (!store) {
      return NextResponse.json({ success: false, error: "Store not found" }, { status: 404, headers: CORS_HEADERS });
    }

    const { idToken } = await req.json();
    if (!idToken || typeof idToken !== "string") {
      return NextResponse.json({ success: false, error: "Google idToken is required" }, { status: 400, headers: CORS_HEADERS });
    }

    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    if (!verifyRes.ok) {
      return NextResponse.json({ success: false, error: "Invalid Google token" }, { status: 401, headers: CORS_HEADERS });
    }

    const info = await verifyRes.json();
    if (!info.email || info.email_verified !== "true") {
      return NextResponse.json({ success: false, error: "Unverified Google email" }, { status: 401, headers: CORS_HEADERS });
    }

    const sessionToken = signSession({
      id: `google_${info.sub}`,
      email: String(info.email).toLowerCase(),
      provider: "google",
      storeSlug,
      exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
    });

    return NextResponse.json(
      {
        success: true,
        user: {
          id: `google_${info.sub}`,
          name: String(info.name || info.email.split("@")[0]),
          email: String(info.email).toLowerCase(),
          provider: "google",
          token: sessionToken,
        },
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error("Google Auth Error:", error);
    return NextResponse.json({ success: false, error: "Google login failed" }, { status: 500, headers: CORS_HEADERS });
  }
}
