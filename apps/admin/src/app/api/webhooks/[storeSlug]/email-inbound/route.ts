import crypto from "crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { stores, storeMessages } from "@repo/db";
import { eq } from "drizzle-orm";
import { decrypt } from "@/lib/encryption";

function safeDecrypt(val?: string | null): string | null {
  if (!val) return null;
  try {
    return decrypt(val);
  } catch {
    return val;
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ storeSlug: string }> }
) {
  try {
    const { storeSlug } = await params;
    const store = await db.query.stores.findFirst({
      where: eq(stores.slug, storeSlug),
      with: { settings: true },
    });

    if (!store) {
      return NextResponse.json({ error: "Store not found" }, { status: 404 });
    }

    const payload = await req.json();
    const eventType = String(payload?.type || "email.received");
    const data = payload?.data || payload;
    const emailId = data?.email_id || data?.id || null;

    // Handle delivery / bounce / open status updates for outbound emails
    if (
      emailId &&
      (eventType === "email.delivered" ||
        eventType === "email.bounced" ||
        eventType === "email.complained" ||
        eventType === "email.opened")
    ) {
      const statusMap: Record<string, string> = {
        "email.delivered": "delivered",
        "email.bounced": "bounced",
        "email.complained": "complained",
        "email.opened": "opened",
      };
      await db
        .update(storeMessages)
        .set({ status: statusMap[eventType] || "sent" })
        .where(eq(storeMessages.externalId, String(emailId)));
      return NextResponse.json({ success: true, updated: eventType }, { status: 200 });
    }

    // Only insert inbound messages for email.received (or direct test payloads without a delivery event type)
    if (eventType !== "email.received" && payload?.type) {
      return NextResponse.json({ success: true, ignored: eventType }, { status: 200 });
    }

    let textBody = data?.text || data?.plain || data?.body || "";
    let htmlBody = typeof data?.html === "string" ? data.html : null;

    // Resend's email.received webhook omits the full body by default; fetch it via Resend Receiving API
    if (!textBody && !htmlBody && emailId) {
      const apiKey = safeDecrypt(store.settings?.resendApiKey) || process.env.RESEND_API_KEY;
      if (apiKey) {
        try {
          const detailRes = await fetch(
            `https://api.resend.com/emails/receiving/${emailId}`,
            { headers: { Authorization: `Bearer ${apiKey}` } }
          );
          if (detailRes.ok) {
            const detail = await detailRes.json();
            textBody = detail?.text || "";
            htmlBody = typeof detail?.html === "string" ? detail.html : null;
          }
        } catch (err) {
          console.error("Failed to fetch Resend received email body:", err);
        }
      }
    }

    const fromAddress = String(data?.from || data?.sender || "unknown@sender");
    const toRaw = Array.isArray(data?.to)
      ? data.to.join(", ")
      : String(data?.to || `support@${storeSlug}.in`);
    const subject = String(data?.subject || "(No subject)");

    await db.insert(storeMessages).values({
      id: crypto.randomUUID(),
      storeId: store.id,
      channel: "email",
      direction: "inbound",
      fromAddress,
      toAddress: toRaw,
      subject,
      body: String(textBody || "(No plain-text body)"),
      htmlBody,
      status: "received",
      externalId: emailId ? String(emailId) : null,
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Resend Inbound Webhook Error:", error);
    return NextResponse.json({ error: "Failed to process inbound email" }, { status: 500 });
  }
}
