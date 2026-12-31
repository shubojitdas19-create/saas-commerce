import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { stores, sellerApplications, sellers } from "@repo/db";
import { and, desc, eq } from "drizzle-orm";
import { encrypt } from "@/lib/encryption";

export async function OPTIONS() {
  return NextResponse.json(
    {},
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    }
  );
}

// GET /api/storefront/[storeSlug]/sellers/apply?email=...
// Allows a logged-in applicant to check their seller application status & assigned Seller ID
export async function GET(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;
    const { searchParams } = new URL(req.url);
    const email = searchParams.get("email")?.trim().toLowerCase();

    if (!email) {
      return NextResponse.json(
        { success: false, error: "Email is required." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });
    if (!store) {
      return NextResponse.json(
        { success: false, error: "Store not found." },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const app = await db.query.sellerApplications.findFirst({
      where: and(
        eq(sellerApplications.storeId, store.id),
        eq(sellerApplications.email, email)
      ),
      orderBy: [desc(sellerApplications.createdAt)],
    });

    if (!app) {
      return NextResponse.json(
        { success: true, data: null },
        { headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    let sellerCode: string | null = null;
    if (app.status === "approved") {
      const seller = await db.query.sellers.findFirst({
        where: and(eq(sellers.storeId, store.id), eq(sellers.email, email)),
        columns: { id: true, bankDetails: true },
      });
      const bank = (seller?.bankDetails && typeof seller.bankDetails === "object"
        ? seller.bankDetails
        : {}) as Record<string, unknown>;
      if (typeof bank.sellerCode === "string") {
        sellerCode = bank.sellerCode;
      }
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          id: app.id,
          businessName: app.businessName,
          ownerName: app.ownerName,
          status: app.status,
          sellerCode,
          createdAt: app.createdAt,
        },
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    console.error("Seller Application Status Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to check application status." },
      { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }
}

// POST /api/storefront/[storeSlug]/sellers/apply
// Ingests partner nursery / grower applications from the storefront '/sell' page
export async function POST(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;
    const body = await req.json();

    const {
      businessName,
      nurseryName,
      ownerName,
      phone,
      whatsapp,
      email,
      businessType,
      nurseryType,
      address,
      city,
      pincode,
      pin,
      specialties,
      photos,
      notes,
      aadhaarNumber,
      aadhaarDocUrl,
      termsAccepted,
      marketingConsent,
    } = body;

    const resolvedBusinessName = businessName || nurseryName;
    const resolvedOwnerName = ownerName || body.name || body.contactPerson;
    const resolvedPhone = phone || whatsapp;
    const resolvedType = businessType || nurseryType;
    const resolvedPincode = pincode || pin;

    if (!resolvedBusinessName || !resolvedOwnerName || !resolvedPhone || !email) {
      return NextResponse.json(
        {
          success: false,
          error: "Nursery name, contact person, phone number, and email are required.",
        },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });

    if (!store) {
      return NextResponse.json(
        { success: false, error: "Store not found." },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const appId = crypto.randomUUID();

    let storedPhotos: unknown = photos || null;
    const cleanAadhaar = typeof aadhaarNumber === "string" ? aadhaarNumber.replace(/\D/g, "") : "";
    if (cleanAadhaar && cleanAadhaar.length !== 12) {
      return NextResponse.json(
        { success: false, error: "Aadhaar number must be exactly 12 digits." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    if (cleanAadhaar || aadhaarDocUrl || termsAccepted) {
      storedPhotos = {
        gallery: Array.isArray(photos) ? photos : [],
        kyc: {
          aadhaarLast4: cleanAadhaar ? cleanAadhaar.slice(-4) : null,
          encryptedAadhaarNumber: cleanAadhaar ? encrypt(cleanAadhaar) : null,
          encryptedAadhaarDocUrl: typeof aadhaarDocUrl === "string" && aadhaarDocUrl.trim() ? encrypt(aadhaarDocUrl.trim()) : null,
          termsAcceptedAt: termsAccepted ? new Date().toISOString() : null,
          marketingConsent: Boolean(marketingConsent),
        },
      };
    }

    await db.insert(sellerApplications).values({
      id: appId,
      storeId: store.id,
      businessName: String(resolvedBusinessName).trim(),
      ownerName: String(resolvedOwnerName).trim(),
      phone: String(resolvedPhone).trim(),
      email: String(email).trim().toLowerCase(),
      businessType: resolvedType ? String(resolvedType).trim() : null,
      address: address ? String(address).trim() : null,
      city: city ? String(city).trim() : null,
      pincode: resolvedPincode ? String(resolvedPincode).trim() : null,
      specialties: specialties || null,
      photos: storedPhotos,
      notes: notes ? String(notes).trim() : null,
      status: "pending",
    });

    return NextResponse.json(
      {
        success: true,
        message: "Application received successfully! Our curation team will review it shortly.",
        applicationId: appId,
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    console.error("Seller Application API Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to submit partner application." },
      { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }
}
