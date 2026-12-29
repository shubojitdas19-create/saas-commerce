"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import * as bcrypt from "bcryptjs";
import { db } from "@/lib/db"; 
import { stores, users, subscriptions, storeSettings } from "@repo/db"; 
import { eq, desc, and } from "drizzle-orm";
import { 
  sendStoreLaunchHandoverEmail, 
  generateStoreLaunchHandoverHtml, 
  type StoreLaunchHandoverEmailOptions 
} from "@/lib/email";
import {
  sendStoreHandoverWhatsApp,
  type StoreHandoverWhatsAppOptions,
} from "@/lib/platform-whatsapp";
import { requireSuperAdminAction } from "@/lib/super-admin-auth";

export type DeployTenantInput = {
  name: string;
  slug: string;
  adminName: string;
  adminEmail: string;
  adminPassword: string; 
  currency: string;
  plan: string;
  isQuoteBased: boolean; // Toggle for Quote/Inquiry mode
  storeModel?: "single_vendor" | "marketplace"; // Architecture: Standard vs Multi-Vendor Marketplace
};

// 1. FETCH ALL TENANTS
export async function getTenantsAction() {
  await requireSuperAdminAction();
  try {
    const records = await db
      .select({
        id: stores.id,
        name: stores.name,
        slug: stores.slug,
        currency: stores.currency,
        apiKey: stores.apiKey,
        isQuoteBased: stores.isQuoteBased,
        storeModel: stores.storeModel, // Fetch architecture model
        status: subscriptions.status,
        plan: subscriptions.plan,
        customDomain: storeSettings.customDomain,
        ownerName: users.name,
        ownerEmail: users.email,
        createdAt: stores.createdAt,
      })
      .from(stores)
      .leftJoin(users, and(eq(users.storeId, stores.id), eq(users.role, "tenant_admin")))
      .leftJoin(subscriptions, eq(subscriptions.storeId, stores.id))
      .leftJoin(storeSettings, eq(storeSettings.storeId, stores.id))
      .orderBy(desc(stores.createdAt));

    return { success: true, data: records };
  } catch (error) {
    console.error("Failed to fetch tenants:", error);
    return { success: false, data: [], error: "Failed to load database." };
  }
}

// 2. CREATE NEW TENANT
export async function deployTenantAction(data: DeployTenantInput) {
  await requireSuperAdminAction();
  try {
    const storeId = crypto.randomUUID();
    const userId = crypto.randomUUID();
    const subscriptionId = crypto.randomUUID();
    const settingsId = crypto.randomUUID();
    
    const apiKey = `sk_live_${crypto.randomBytes(16).toString("hex")}`;

    // Securely hash the password before saving
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(data.adminPassword, salt);

    await db.insert(stores).values({
      id: storeId,
      name: data.name,
      slug: data.slug,
      currency: data.currency,
      apiKey: apiKey,
      isQuoteBased: data.isQuoteBased,
      storeModel: data.storeModel || "single_vendor",
    });

    await db.insert(users).values({
      id: userId,
      storeId: storeId,
      name: data.adminName,
      email: data.adminEmail,
      passwordHash: hashedPassword,
      role: "tenant_admin",
    });

    await db.insert(subscriptions).values({
      id: subscriptionId,
      storeId: storeId,
      plan: data.plan,
      billingCycle: "Monthly",
      status: "Active",
    });

    await db.insert(storeSettings).values({
      id: settingsId,
      storeId: storeId,
      themeColor: "#000000",
      taxRate: "0.00",
      flatShippingRate: "0.00",
    });

    revalidatePath("/");
    return { success: true, storeId };
  } catch (error) {
    console.error("Tenant deployment failed:", error);
    return { success: false, error: "Database transaction failed." };
  }
}

