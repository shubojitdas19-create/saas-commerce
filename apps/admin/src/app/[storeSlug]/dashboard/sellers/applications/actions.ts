"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import crypto from "crypto";
import * as bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { stores, sellers, sellerApplications, users } from "@repo/db";
import { eq, and, desc } from "drizzle-orm";
import { decrypt } from "@/lib/encryption";
import { sendStoreEmail } from "@/lib/store-comms";

export async function getSellerApplicationsAction(storeSlug: string) {
  try {
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });

    if (!store) {
      return { success: false, data: [], error: "Store not found." };
    }

    const [applications, existingSellers] = await Promise.all([
      db.query.sellerApplications.findMany({
        where: eq(sellerApplications.storeId, store.id),
        orderBy: desc(sellerApplications.createdAt),
      }),
      db.query.sellers.findMany({
        where: eq(sellers.storeId, store.id),
        columns: { email: true },
      }),
    ]);

    const onboardedEmails = new Set(
      existingSellers
        .map((s) => s.email?.trim().toLowerCase())
        .filter((e): e is string => Boolean(e))
    );

    return {
      success: true,
      data: applications.map((app) => {
        const photosObj =
          app.photos && typeof app.photos === "object" && !Array.isArray(app.photos)
            ? (app.photos as Record<string, any>)
            : null;
        return {
          ...app,
          hasSellerProfile: onboardedEmails.has(app.email.trim().toLowerCase()),
          rejectionReason: photosObj?.rejectionReason ? String(photosObj.rejectionReason) : null,
          rejectedAt: photosObj?.rejectedAt ? String(photosObj.rejectedAt) : null,
        };
      }),
    };
  } catch (error) {
    console.error("Failed to fetch seller applications:", error);
    return { success: false, data: [], error: "Failed to load applications." };
  }
}

export async function updateApplicationStatusAction(
  storeSlug: string,
  applicationId: string,
  status: "pending" | "reviewed" | "approved" | "rejected",
  reason?: string
) {
  try {
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });

    if (!store) return { success: false, error: "Store not found." };

    const existingApp = await db.query.sellerApplications.findFirst({
      where: and(
        eq(sellerApplications.id, applicationId),
        eq(sellerApplications.storeId, store.id)
      ),
    });

    if (!existingApp) return { success: false, error: "Application not found." };

    const existingPhotos =
      existingApp.photos && typeof existingApp.photos === "object" && !Array.isArray(existingApp.photos)
        ? (existingApp.photos as Record<string, any>)
        : {};

    const nextPhotos: Record<string, any> = { ...existingPhotos };
    if (status === "rejected") {
      nextPhotos.rejectionReason = reason?.trim() || "Application did not meet onboarding requirements.";
      nextPhotos.rejectedAt = new Date().toISOString();
    } else if (status === "pending" || status === "reviewed") {
      delete nextPhotos.rejectionReason;
      delete nextPhotos.rejectedAt;
    }

    await db
      .update(sellerApplications)
      .set({
        status,
        photos: Object.keys(nextPhotos).length > 0 ? nextPhotos : existingApp.photos,
      })
      .where(
        and(
          eq(sellerApplications.id, applicationId),
          eq(sellerApplications.storeId, store.id)
        )
      );

    if (status === "rejected" && existingApp.email) {
      try {
        const cleanReason = reason?.trim() || "Application did not meet onboarding requirements.";
        await sendStoreEmail({
          storeId: store.id,
          to: existingApp.email,
          subject: `Update on Your Seller Application — ${existingApp.businessName}`,
          html: `<div style="font-family: Arial, sans-serif; padding: 20px; max-width: 560px;"><h2>Application Update</h2><p>Thank you for applying to partner with us as <strong>${existingApp.businessName}</strong>.</p><p>Unfortunately, your application was not approved at this time.</p><p><strong>Reason:</strong> ${cleanReason}</p><p>You may reply to this email or contact our team if you have any questions.</p></div>`,
          textBody: `Your seller application for ${existingApp.businessName} was not approved. Reason: ${cleanReason}`,
        });
      } catch (e) {
        console.error("Failed to send rejection email:", e);
      }
    }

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

    const loginEmail = app.email.trim().toLowerCase();
    const existingStoreSellers = await db.query.sellers.findMany({
      where: eq(sellers.storeId, store.id),
      columns: { id: true, email: true },
    });
    if (existingStoreSellers.some((s) => s.email?.trim().toLowerCase() === loginEmail)) {
      return {
        success: false,
        error: "A seller profile for this email already exists in Sellers Directory.",
      };
    }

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

    const seq = String(existingStoreSellers.length + 1).padStart(3, "0");
    const yearShort = String(new Date().getFullYear() + 1).slice(-2);
    const prefix = storeSlug === "abhays-roof-garden" ? "ARGws" : storeSlug.slice(0, 3).toUpperCase();
    const sellerCode = `${prefix}/${yearShort}/${seq}`;

    const photosObj = (app.photos && typeof app.photos === "object" && !Array.isArray(app.photos)
      ? app.photos
      : null) as { kyc?: Record<string, unknown> } | null;

    // Create or link Seller Portal login account
    let userId: string | null = null;
    let tempPassword: string | null = null;
    const existingUser = await db.query.users.findFirst({
      where: eq(users.email, loginEmail),
    });
    if (existingUser) {
      userId = existingUser.id;
    } else {
      userId = crypto.randomUUID();
      tempPassword = `Vanij@${crypto.randomBytes(4).toString("hex")}`;
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(tempPassword, salt);
      await db.insert(users).values({
        id: userId,
        storeId: store.id,
        name: app.businessName,
        email: loginEmail,
        passwordHash: hashedPassword,
        role: "seller",
      });
    }

    await db.insert(sellers).values({
      id: sellerId,
      storeId: store.id,
      userId,
      name: app.businessName,
      slug: cleanSlug,
      specialty: specialtiesList || app.businessType || "Partner Grower",
      city: app.city || null,
      address: app.address || null,
      pincode: app.pincode || null,
      phone: app.phone,
      email: app.email,
      commissionRate: storeSlug === "abhays-roof-garden" ? "15.00" : "10.00",
      status: "approved",
      isVerified: true,
      bankDetails: {
        sellerCode,
        kyc: photosObj?.kyc || null,
        renewalDueAt: `${new Date().getFullYear() + 1}-12-31`,
      },
    });

    // 2. Mark application as approved
    await db
      .update(sellerApplications)
      .set({ status: "approved" })
      .where(eq(sellerApplications.id, applicationId));

    const portalUrl = `https://vanij.ninthwave.in/${storeSlug}/login?email=${encodeURIComponent(loginEmail)}`;

    if (app.email) {
      try {
        await sendStoreEmail({
          storeId: store.id,
          to: app.email,
          subject: `Seller Application Approved — Portal Login & Seller ID: ${sellerCode}`,
          html: `<div style="font-family: Arial, sans-serif; padding: 20px; max-width: 560px;"><h2>Welcome, ${app.businessName}!</h2><p>Your seller application has been approved.</p><p><strong>Official Seller ID:</strong> <code>${sellerCode}</code></p><p><strong>Seller Portal URL:</strong> <a href="${portalUrl}">${portalUrl}</a></p><p><strong>Login Email:</strong> ${loginEmail}</p>${tempPassword ? `<p><strong>Temporary Password:</strong> <code>${tempPassword}</code></p>` : `<p>Use your existing account password to sign in.</p>`}<p>Please sign in to upload products and manage orders.</p></div>`,
          textBody: `Your seller application is approved. Seller ID: ${sellerCode}. Login at ${portalUrl} with ${loginEmail}${tempPassword ? ` and temporary password ${tempPassword}` : ""}.`,
        });
      } catch (e) {
        console.error("Failed to send seller approval email:", e);
      }
    }

    revalidatePath(`/${storeSlug}/dashboard/sellers`);
    revalidatePath(`/${storeSlug}/dashboard/sellers/applications`);
    return {
      success: true,
      sellerId,
      sellerCode,
      loginEmail,
      tempPassword,
      portalUrl,
    };
  } catch (error) {
    console.error("Failed to onboard seller:", error);
    return { success: false, error: "Failed to onboard applicant." };
  }
}

