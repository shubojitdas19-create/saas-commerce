import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { orders, stores } from "@repo/db";
import { eq, and, or, desc, type SQL } from "drizzle-orm";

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

// GET /api/storefront/[storeSlug]/orders?phone=...&email=...
// Fetches order history for a customer account
export async function GET(
  request: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;
    const { searchParams } = new URL(request.url);
    const phone = searchParams.get("phone");
    const email = searchParams.get("email");

    if (!phone && !email) {
      return NextResponse.json(
        { success: false, error: "Phone number or email is required to retrieve customer orders." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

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

    const conditions: SQL<unknown>[] = [eq(orders.storeId, store.id)];
    const userFilters: SQL<unknown>[] = [];
    if (phone) userFilters.push(eq(orders.customerPhone, phone));
    if (email) userFilters.push(eq(orders.customerEmail, email.toLowerCase()));
    
    if (userFilters.length === 1 && userFilters[0]) {
      conditions.push(userFilters[0]);
    } else if (userFilters.length > 1) {
      const combined = or(...userFilters);
      if (combined) conditions.push(combined);
    }

    const customerOrders = await db.query.orders.findMany({
      where: and(...conditions),
      orderBy: [desc(orders.createdAt)],
      with: {
        items: {
          with: {
            product: {
              columns: { id: true, name: true, slug: true, basePrice: true },
              with: {
                media: {
                  limit: 1,
                  orderBy: (m, { asc }) => [asc(m.sortOrder)],
                },
              },
            },
            seller: {
              columns: { id: true, name: true, slug: true },
            },
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        orders: customerOrders.map((ord) => ({
          id: ord.id,
          orderNumber: ord.orderNumber,
          date: ord.createdAt,
          createdAt: ord.createdAt,
          totalAmount: Number(ord.totalAmount),
          currency: store.currency || "INR",
          status: ord.status,
          paymentStatus: ord.paymentStatus,
          paymentMethod: ord.paymentMethod,
          shippingAddress: ord.shippingAddress,
          itemsCount: ord.items.reduce((acc, it) => acc + it.quantity, 0),
          items: ord.items.map((it) => ({
            id: it.id,
            productId: it.productId,
            productName: it.product?.name || "Product Item",
            productSlug: it.product?.slug,
            image: it.product?.media?.[0]?.url || "/images/placeholder.png",
            quantity: it.quantity,
            price: Number(it.price),
            fulfillmentStatus: it.fulfillmentStatus,
            sellerName: it.seller?.name || null,
          })),
        })),
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    console.error("Customer Orders API Error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }
}
