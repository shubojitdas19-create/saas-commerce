import { NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/db";
import { stores, sellerApplications } from "@repo/db";
import { eq } from "drizzle-orm";

export async function OPTIONS() {
  return NextResponse.json(
    {},
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    }
  );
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
      photos: photos || null,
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
