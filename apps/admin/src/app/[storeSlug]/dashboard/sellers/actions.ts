"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import * as bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { stores, users, sellers, products, orderItems } from "@repo/db";
import { eq, and, desc, sql } from "drizzle-orm";

export type CreateSellerInput = {
  name: string;
  slug?: string;
  tagline?: string;
  bio?: string;
  specialty?: string;
  city?: string;
  state?: string;
  pincode?: string;
  phone?: string;
  email?: string;
  commissionRate?: string;
  isVerified?: boolean;
  status?: "pending" | "approved" | "suspended" | "rejected";
  // Optional Login Credentials to generate for the seller
  createLogin?: boolean;
  loginEmail?: string;
  loginPassword?: string;
};

export async function getSellersAction(storeSlug: string) {
  try {
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true, name: true, storeModel: true },
    });

    if (!store) {
      return { success: false, data: [], error: "Store not found." };
    }

    const sellerList = await db.query.sellers.findMany({
      where: eq(sellers.storeId, store.id),
      orderBy: desc(sellers.createdAt),
      with: {
        user: {
          columns: { id: true, name: true, email: true },
        },
        products: {
          columns: { id: true },
        },
      },
    });

    return {
      success: true,
      data: sellerList.map((s) => ({
        ...s,
        productCount: s.products?.length || 0,
      })),
      storeModel: store.storeModel,
    };
  } catch (error) {
    console.error("Failed to fetch sellers:", error);
    return { success: false, data: [], error: "Failed to load sellers." };
  }
}

export async function createSellerAction(storeSlug: string, input: CreateSellerInput) {
  try {
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });

    if (!store) return { success: false, error: "Store not found." };

    const sellerId = crypto.randomUUID();
    const cleanSlug = (input.slug || input.name)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    let userId: string | null = null;

    // Optionally create seller login credentials
    if (input.createLogin && input.loginEmail && input.loginPassword) {
      const existingUser = await db.query.users.findFirst({
        where: eq(users.email, input.loginEmail.trim().toLowerCase()),
      });

      if (existingUser) {
        return {
          success: false,
          error: "A user with this login email already exists.",
        };
      }

      userId = crypto.randomUUID();
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(input.loginPassword, salt);

      await db.insert(users).values({
        id: userId,
        storeId: store.id,
        name: input.name,
        email: input.loginEmail.trim().toLowerCase(),
        passwordHash: hashedPassword,
        role: "seller",
      });
    }

    await db.insert(sellers).values({
      id: sellerId,
      storeId: store.id,
      userId: userId,
      name: input.name.trim(),
      slug: cleanSlug,
      tagline: input.tagline?.trim() || null,
      bio: input.bio?.trim() || null,
      specialty: input.specialty?.trim() || null,
      city: input.city?.trim() || null,
      state: input.state?.trim() || null,
      pincode: input.pincode?.trim() || null,
      phone: input.phone?.trim() || null,
      email: input.email?.trim() || input.loginEmail?.trim() || null,
      commissionRate: input.commissionRate || "0.00",
      isVerified: input.isVerified ?? true,
      status: input.status || "approved",
    });

    revalidatePath(`/${storeSlug}/dashboard/sellers`);
    return { success: true, sellerId };
  } catch (error) {
    console.error("Failed to create seller:", error);
    return { success: false, error: "Failed to create seller profile." };
  }
}

export async function updateSellerAction(
  storeSlug: string,
  sellerId: string,
  data: Partial<CreateSellerInput> & { rating?: string }
) {
  try {
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });

    if (!store) return { success: false, error: "Store not found." };

    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.slug !== undefined) {
      updateData.slug = data.slug
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-");
    }
    if (data.tagline !== undefined) updateData.tagline = data.tagline.trim();
    if (data.bio !== undefined) updateData.bio = data.bio.trim();
    if (data.specialty !== undefined) updateData.specialty = data.specialty.trim();
    if (data.city !== undefined) updateData.city = data.city.trim();
    if (data.state !== undefined) updateData.state = data.state.trim();
    if (data.pincode !== undefined) updateData.pincode = data.pincode.trim();
    if (data.phone !== undefined) updateData.phone = data.phone.trim();
    if (data.email !== undefined) updateData.email = data.email.trim();
    if (data.commissionRate !== undefined) updateData.commissionRate = data.commissionRate;
    if (data.isVerified !== undefined) updateData.isVerified = data.isVerified;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.rating !== undefined) updateData.rating = data.rating;

    await db
      .update(sellers)
      .set(updateData)
      .where(and(eq(sellers.id, sellerId), eq(sellers.storeId, store.id)));

    revalidatePath(`/${storeSlug}/dashboard/sellers`);
    return { success: true };
  } catch (error) {
    console.error("Failed to update seller:", error);
    return { success: false, error: "Failed to update seller." };
  }
}

export async function deleteSellerAction(storeSlug: string, sellerId: string) {
  try {
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true },
    });

    if (!store) return { success: false, error: "Store not found." };

    await db
      .delete(sellers)
      .where(and(eq(sellers.id, sellerId), eq(sellers.storeId, store.id)));

    revalidatePath(`/${storeSlug}/dashboard/sellers`);
    return { success: true };
  } catch (error) {
    console.error("Failed to delete seller:", error);
    return { success: false, error: "Failed to delete seller." };
  }
}
