"use server";

import { revalidatePath } from "next/cache";
import { getSellerContext } from "../products/actions";
import { db } from "@/lib/db";
import { sellers } from "@repo/db";
import { eq, and } from "drizzle-orm";

export async function getSellerProfileAction(storeSlug: string) {
  try {
    const ctx = await getSellerContext(storeSlug);
    if (!ctx || !ctx.seller) {
      return { success: false, data: null, error: "Seller profile not found." };
    }

    return { success: true, data: ctx.seller };
  } catch (error) {
    console.error("Failed to load seller profile:", error);
    return { success: false, data: null, error: "Failed to load profile." };
  }
}

export async function updateSellerProfileAction(
  storeSlug: string,
  data: {
    tagline?: string;
    bio?: string;
    specialty?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    phone?: string;
    bankAccount?: string;
    bankIfsc?: string;
    upiId?: string;
  }
) {
  try {
    const ctx = await getSellerContext(storeSlug);
    if (!ctx || !ctx.seller) {
      return { success: false, error: "Unauthorized." };
    }

    const bankDetails = {
      accountNumber: data.bankAccount || "",
      ifsc: data.bankIfsc || "",
      upiId: data.upiId || "",
    };

    await db
      .update(sellers)
      .set({
        tagline: data.tagline?.trim() || null,
        bio: data.bio?.trim() || null,
        specialty: data.specialty?.trim() || null,
        address: data.address?.trim() || null,
        city: data.city?.trim() || null,
        state: data.state?.trim() || null,
        pincode: data.pincode?.trim() || null,
        phone: data.phone?.trim() || null,
        bankDetails: bankDetails,
      })
      .where(
        and(
          eq(sellers.id, ctx.seller.id),
          eq(sellers.storeId, ctx.store.id)
        )
      );

    revalidatePath(`/${storeSlug}/seller/dashboard/profile`);
    revalidatePath(`/${storeSlug}/seller/dashboard`);
    return { success: true };
  } catch (error) {
    console.error("Failed to update seller profile:", error);
    return { success: false, error: "Failed to update profile." };
  }
}
