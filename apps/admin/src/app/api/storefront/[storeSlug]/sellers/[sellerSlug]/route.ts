import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { stores, sellers, products } from "@repo/db";
import { eq, and, desc } from "drizzle-orm";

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

// GET /api/storefront/[storeSlug]/sellers/[sellerSlug]
// Returns single nursery/seller storefront details with their active catalog
export async function GET(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string; sellerSlug: string }> }
) {
  try {
    const { storeSlug, sellerSlug } = await params;

    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      columns: { id: true, name: true, storeModel: true },
    });

    if (!store) {
      return NextResponse.json(
        { success: false, error: "Store not found." },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const seller = await db.query.sellers.findFirst({
      where: and(
        eq(sellers.storeId, store.id),
        eq(sellers.slug, sellerSlug),
        eq(sellers.status, "approved")
      ),
      columns: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        bannerUrl: true,
        tagline: true,
        bio: true,
        specialty: true,
        city: true,
        state: true,
        phone: true,
        email: true,
        isVerified: true,
        rating: true,
        createdAt: true,
      },
    });

    if (!seller) {
      return NextResponse.json(
        { success: false, error: "Seller profile not found." },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    // Fetch this seller's products
    const sellerProducts = await db.query.products.findMany({
      where: and(
        eq(products.storeId, store.id),
        eq(products.sellerId, seller.id),
        eq(products.isArchived, false)
      ),
      with: {
        category: true,
        media: {
          orderBy: (m, { asc }) => [asc(m.sortOrder)],
        },
        variants: true,
      },
      orderBy: desc(products.createdAt),
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          seller,
          products: sellerProducts,
        },
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    console.error("Seller Profile API Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch seller details." },
      { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }
}
