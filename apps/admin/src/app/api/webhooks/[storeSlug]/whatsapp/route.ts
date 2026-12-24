import crypto from "crypto";
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { stores, storeMessages } from "@repo/db";
import { eq } from "drizzle-orm";

function normalizePhone(raw?: string | null): string {
  if (!raw) return "Unknown";
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return digits ? `+${digits}` : "Unknown";
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const challenge = searchParams.get("hub.challenge");
  if (challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ ok: true }, { status: 200 });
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
    const entryValue = payload?.entry?.[0]?.changes?.[0]?.value;

    // 1. Handle Meta Direct status updates (sent / delivered / read / failed)
    const statuses = Array.isArray(entryValue?.statuses) ? entryValue.statuses : [];
    for (const st of statuses) {
      if (st?.id && st?.status) {
        await db
          .update(storeMessages)
          .set({ status: String(st.status) })
          .where(eq(storeMessages.externalId, String(st.id)));
      }
    }

    // 2. Handle Meta Direct incoming messages
    const metaMessages = Array.isArray(entryValue?.messages) ? entryValue.messages : [];
    for (const msg of metaMessages) {
      const from = normalizePhone(msg.from);
      const text =
        msg.text?.body ||
        msg.button?.text ||
        msg.interactive?.button_reply?.title ||
        msg.interactive?.list_reply?.title ||
        msg.image?.caption ||
        msg.document?.caption ||
        `[${msg.type || "message"}]`;

      await db.insert(storeMessages).values({
        id: crypto.randomUUID(),
        storeId: store.id,
        channel: "whatsapp",
        direction: "inbound",
        fromAddress: from,
        toAddress:
          store.settings?.whatsappNumber ||
          entryValue?.metadata?.display_phone_number ||
          "+919266300636",
        subject: "Customer Reply",
        body: String(text),
        status: "received",
        externalId: msg.id ? String(msg.id) : null,
      });
    }

    // 3. Handle Fast2SMS Standard Webhook format ({ webhook_type, from, body, message_id, status })
    if (metaMessages.length === 0 && statuses.length === 0) {
      const stdMsg = payload?.message || payload;
      const fromRaw = stdMsg?.from || payload?.from;
      const bodyRaw = stdMsg?.body || stdMsg?.text?.body || payload?.body;
      const msgId = stdMsg?.message_id || stdMsg?.id || payload?.message_id || null;

      if (payload?.webhook_type === "message_status" && msgId && payload?.status) {
        await db
          .update(storeMessages)
          .set({ status: String(payload.status) })
          .where(eq(storeMessages.externalId, String(msgId)));
      } else if (fromRaw && bodyRaw) {
        await db.insert(storeMessages).values({
          id: crypto.randomUUID(),
          storeId: store.id,
          channel: "whatsapp",
          direction: "inbound",
          fromAddress: normalizePhone(fromRaw),
          toAddress: store.settings?.whatsappNumber || "+919266300636",
          subject: "Customer Reply",
          body: String(bodyRaw),
          status: "received",
          externalId: msgId ? String(msgId) : null,
        });
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("WhatsApp Webhook Error:", error);
    return NextResponse.json({ error: "Failed to process WhatsApp webhook" }, { status: 500 });
  }
}
