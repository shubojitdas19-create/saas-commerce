"use server";

import crypto from "crypto";
import { db } from "@/lib/db";
import { stores, storeSettings, storeMessages } from "@repo/db";
import { desc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { decrypt } from "@/lib/encryption";
import { sendFast2SMSWhatsAppTemplate } from "@/lib/store-comms";

function safeDecrypt(val?: string | null): string | null {
  if (!val) return null;
  try {
    return decrypt(val);
  } catch {
    return val;
  }
}

export async function getMessagesPortalData(storeSlug: string) {
  const store = await db.query.stores.findFirst({
    where: eq(stores.slug, storeSlug),
    with: { settings: true },
  });
  if (!store) return null;

  const messages = await db.query.storeMessages.findMany({
    where: eq(storeMessages.storeId, store.id),
    orderBy: [desc(storeMessages.createdAt)],
    limit: 100,
  });

  return {
    storeName: store.name,
    customFromEmail: store.settings?.customFromEmail || null,
    supportEmail: store.settings?.customReplyToEmail || store.settings?.customFromEmail || null,
    whatsappNumber: store.settings?.whatsappNumber || null,
    whatsappProvider: store.settings?.whatsappProvider || "none",
    hasResendKey: Boolean(store.settings?.resendApiKey),
    hasFast2SMSKey: Boolean(store.settings?.fast2smsApiKey),
    messages: messages.map((m) => ({
      ...m,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export async function sendSupportEmailAction(
  storeSlug: string,
  input: {
    to: string;
    cc?: string;
    bcc?: string;
    fromEmail?: string;
    subject: string;
    body: string;
    includeSignature?: boolean;
    attachments?: Array<{ filename: string; content: string }>;
    orderNumber?: string;
  }
) {
  const store = await db.query.stores.findFirst({
    where: eq(stores.slug, storeSlug),
    with: { settings: true },
  });
  if (!store) return { success: false, error: "Store not found." };

  const apiKey = safeDecrypt(store.settings?.resendApiKey) || process.env.RESEND_API_KEY;
  if (!apiKey) return { success: false, error: "Resend API key is not configured." };

  const supportEmail =
    input.fromEmail?.trim() ||
    store.settings?.customReplyToEmail ||
    store.settings?.customFromEmail ||
    "notifications@ninthwave.in";
  const brandName = store.settings?.customFromName || store.name;
  const from = `${brandName} <${supportEmail}>`;
  const replyTo = store.settings?.customReplyToEmail || supportEmail;
  const safeText = input.body.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const whatsappDisplay = store.settings?.whatsappNumber || "+91 92663 00636";
  const whatsappDigits = whatsappDisplay.replace(/\D/g, "") || "919266300636";
  const signatureHtml =
    input.includeSignature !== false
      ? `
      <table cellpadding="0" cellspacing="0" border="0" style="margin-top:28px;padding-top:18px;border-top:1px solid #e8dcd5;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
        <tr>
          <td style="vertical-align:top;padding-right:16px;">
            <img src="https://www.presentique.in/images/presentique-logo.jpg" alt="${brandName}" width="64" height="64" style="display:block;width:64px;height:64px;border-radius:12px;border:1px solid #e8dcd5;object-fit:contain;background:#ffffff;" />
          </td>
          <td style="vertical-align:middle;border-left:3px solid #5B1424;padding-left:16px;">
            <div style="font-family:Georgia,'Times New Roman',serif;font-size:17px;font-weight:700;color:#132442;letter-spacing:0.6px;line-height:1.2;">${brandName}™</div>
            <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:1.2px;color:#5B1424;margin-top:3px;">Gifts &bull; Prints &bull; More</div>
            <div style="font-size:12.5px;color:#4a3731;margin-top:8px;line-height:1.6;">
              <span>Email: <a href="mailto:${replyTo}" style="color:#5B1424;text-decoration:none;font-weight:600;">${replyTo}</a></span><br />
              <span>WhatsApp: <a href="https://wa.me/${whatsappDigits}" style="color:#132442;text-decoration:none;font-weight:600;">${whatsappDisplay}</a> &nbsp;|&nbsp; <a href="https://www.presentique.in" style="color:#132442;text-decoration:none;font-weight:600;">www.presentique.in</a></span>
            </div>
          </td>
        </tr>
      </table>`
      : "";

  const html = `
    <div style="font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;line-height:1.65;color:#2B1B17;max-width:620px;font-size:14.5px;">
      <div style="white-space:pre-line;">${safeText}</div>
      ${signatureHtml}
    </div>
  `;

  const ccList = input.cc
    ? input.cc.split(",").map((s) => s.trim()).filter(Boolean)
    : [];
  const bccList = input.bcc
    ? input.bcc.split(",").map((s) => s.trim()).filter(Boolean)
    : [];

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: input.to.split(",").map((s) => s.trim()).filter(Boolean),
      ...(ccList.length > 0 ? { cc: ccList } : {}),
      ...(bccList.length > 0 ? { bcc: bccList } : {}),
      subject: input.subject.trim(),
      html,
      reply_to: replyTo,
      ...(input.attachments && input.attachments.length > 0
        ? { attachments: input.attachments }
        : {}),
    }),
  });

  const data = await res.json().catch(() => ({}));

  await db.insert(storeMessages).values({
    id: crypto.randomUUID(),
    storeId: store.id,
    channel: "email",
    direction: "outbound",
    fromAddress: supportEmail,
    toAddress: input.to.trim(),
    subject: input.subject.trim(),
    body: input.body.trim(),
    htmlBody: html,
    status: res.ok ? "sent" : "failed",
    externalId: data?.id || null,
    orderNumber: input.orderNumber || null,
  });

  revalidatePath(`/${storeSlug}/dashboard/messages`);
  revalidatePath(`/${storeSlug}/dashboard/email`);
  if (!res.ok) return { success: false, error: data?.message || "Failed to send email." };
  return { success: true };
}

export async function deleteStoreMessageAction(storeSlug: string, messageId: string) {
  const store = await db.query.stores.findFirst({ where: eq(stores.slug, storeSlug) });
  if (!store) return { success: false };
  await db.delete(storeMessages).where(eq(storeMessages.id, messageId));
  revalidatePath(`/${storeSlug}/dashboard/email`);
  return { success: true };
}

export async function fetchFast2SMSTemplatesAction(storeSlug: string) {
  const store = await db.query.stores.findFirst({
    where: eq(stores.slug, storeSlug),
    with: { settings: true },
  });
  if (!store?.settings?.fast2smsApiKey || !store.settings?.whatsappWabaId) {
    return { success: false, templates: [], error: "Fast2SMS credentials not configured." };
  }

  const apiKey = safeDecrypt(store.settings.fast2smsApiKey);
  if (!apiKey) return { success: false, templates: [], error: "Invalid Fast2SMS key." };

  const res = await fetch(
    `https://www.fast2sms.com/dev/whatsapp/v26.0/${store.settings.whatsappWabaId}/message_templates`,
    {
      headers: { Authorization: apiKey, accept: "application/json" },
      cache: "no-store",
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { success: false, templates: [], error: data?.error?.message || "Unable to fetch templates." };
  }
  return {
    success: true,
    templates: Array.isArray(data?.data)
      ? data.data.map((t: any) => {
          const comps = Array.isArray(t.components) ? t.components : [];
          const headerComp = comps.find((c: any) => c.type === "HEADER");
          const bodyComp = comps.find((c: any) => c.type === "BODY");
          const footerComp = comps.find((c: any) => c.type === "FOOTER");
          const buttonsComp = comps.find((c: any) => c.type === "BUTTONS");
          const firstBtn = Array.isArray(buttonsComp?.buttons)
            ? buttonsComp.buttons[0]
            : null;
          return {
            id: String(t.id),
            name: String(t.name),
            status: String(t.status),
            category: String(t.category),
            language: String(t.language),
            headerText: headerComp?.text ? String(headerComp.text) : null,
            bodyText: bodyComp?.text ? String(bodyComp.text) : null,
            footerText: footerComp?.text ? String(footerComp.text) : null,
            buttonText: firstBtn?.text ? String(firstBtn.text) : null,
            components: comps,
          };
        })
      : [],
  };
}

export async function sendManualWhatsAppTemplateAction(
  storeSlug: string,
  input: { toPhone: string; templateName: string; bodyParams: string[]; orderNumber?: string }
) {
  const store = await db.query.stores.findFirst({
    where: eq(stores.slug, storeSlug),
  });
  if (!store) return { success: false, error: "Store not found." };

  const result = await sendFast2SMSWhatsAppTemplate({
    storeId: store.id,
    toPhone: input.toPhone,
    templateName: input.templateName,
    bodyParams: input.bodyParams,
    buttonUrlSuffix: input.orderNumber || undefined,
    previewText: `Manual template (${input.templateName}): ${input.bodyParams.join(" | ")}`,
    orderNumber: input.orderNumber,
  });

  revalidatePath(`/${storeSlug}/dashboard/messages`);
  revalidatePath(`/${storeSlug}/dashboard/whatsapp`);
  return result;
}

export async function sendWhatsAppTextReplyAction(
  storeSlug: string,
  input: { toPhone: string; text: string }
) {
  const store = await db.query.stores.findFirst({
    where: eq(stores.slug, storeSlug),
    with: { settings: true },
  });
  if (!store?.settings?.fast2smsApiKey || !store?.settings?.whatsappPhoneNumberId) {
    return { success: false, error: "Fast2SMS WhatsApp credentials not configured." };
  }

  const apiKey = safeDecrypt(store.settings.fast2smsApiKey);
  const digits = input.toPhone.replace(/\D/g, "");
  if (!apiKey || digits.length < 10) {
    return { success: false, error: "Invalid Fast2SMS key or recipient phone." };
  }
  const to = `+91${digits.slice(-10)}`;

  const res = await fetch(
    `https://www.fast2sms.com/dev/whatsapp/v26.0/${store.settings.whatsappPhoneNumberId}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "text",
        text: { body: input.text.trim() },
      }),
    }
  );

  const data = await res.json().catch(() => ({}));
  const messageId = data?.messages?.[0]?.id || null;

  await db.insert(storeMessages).values({
    id: crypto.randomUUID(),
    storeId: store.id,
    channel: "whatsapp",
    direction: "outbound",
    fromAddress: store.settings.whatsappNumber || store.settings.whatsappPhoneNumberId,
    toAddress: to,
    subject: "Direct WhatsApp Reply",
    body: input.text.trim(),
    status: res.ok ? "sent" : "failed",
    externalId: messageId,
  });

  revalidatePath(`/${storeSlug}/dashboard/whatsapp`);
  if (!res.ok) {
    return {
      success: false,
      error: data?.error?.message || "Reply failed (freeform replies only work within 24h of a customer message; use a Template otherwise).",
    };
  }
  return { success: true };
}

export async function createFast2SMSTemplateAction(
  storeSlug: string,
  input: {
    name: string;
    category: "UTILITY" | "MARKETING";
    headerText?: string;
    bodyText: string;
    sampleValues: string[];
    footerText?: string;
    buttonText?: string;
    buttonUrl?: string;
    buttonExample?: string;
  }
) {
  const store = await db.query.stores.findFirst({
    where: eq(stores.slug, storeSlug),
    with: { settings: true },
  });
  if (!store?.settings?.fast2smsApiKey || !store?.settings?.whatsappWabaId) {
    return { success: false, error: "Fast2SMS WABA credentials not configured." };
  }
  const apiKey = safeDecrypt(store.settings.fast2smsApiKey);
  if (!apiKey) return { success: false, error: "Invalid Fast2SMS API key." };

  const components: Array<Record<string, unknown>> = [];
  if (input.headerText?.trim()) {
    components.push({ type: "HEADER", format: "TEXT", text: input.headerText.trim() });
  }
  const bodyComp: Record<string, unknown> = {
    type: "BODY",
    text: input.bodyText.trim(),
  };
  if (input.sampleValues.length > 0) {
    bodyComp.example = { body_text: [input.sampleValues] };
  }
  components.push(bodyComp);

  if (input.footerText?.trim()) {
    components.push({ type: "FOOTER", text: input.footerText.trim() });
  }
  if (input.buttonText?.trim() && input.buttonUrl?.trim()) {
    components.push({
      type: "BUTTONS",
      buttons: [
        {
          type: "URL",
          text: input.buttonText.trim(),
          url: input.buttonUrl.trim(),
          ...(input.buttonExample?.trim() ? { example: [input.buttonExample.trim()] } : {}),
        },
      ],
    });
  }

  const cleanName = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_");

  const res = await fetch(
    `https://www.fast2sms.com/dev/whatsapp/v26.0/${store.settings.whatsappWabaId}/message_templates`,
    {
      method: "POST",
      headers: {
        Authorization: apiKey,
        "Content-Type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({
        name: cleanName,
        language: "en",
        category: input.category,
        components,
      }),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.error) {
    return {
      success: false,
      error: data?.error?.error_user_msg || data?.error?.message || "Template submission failed.",
    };
  }
  return { success: true, id: data?.id, status: data?.status || "PENDING" };
}
