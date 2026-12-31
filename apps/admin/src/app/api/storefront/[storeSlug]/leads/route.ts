import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { coupons, leads, stores } from "@repo/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";
import { sendNewLeadNotificationEmail, getStoreAdminEmails } from "@/lib/email";
import { sendStoreEmail } from "@/lib/store-comms";

export async function OPTIONS() {
  return NextResponse.json({}, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ storeSlug: string }> }) {
  try {
    const { storeSlug } = await params;
    const body = await req.json();
    const {
      name,
      phone,
      email,
      address,
      message,
      marketingConsent,
      claimDiscount,
    } = body;

    if (!name || !phone) {
      return NextResponse.json(
        { success: false, error: "Name and WhatsApp/phone number are required." },
        { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
      );
    }

    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
    });

    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404, headers: { "Access-Control-Allow-Origin": "*" } });
    }

    if (claimDiscount) {
      if (!email || !String(email).includes("@")) {
        return NextResponse.json(
          { success: false, error: "A valid email address is required to receive your discount code." },
          { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
        );
      }
      if (!marketingConsent) {
        return NextResponse.json(
          { success: false, error: "Please accept the marketing & updates consent checkbox." },
          { status: 400, headers: { "Access-Control-Allow-Origin": "*" } }
        );
      }
    }

    let issuedPromoCode: string | null = null;
    if (claimDiscount) {
      const storeCoupons = await db.query.coupons.findMany({
        where: eq(coupons.storeId, store.id),
      });
      const activeCoupon =
        storeCoupons.find((c) => !c.expiresAt || new Date(c.expiresAt) > new Date()) || null;

      if (activeCoupon) {
        issuedPromoCode = activeCoupon.code;
      } else {
        issuedPromoCode = "WELCOME10";
        await db.insert(coupons).values({
          id: crypto.randomUUID(),
          storeId: store.id,
          code: issuedPromoCode,
          discountType: "percentage",
          discountValue: "10.00",
          usageLimit: null,
          usedCount: 0,
        });
      }
    }

    const consentMeta = marketingConsent
      ? `Marketing Consent: YES (${new Date().toISOString()})`
      : "Marketing Consent: NO";
    const emailMeta = email ? `Email: ${String(email).trim()}` : "";
    const promoMeta = issuedPromoCode ? `Promo Issued: ${issuedPromoCode}` : "";
    const combinedMessage = [message, emailMeta, promoMeta, consentMeta].filter(Boolean).join(" | ");

    await db.insert(leads).values({
      id: crypto.randomUUID(),
      storeId: store.id,
      name: String(name).trim(),
      phone: String(phone).trim(),
      address: address ? String(address).trim() : (email ? String(email).trim() : "Website Lead"),
      message: combinedMessage || null,
    });

    if (claimDiscount && email && issuedPromoCode) {
      try {
        const subject = `Your ${store.name} Welcome Discount Code: ${issuedPromoCode}`;
        const html = `
          <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1b2e22; background: #faf8f2; border-radius: 12px; border: 1px solid #e2dfd5;">
            <h2 style="margin: 0 0 12px; color: #1b4332;">Welcome to ${store.name}!</h2>
            <p style="margin: 0 0 16px; line-height: 1.6;">Hi ${String(name).trim()}, thank you for joining our Plant Care Club. Use the code below at checkout to enjoy your welcome discount:</p>
            <div style="background: #1b4332; color: #ffffff; padding: 14px 20px; border-radius: 8px; text-align: center; font-size: 20px; font-weight: 700; letter-spacing: 2px; margin: 16px 0;">
              ${issuedPromoCode}
            </div>
            <p style="margin: 16px 0 0; font-size: 13px; color: #52665a; line-height: 1.5;">
              You opted in to receive care guides, restock alerts, and promotional updates via Email and WhatsApp. Reply STOP anytime to opt out.
            </p>
          </div>
        `;
        const textBody = `Hi ${String(name).trim()}, welcome to ${store.name}! Your discount code is ${issuedPromoCode}. Enter it at checkout to apply your discount.`;
        await sendStoreEmail({
          storeId: store.id,
          to: String(email).trim(),
          subject,
          html,
          textBody,
        });
      } catch (custEmailErr) {
        console.error("Failed to send customer discount email:", custEmailErr);
      }
    }

    (async () => {
      try {
        const adminEmails = await getStoreAdminEmails(store.id);
        if (adminEmails.length > 0) {
          await sendNewLeadNotificationEmail({
            toEmail: adminEmails,
            storeName: store.name,
            storeSlug: store.slug,
            customerName: name,
            customerPhone: phone,
            address: address || email || "Website Lead",
            message: combinedMessage || undefined,
          });
        }
      } catch (emailErr) {
        console.error("Failed to dispatch lead notification email:", emailErr);
      }
    })();

    return NextResponse.json(
      { success: true, promoCode: issuedPromoCode },
      { headers: { "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    console.error("Lead API Error:", error);
    return NextResponse.json({ error: "Failed to submit consultation request." }, { status: 500, headers: { "Access-Control-Allow-Origin": "*" } });
  }
}