export async function getDecryptedAadhaarAction(
  storeSlug: string,
  applicationId: string
) {
  try {
    const cookieStore = await cookies();
    const userId = cookieStore.get("tenant_session")?.value;
    if (!userId) return { success: false, error: "Unauthorized" };

    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });
    if (!store) return { success: false, error: "Store not found." };

    const adminUser = await db.query.users.findFirst({
      where: and(eq(users.id, userId), eq(users.storeId, store.id)),
      columns: { id: true },
    });
    if (!adminUser) return { success: false, error: "Forbidden" };

    const app = await db.query.sellerApplications.findFirst({
      where: and(
        eq(sellerApplications.id, applicationId),
        eq(sellerApplications.storeId, store.id)
      ),
    });
    if (!app) return { success: false, error: "Application not found." };

    const photosObj = (app.photos && typeof app.photos === "object" && !Array.isArray(app.photos)
      ? app.photos
      : null) as { kyc?: Record<string, any> } | null;
    const kyc = photosObj?.kyc;
    if (!kyc) return { success: false, error: "No KYC/Aadhaar record attached." };

    const aadhaarNumber = kyc.encryptedAadhaarNumber ? decrypt(String(kyc.encryptedAadhaarNumber)) : null;
    const aadhaarDocUrl = kyc.encryptedAadhaarDocUrl ? decrypt(String(kyc.encryptedAadhaarDocUrl)) : null;

    return {
      success: true,
      data: {
        aadhaarNumber,
        aadhaarLast4: kyc.aadhaarLast4 || null,
        aadhaarDocUrl,
        termsAcceptedAt: kyc.termsAcceptedAt || null,
      },
    };
  } catch (error) {
    console.error("Failed to decrypt KYC:", error);
    return { success: false, error: "Failed to decrypt KYC record." };
  }
}
