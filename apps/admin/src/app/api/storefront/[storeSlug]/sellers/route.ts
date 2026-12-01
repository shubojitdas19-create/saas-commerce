import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { stores, sellers } from "@repo/db";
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

// GET /api/storefront/[storeSlug]/sellers
// Returns all approved, active sellers / partner nurseries for the storefront
export async function GET(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;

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

    const sellerList = await db.query.sellers.findMany({
      where: and(
        eq(sellers.storeId, store.id),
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
        isVerified: true,
        rating: true,
        createdAt: true,
      },
      with: {
        products: {
          columns: { id: true },
        },
      },
      orderBy: desc(sellers.rating),
    });

    const formatted = sellerList.map((s) => ({
      ...s,
      productsCount: s.products?.length || 0,
      products: undefined, // Don't bloat response
    }));

    return NextResponse.json(
      {
        success: true,
        storeName: store.name,
        storeModel: store.storeModel,
        data: formatted,
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    console.error("Storefront Sellers API Error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch marketplace sellers." },
      { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }
}
