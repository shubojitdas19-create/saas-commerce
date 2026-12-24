import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { orders, orderItems, stores, payments, products, coupons } from "@repo/db";
import { eq, inArray, and, or } from "drizzle-orm";
import crypto from "crypto";
import Razorpay from "razorpay";
import { decrypt } from "@/lib/encryption";
import { sendNewOrderNotificationEmail, getStoreAdminEmails } from "@/lib/email";
import { dispatchOrderLifecycleComms } from "@/lib/store-comms";

// Handle CORS for cross-origin requests from your storefront
export async function OPTIONS() {
  return NextResponse.json(
    {},
    {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      },
    }
  );
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;
    const body = await req.json();
    
    const {
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      deliveryAddress,
      totalAmount,
      promoCode,
      deliverySpeed = "standard",
      items,
      paymentMethod = "COD", // Default to COD if the frontend doesn't specify
    } = body;

    const resolvedCustomerName = customerName || deliveryAddress?.fullName || body.name || "Valued Customer";
    const resolvedCustomerEmail = customerEmail || deliveryAddress?.email || body.email || "";
    const resolvedCustomerPhone = customerPhone || deliveryAddress?.phone || body.phone || "";
    
    let resolvedShippingAddress = "";
    if (typeof shippingAddress === "string" && shippingAddress.trim()) {
      resolvedShippingAddress = shippingAddress.trim();
    } else if (deliveryAddress && typeof deliveryAddress === "object") {
      const parts = [
        deliveryAddress.fullName,
        deliveryAddress.address,
        deliveryAddress.apartment,
        deliveryAddress.city,
        deliveryAddress.state,
        deliveryAddress.postalCode || deliveryAddress.pincode,
        deliveryAddress.instructions ? `(Instructions: ${deliveryAddress.instructions})` : ""
      ].filter(Boolean);
      resolvedShippingAddress = parts.join(", ");
    } else if (shippingAddress && typeof shippingAddress === "object") {
      resolvedShippingAddress = JSON.stringify(shippingAddress);
    } else {
      resolvedShippingAddress = "Standard Delivery Address";
    }

    // 1. Verify the store exists and pull its settings via relation
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      with: { settings: true }
    });

    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    // 2. Generate a professional Order Number (e.g. ORD-A1B2C3)
    const orderId = crypto.randomUUID();
    const orderNumber = `ORD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    // 2.5 Validate Promo Code (if provided) and increment usage
    let appliedPromo: { code: string; discountType: string; discountValue: number } | null = null;
    if (typeof promoCode === "string" && promoCode.trim()) {
      const normalizedCode = promoCode.trim().toUpperCase();
      const coupon = await db.query.coupons.findFirst({
        where: and(eq(coupons.storeId, store.id), eq(coupons.code, normalizedCode)),
      });
      if (!coupon) {
        return NextResponse.json(
          { success: false, error: `Invalid promo code: ${normalizedCode}` },
          { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
        );
      }
      if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
        return NextResponse.json(
          { success: false, error: `Promo code ${normalizedCode} has expired` },
          { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
        );
      }
      if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
        return NextResponse.json(
          { success: false, error: `Promo code ${normalizedCode} usage limit reached` },
          { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
        );
      }
      appliedPromo = {
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: Number(coupon.discountValue),
      };
      await db
        .update(coupons)
        .set({ usedCount: coupon.usedCount + 1 })
        .where(eq(coupons.id, coupon.id));
    }
    
    let resolvedTotalAmount = Number(totalAmount || 0);
    let sellerMap = new Map<string, string | null>();
    let idMap = new Map<string, string>();
    let verifiedPriceMap = new Map<string, number>();

    if (items && items.length > 0) {
      const productIds = items.map((it: any) => it.productId).filter(Boolean);
      if (productIds.length > 0) {
        const dbProducts = await db.query.products.findMany({
          where: and(
            eq(products.storeId, store.id),
            or(inArray(products.id, productIds), inArray(products.slug, productIds))
          ),
          columns: { id: true, slug: true, sellerId: true, basePrice: true, discountPrice: true },
          with: { variants: { columns: { id: true, priceOverride: true } } },
        });
        for (const p of dbProducts) {
          sellerMap.set(p.id, p.sellerId);
          sellerMap.set(p.slug, p.sellerId);
          idMap.set(p.id, p.id);
          idMap.set(p.slug, p.id);
          const baseUnit = Number(p.discountPrice ?? p.basePrice ?? 0);
          verifiedPriceMap.set(p.id, baseUnit);
          verifiedPriceMap.set(p.slug, baseUnit);
          for (const v of p.variants) {
            if (v.priceOverride != null) {
              verifiedPriceMap.set(`${p.id}:${v.id}`, Number(v.priceOverride));
            }
          }
        }
      }
    }

    if (storeSlug === "presentique") {
      if (!Array.isArray(items) || items.length === 0) {
        return NextResponse.json(
          { success: false, error: "Cart items are required" },
          { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
        );
      }
      let serverSubtotal = 0;
      let serverGiftWrap = 0;
      for (const item of items) {
        const qty = Math.max(1, Number(item.quantity || 1));
        const realProdId = idMap.get(item.productId) || item.productId;
        const unitPrice =
          (item.variantId && verifiedPriceMap.get(`${realProdId}:${item.variantId}`)) ??
          verifiedPriceMap.get(realProdId) ??
          Number(item.price || 0);
        item._verifiedPrice = unitPrice;
        serverSubtotal += unitPrice * qty;
        if (item.personalization?.giftWrap) {
          serverGiftWrap += 99 * qty;
        }
      }

      let serverDiscount = 0;
      if (appliedPromo) {
        serverDiscount =
          appliedPromo.discountType === "percentage"
            ? Math.round((serverSubtotal * appliedPromo.discountValue) / 100)
            : Math.min(serverSubtotal, appliedPromo.discountValue);
      }

      const serverShipping =
        deliverySpeed === "express" ? 149 : serverSubtotal >= 1499 ? 0 : 79;

      resolvedTotalAmount = Math.max(
        0,
        serverSubtotal + serverGiftWrap - serverDiscount + serverShipping
      );
    }

    let razorpayOrderId = null;

    // 3. Handle Online Payment Initialization (Razorpay)
    if (paymentMethod === "ONLINE" && store.settings?.paymentProvider === "razorpay") {
      if (!store.settings.gatewayKeyId || !store.settings.gatewaySecret) {
        return NextResponse.json({ error: "Store payment gateway is misconfigured." }, { status: 500 });
      }

      try {
        // SECURE HANDOFF: Decrypt the tenant's private secret in memory only
        const decryptedSecret = decrypt(store.settings.gatewaySecret);

        // Initialize Razorpay strictly with THIS specific tenant's keys
        const rzp = new Razorpay({
          key_id: store.settings.gatewayKeyId,
          key_secret: decryptedSecret,
        });

        // Create the official transaction on Razorpay's servers (Amount must be in smallest currency unit)
        const rzpOrder = await rzp.orders.create({
          amount: Math.round(resolvedTotalAmount * 100), 
          currency: store.currency || "INR",
          receipt: orderNumber,
        });

        razorpayOrderId = rzpOrder.id;

        // Log the payment intent in your payments table to verify against webhooks later
        await db.insert(payments).values({
          id: crypto.randomUUID(),
          storeId: store.id,
          orderId: orderId,
          provider: "razorpay",
          transactionId: razorpayOrderId,
          amount: resolvedTotalAmount.toString(),
          currency: store.currency || "INR",
          status: "Pending",
        });
      } catch (rzpError) {
        console.error("Razorpay Initialization Error:", rzpError);
        return NextResponse.json({ error: "Failed to initialize secure payment gateway." }, { status: 500 });
      }
    }

    // 4. Save to the `orders` table
    await db.insert(orders).values({
      id: orderId,
      storeId: store.id,
      orderNumber: orderNumber,
      customerName: resolvedCustomerName,
      customerEmail: resolvedCustomerEmail,
      customerPhone: resolvedCustomerPhone,
      shippingAddress: resolvedShippingAddress,
      totalAmount: resolvedTotalAmount.toString(), 
      status: "pending",
      paymentStatus: "unpaid",
      paymentMethod: paymentMethod === "ONLINE" ? "ONLINE" : "COD",
    });

    // 5. Save each product to the `order_items` table
    if (items && items.length > 0) {
      const itemsToInsert = items.map((item: any) => {
        const realProductId = idMap.get(item.productId) || item.productId;
        const finalPrice = item._verifiedPrice ?? item.price;
        return {
          id: crypto.randomUUID(),
          orderId: orderId,
          productId: realProductId,
          variantId: item.variantId || null,
          sellerId: item.sellerId || sellerMap.get(item.productId) || null,
          quantity: item.quantity,
          price: finalPrice.toString(),
          personalization: item.personalization ?? null,
          fulfillmentStatus: "pending" as const,
        };
      });
      
      await db.insert(orderItems).values(itemsToInsert);
    }

    // 5.5. Dispatch Email / WhatsApp Notification (Branded or Default Vanij)
    await (async () => {
      try {
        if (store.settings?.suppressVanijOrderEmail || store.settings?.customFromEmail || store.settings?.whatsappProvider === "fast2sms") {
          await dispatchOrderLifecycleComms(store.id, "order_placed", {
            orderNumber,
            customerName: resolvedCustomerName,
            customerEmail: resolvedCustomerEmail,
            customerPhone: resolvedCustomerPhone,
            totalAmount: resolvedTotalAmount,
            paymentMethod: paymentMethod === "ONLINE" ? "ONLINE" : "COD",
            shippingAddress: resolvedShippingAddress,
            items: items?.map((it: any) => ({
              name: it.name || it.title || "Product Item",
              quantity: it.quantity || 1,
              price: it._verifiedPrice ?? it.price ?? 0,
            })),
          });
        }

        if (!store.settings?.suppressVanijOrderEmail) {
          const adminEmails = await getStoreAdminEmails(store.id);
          if (adminEmails.length > 0) {
            await sendNewOrderNotificationEmail({
              toEmail: adminEmails,
              storeName: store.name,
              storeSlug: store.slug,
              orderNumber,
              customerName: resolvedCustomerName,
              customerEmail: resolvedCustomerEmail || undefined,
              customerPhone: resolvedCustomerPhone,
              shippingAddress: resolvedShippingAddress,
              totalAmount: resolvedTotalAmount,
              paymentMethod: paymentMethod === "ONLINE" ? "ONLINE" : "COD",
              items: items?.map((it: any) => ({
                name: it.name || it.title || "Product Item",
                quantity: it.quantity || 1,
                price: it.price || 0,
              })),
            });
          }
        }
      } catch (emailErr) {
        console.error("Failed to dispatch order notification:", emailErr);
      }
    })();

    // 6. Return success to the storefront, injecting gateway details ONLY if online
    return NextResponse.json(
      { 
        success: true, 
        orderNumber,
        razorpayOrderId,
        gatewayKeyId: paymentMethod === "ONLINE" ? store.settings?.gatewayKeyId : null
      },
      {
        status: 200,
        headers: {
          "Access-Control-Allow-Origin": "*", // Allows external storefronts to read the response
        },
      }
    );
  } catch (error) {
    console.error("Checkout API Error:", error);
    return NextResponse.json(
      { error: "Failed to process the order." },
      { status: 500, headers: { "Access-Control-Allow-Origin": "*" } }
    );
  }
}