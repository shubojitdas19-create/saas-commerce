import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { coupons, stores } from "@repo/db";
import { and, eq } from "drizzle-orm";

export async function OPTIONS() {
  return NextResponse.json(
    {},
    {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    }
  );
}

/**
 * Validates a storefront promo code against the store's coupons table and returns the computed discount.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;
    const { code, subtotal = 0 } = await req.json();

    if (typeof code !== "string" || !code.trim()) {
      return NextResponse.json(
        { success: false, error: "Please enter a promo code." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
    });
    if (!store) {
      return NextResponse.json(
        { success: false, error: "Store not found." },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const normalizedCode = code.trim().toUpperCase();
    const coupon = await db.query.coupons.findFirst({
      where: and(eq(coupons.storeId, store.id), eq(coupons.code, normalizedCode)),
    });

    if (!coupon) {
      return NextResponse.json(
        { success: false, error: `Invalid promo code: ${normalizedCode}` },
        { status: 404, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
      return NextResponse.json(
        { success: false, error: `Promo code ${normalizedCode} has expired.` },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
      return NextResponse.json(
        { success: false, error: `Promo code ${normalizedCode} usage limit reached.` },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const numericSubtotal = Math.max(0, Number(subtotal) || 0);
    const discountValue = Number(coupon.discountValue);
    const discountAmount =
      coupon.discountType === "percentage"
        ? Math.round((numericSubtotal * discountValue) / 100)
        : Math.min(numericSubtotal, Math.round(discountValue));

    return NextResponse.json(
      {
        success: true,
        data: {
          code: coupon.code,
          discountType: coupon.discountType,
          discountValue,
          discountAmount,
        },
      },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    console.error("Coupon validation error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to validate promo code." },
      { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }
}
