import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { orders, stores } from "@repo/db";
import { eq, and, or } from "drizzle-orm";

export async function OPTIONS() {
  return NextResponse.json(
    {},
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    }
  );
}

// GET /api/storefront/[storeSlug]/orders/[orderNumber]
// Public order tracking and receipt endpoint for storefronts
export async function GET(
  request: Request,
  { params }: { params: Promise<{ storeSlug: string; orderNumber: string }> }
) {
  try {
    const { storeSlug, orderNumber } = await params;

    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true, name: true, slug: true, currency: true },
    });

    if (!store) {
      return NextResponse.json(
        { success: false, error: "Store not found" },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const order = await db.query.orders.findFirst({
      where: and(
        eq(orders.storeId, store.id),
        or(eq(orders.orderNumber, orderNumber), eq(orders.id, orderNumber))
      ),
      with: {
        items: {
          with: {
            product: {
              columns: {
                id: true,
                name: true,
                slug: true,
                basePrice: true,
                specifications: true,
              },
              with: {
                media: {
                  limit: 1,
                  orderBy: (m, { asc }) => [asc(m.sortOrder)],
                },
              },
            },
            variant: true,
            seller: {
              columns: {
                id: true,
                name: true,
                slug: true,
                specialty: true,
                isVerified: true,
                city: true,
              },
            },
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "Order not found" },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Compute tracking stage (0: Confirmed, 1: Freshly picked / Processing, 2: Packed with care, 3: On the way / Dispatched, 4: Delivered)
    let trackingStage = 0;
    let statusLabel = "Order confirmed";

    if (order.status === "delivered") {
      trackingStage = 4;
      statusLabel = "Delivered";
    } else if (order.status === "cancelled") {
      trackingStage = -1;
      statusLabel = "Cancelled";
    } else {
      const anyDelivered =
        order.items.length > 0 &&
        order.items.every((it) => it.fulfillmentStatus === "delivered");
      const anyDispatched =
        order.items.some((it) => it.fulfillmentStatus === "dispatched") ||
        order.status === "dispatched" ||
        order.status === "shipped";
      const anyProcessing =
        order.items.some((it) => it.fulfillmentStatus === "processing") ||
        order.status === "processing";

      if (anyDelivered) {
        trackingStage = 4;
        statusLabel = "Delivered";
      } else if (anyDispatched) {
        trackingStage = 3;
        statusLabel = "On the way";
      } else if (anyProcessing) {
        trackingStage = 2;
        statusLabel = "Packed with care";
      } else {
        trackingStage = 1;
        statusLabel = "Freshly picked";
      }
    }

    return NextResponse.json(
      {
        success: true,
        order: {
          id: order.id,
          orderNumber: order.orderNumber,
          date: order.createdAt,
          createdAt: order.createdAt,
          totalAmount: Number(order.totalAmount),
          currency: store.currency || "INR",
          status: order.status,
          statusLabel,
          trackingStage,
          paymentStatus: order.paymentStatus,
          paymentMethod: order.paymentMethod,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          customerPhone: order.customerPhone,
          shippingAddress: order.shippingAddress,
          items: order.items.map((item) => ({
            id: item.id,
            productId: item.productId,
            productName: item.product?.name || "Product Item",
            productSlug: item.product?.slug,
            image: item.product?.media?.[0]?.url || "/images/placeholder.png",
            quantity: item.quantity,
            price: Number(item.price),
            personalization: storeSlug === "presentique" ? item.personalization : undefined,
            fulfillmentStatus: item.fulfillmentStatus,
            seller: item.seller
              ? {
                  id: item.seller.id,
                  name: item.seller.name,
                  slug: item.seller.slug,
                  specialty: item.seller.specialty,
                  city: item.seller.city,
                  isVerified: item.seller.isVerified,
                }
              : null,
          })),
        },
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    console.error("Order Tracking API Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }
}
