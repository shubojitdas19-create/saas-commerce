"use server";

import { revalidatePath } from "next/cache";
import crypto from "crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { stores, users, sellers, products, categories, productMedia } from "@repo/db";
import { eq, and, desc } from "drizzle-orm";

export async function getSellerContext(storeSlug: string) {
  const cookieStore = await cookies();
  const userId = cookieStore.get("tenant_session")?.value;
  if (!userId) return null;

  const store = await db.query.stores.findFirst({
    where: eq(stores.slug, storeSlug),
    columns: { id: true, name: true, slug: true },
  });
  if (!store) return null;

  let seller = await db.query.sellers.findFirst({
    where: and(eq(sellers.storeId, store.id), eq(sellers.userId, userId)),
  });

  // Fallback for store owner inspecting
  if (!seller) {
    seller = await db.query.sellers.findFirst({
      where: eq(sellers.storeId, store.id),
    });
  }

  return { store, seller };
}

export async function getSellerProductsAction(storeSlug: string) {
  try {
    const ctx = await getSellerContext(storeSlug);
    if (!ctx || !ctx.seller) {
      return { success: false, data: [], error: "Seller profile not found." };
    }

    const productList = await db.query.products.findMany({
      where: and(
        eq(products.storeId, ctx.store.id),
        eq(products.sellerId, ctx.seller.id)
      ),
      orderBy: desc(products.createdAt),
      with: {
        category: true,
        media: {
          orderBy: (media, { asc }) => [asc(media.sortOrder)],
        },
      },
    });

    const storeCategories = await db.query.categories.findMany({
      where: eq(categories.storeId, ctx.store.id),
    });

    return { success: true, data: productList, categories: storeCategories };
  } catch (error) {
    console.error("Failed to fetch seller products:", error);
    return { success: false, data: [], categories: [], error: "Failed to load products." };
  }
}

export async function createSellerProductAction(
  storeSlug: string,
  input: {
    name: string;
    categoryId?: string;
    basePrice: string;
    discountPrice?: string;
    description?: string;
    imageUrl?: string;
  }
) {
  try {
    const ctx = await getSellerContext(storeSlug);
    if (!ctx || !ctx.seller) {
      return { success: false, error: "Seller profile not found." };
    }

    const productId = crypto.randomUUID();
    const cleanSlug = input.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    await db.insert(products).values({
      id: productId,
      storeId: ctx.store.id,
      sellerId: ctx.seller.id,
      categoryId: input.categoryId || null,
      name: input.name.trim(),
      slug: cleanSlug,
      basePrice: input.basePrice,
      discountPrice: input.discountPrice?.trim() || null,
      description: input.description?.trim() || null,
      approvalStatus: "approved", // In collective, vendor items go live directly
      isFeatured: false,
      isArchived: false,
    });

    if (input.imageUrl?.trim()) {
      await db.insert(productMedia).values({
        id: crypto.randomUUID(),
        productId: productId,
        url: input.imageUrl.trim(),
        mediaType: "image",
        sortOrder: 0,
      });
    }

    revalidatePath(`/${storeSlug}/seller/dashboard/products`);
    revalidatePath(`/${storeSlug}/dashboard/products`);
    return { success: true, productId };
  } catch (error) {
    console.error("Failed to create seller product:", error);
    return { success: false, error: "Failed to create product listing." };
  }
}

export async function deleteSellerProductAction(storeSlug: string, productId: string) {
  try {
    const ctx = await getSellerContext(storeSlug);
    if (!ctx || !ctx.seller) {
      return { success: false, error: "Unauthorized." };
    }

    await db
      .delete(products)
      .where(
        and(
          eq(products.id, productId),
          eq(products.sellerId, ctx.seller.id),
          eq(products.storeId, ctx.store.id)
        )
      );

    revalidatePath(`/${storeSlug}/seller/dashboard/products`);
    return { success: true };
  } catch (error) {
    console.error("Failed to delete seller product:", error);
    return { success: false, error: "Failed to delete product." };
  }
}

export async function createCategoryAction(storeSlug: string, name: string) {
  try {
    const ctx = await getSellerContext(storeSlug);
    if (!ctx) return { success: false, error: "Unauthorized." };

    const trimmed = name.trim();
    if (!trimmed) return { success: false, error: "Category name is required." };

    const slug = trimmed
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const existing = await db.query.categories.findFirst({
      where: and(eq(categories.storeId, ctx.store.id), eq(categories.slug, slug)),
    });

    if (existing) {
      return { success: true, category: existing };
    }

    const catId = crypto.randomUUID();
    await db.insert(categories).values({
      id: catId,
      storeId: ctx.store.id,
      name: trimmed,
      slug,
    });

    return {
      success: true,
      category: { id: catId, storeId: ctx.store.id, name: trimmed, slug },
    };
  } catch (err) {
    console.error("Failed to create category:", err);
    return { success: false, error: "Failed to create category." };
  }
}
