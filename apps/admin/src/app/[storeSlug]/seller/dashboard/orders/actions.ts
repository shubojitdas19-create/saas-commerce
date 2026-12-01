"use server";

import { revalidatePath } from "next/cache";
import { getSellerContext } from "../products/actions";
import { db } from "@/lib/db";
import { orderItems, orders } from "@repo/db";
import { eq, and, desc } from "drizzle-orm";

export async function getSellerOrdersAction(storeSlug: string) {
  try {
    const ctx = await getSellerContext(storeSlug);
    if (!ctx || !ctx.seller) {
      return { success: false, data: [], error: "Seller profile not found." };
    }

    const items = await db.query.orderItems.findMany({
      where: eq(orderItems.sellerId, ctx.seller.id),
      with: {
        order: true,
        product: {
          with: {
            media: {
              limit: 1,
            },
          },
        },
      },
      orderBy: desc(orderItems.id),
    });

    return { success: true, data: items };
  } catch (error) {
    console.error("Failed to fetch seller orders:", error);
    return { success: false, data: [], error: "Failed to load orders." };
  }
}

export async function updateFulfillmentStatusAction(
  storeSlug: string,
  orderItemId: string,
  status: "pending" | "processing" | "dispatched" | "delivered" | "cancelled"
) {
  try {
    const ctx = await getSellerContext(storeSlug);
    if (!ctx || !ctx.seller) {
      return { success: false, error: "Unauthorized." };
    }

    await db
      .update(orderItems)
      .set({ fulfillmentStatus: status })
      .where(
        and(
          eq(orderItems.id, orderItemId),
          eq(orderItems.sellerId, ctx.seller.id)
        )
      );

    revalidatePath(`/${storeSlug}/seller/dashboard/orders`);
    revalidatePath(`/${storeSlug}/seller/dashboard`);
    return { success: true };
  } catch (error) {
    console.error("Failed to update fulfillment status:", error);
    return { success: false, error: "Failed to update status." };
  }
}
