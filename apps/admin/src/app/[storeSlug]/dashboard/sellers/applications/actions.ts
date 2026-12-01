"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { db } from "@/lib/db";
import { stores, sellers, sellerApplications } from "@repo/db";
import { eq, and, desc } from "drizzle-orm";

export async function getSellerApplicationsAction(storeSlug: string) {
  try {
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });

    if (!store) {
      return { success: false, data: [], error: "Store not found." };
    }

    const applications = await db.query.sellerApplications.findMany({
      where: eq(sellerApplications.storeId, store.id),
      orderBy: desc(sellerApplications.createdAt),
    });

    return { success: true, data: applications };
  } catch (error) {
    console.error("Failed to fetch seller applications:", error);
    return { success: false, data: [], error: "Failed to load applications." };
  }
}

export async function updateApplicationStatusAction(
  storeSlug: string,
  applicationId: string,
  status: "pending" | "reviewed" | "approved" | "rejected"
) {
  try {
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });

    if (!store) return { success: false, error: "Store not found." };

    await db
      .update(sellerApplications)
      .set({ status })
      .where(
        and(
          eq(sellerApplications.id, applicationId),
          eq(sellerApplications.storeId, store.id)
        )
      );

    revalidatePath(`/${storeSlug}/dashboard/sellers/applications`);
    return { success: true };
  } catch (error) {
    console.error("Failed to update application status:", error);
    return { success: false, error: "Failed to update status." };
  }
}

export async function approveAndOnboardSellerAction(
  storeSlug: string,
  applicationId: string
) {
  try {
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });

    if (!store) return { success: false, error: "Store not found." };

    const app = await db.query.sellerApplications.findFirst({
      where: and(
        eq(sellerApplications.id, applicationId),
        eq(sellerApplications.storeId, store.id)
      ),
    });

    if (!app) return { success: false, error: "Application not found." };

    // 1. Create seller profile
    const sellerId = crypto.randomUUID();
    const cleanSlug = app.businessName
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const specialtiesList = Array.isArray(app.specialties)
      ? app.specialties.join(", ")
      : "";

    await db.insert(sellers).values({
      id: sellerId,
      storeId: store.id,
      name: app.businessName,
      slug: cleanSlug,
      specialty: specialtiesList || app.businessType || "Partner Grower",
      city: app.city || null,
      address: app.address || null,
      pincode: app.pincode || null,
      phone: app.phone,
      email: app.email,
      commissionRate: "10.00",
      status: "approved",
      isVerified: true,
    });

    // 2. Mark application as approved
    await db
      .update(sellerApplications)
      .set({ status: "approved" })
      .where(eq(sellerApplications.id, applicationId));

    revalidatePath(`/${storeSlug}/dashboard/sellers`);
    revalidatePath(`/${storeSlug}/dashboard/sellers/applications`);
    return { success: true, sellerId };
  } catch (error) {
    console.error("Failed to onboard seller:", error);
    return { success: false, error: "Failed to onboard applicant." };
  }
}