// 3. UPDATE EXISTING TENANT
export async function updateTenantAction(payload: {
  storeId: string;
  name: string;
  slug: string;
  adminEmail: string;
  adminName: string;
  adminPassword?: string;
  currency: string;
  plan: string;
  status: string;
  isQuoteBased: boolean;
  storeModel?: "single_vendor" | "marketplace";
}) {
  await requireSuperAdminAction();
  try {
    // Update Store details
    await db.update(stores).set({
      name: payload.name,
      slug: payload.slug,
      currency: payload.currency,
      isQuoteBased: payload.isQuoteBased,
      ...(payload.storeModel ? { storeModel: payload.storeModel } : {}),
    }).where(eq(stores.id, payload.storeId));

    // Update Subscription details
    await db.update(subscriptions).set({
      plan: payload.plan,
      status: payload.status,
    }).where(eq(subscriptions.storeId, payload.storeId));

    // Update Primary Admin details (scoped strictly to this store's tenant_admin)
    const normalizedEmail = payload.adminEmail.trim();
    const trimmedName = payload.adminName.trim();
    const trimmedPassword = payload.adminPassword?.trim() || "";

    const existingAdmin = await db.query.users.findFirst({
      where: and(
        eq(users.storeId, payload.storeId),
        eq(users.role, "tenant_admin")
      ),
    });

    if (existingAdmin) {
      const userUpdateData: {
        name: string;
        email: string;
        passwordHash?: string;
      } = {
        name: trimmedName,
        email: normalizedEmail,
      };

      // Only hash and update the password if a new one was provided
      if (trimmedPassword !== "") {
        const salt = await bcrypt.genSalt(10);
        userUpdateData.passwordHash = await bcrypt.hash(trimmedPassword, salt);
      }

      await db
        .update(users)
        .set(userUpdateData)
        .where(eq(users.id, existingAdmin.id));
    } else if (trimmedPassword !== "") {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(trimmedPassword, salt);

      await db.insert(users).values({
        id: crypto.randomUUID(),
        storeId: payload.storeId,
        name: trimmedName,
        email: normalizedEmail,
        passwordHash,
        role: "tenant_admin",
      });
    } else {
      return {
        success: false,
        error: "No primary admin account exists for this store yet. Enter a password to create one.",
      };
    }

    revalidatePath("/");
    return { success: true };
  } catch (error: any) {
    console.error("Failed to update tenant:", error);
    const code = error?.code || error?.cause?.code;
    if (code === "ER_DUP_ENTRY") {
      return {
        success: false,
        error: "That admin email or store slug is already in use by another account.",
      };
    }
    return { success: false, error: "Database update failed." };
  }
}

// 4. DISPATCH LAUNCH HANDOVER EMAIL (SUPER ADMIN)
export async function sendLaunchHandoverEmailAction(payload: StoreLaunchHandoverEmailOptions) {
  await requireSuperAdminAction();
  try {
    // 1. Synchronize credentials with the database:
    // Ensure the temporary password and login email in the email are saved to the store's tenant_admin user
    if (payload.temporaryPassword && payload.temporaryPassword.trim() !== "") {
      const store = await db.query.stores.findFirst({
        where: eq(stores.slug, payload.storeSlug),
      });

      if (store) {
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(payload.temporaryPassword.trim(), salt);

        await db
          .update(users)
          .set({
            passwordHash,
            email: payload.loginEmail.trim().toLowerCase(),
          })
          .where(and(eq(users.storeId, store.id), eq(users.role, "tenant_admin")));
      }
    }

    // 2. Dispatch the email via Resend
    const result = await sendStoreLaunchHandoverEmail(payload);
    return result;
  } catch (error: any) {
    console.error("Failed to send launch handover email:", error);
    return { success: false, error: error.message || "Failed to dispatch launch email via Resend." };
  }
}

// 5. GENERATE LAUNCH EMAIL PREVIEW HTML
export async function getLaunchEmailPreviewAction(payload: StoreLaunchHandoverEmailOptions) {
  await requireSuperAdminAction();
  try {
    const html = generateStoreLaunchHandoverHtml(payload);
    return { success: true, html };
  } catch (error: any) {
    return { success: false, error: "Failed to render preview." };
  }
}

// 6. DISPATCH STORE LIVE HANDOVER WHATSAPP (SUPER ADMIN)
export async function sendHandoverWhatsAppAction(payload: StoreHandoverWhatsAppOptions) {
  await requireSuperAdminAction();
  try {
    return await sendStoreHandoverWhatsApp(payload);
  } catch (error: any) {
    console.error("Failed to send handover WhatsApp:", error);
    return {
      success: false,
      error: error?.message || "Failed to dispatch handover WhatsApp message.",
    };
  }
}