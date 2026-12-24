import crypto from "crypto";
import { db } from "@/lib/db";
import { storeMessages, storeSettings, stores } from "@repo/db";
import { eq } from "drizzle-orm";
import { decrypt } from "@/lib/encryption";

export type OrderCommsEvent =
  | "order_placed"
  | "payment_captured"
  | "order_shipped"
  | "order_delivered";

export interface OrderCommsPayload {
  orderNumber: string;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  totalAmount: number | string;
  paymentMethod?: string | null;
  paymentRef?: string | null;
  shippingAddress?: string | null;
  items?: Array<{ name?: string; quantity?: number; price?: number | string }>;
}

function normalizeWhatsAppTo(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  const last10 = digits.slice(-10);
  return `+91${last10}`;
}

function safeDecrypt(val?: string | null): string | null {
  if (!val) return null;
  try {
    return decrypt(val);
  } catch {
    return val;
  }
}

export async function sendStoreEmail(params: {
  storeId: string;
  to: string | string[];
  subject: string;
  html: string;
  textBody: string;
  orderNumber?: string;
  bcc?: string | string[];
}) {
  const settings = await db.query.storeSettings.findFirst({
    where: eq(storeSettings.storeId, params.storeId),
  });
  const store = await db.query.stores.findFirst({
    where: eq(stores.id, params.storeId),
  });

  const apiKey = safeDecrypt(settings?.resendApiKey) || process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { success: false, error: "Resend API key not configured." };
  }

  const fromEmail = settings?.customFromEmail || "notifications@ninthwave.in";
  const fromName = settings?.customFromName || store?.name || "Store Updates";
  const from = `${fromName} <${fromEmail}>`;
  const replyTo = settings?.customReplyToEmail || settings?.customFromEmail || undefined;

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: Array.isArray(params.to) ? params.to : [params.to],
      subject: params.subject,
      html: params.html,
      ...(replyTo ? { reply_to: replyTo } : {}),
      ...(params.bcc ? { bcc: Array.isArray(params.bcc) ? params.bcc : [params.bcc] } : {}),
    }),
  });

  const data = await res.json().catch(() => ({}));
  const toLabel = Array.isArray(params.to) ? params.to.join(", ") : params.to;

  await db
    .insert(storeMessages)
    .values({
      id: crypto.randomUUID(),
      storeId: params.storeId,
      channel: "email",
      direction: "outbound",
      fromAddress: fromEmail,
      toAddress: toLabel,
      subject: params.subject,
      body: params.textBody,
      htmlBody: params.html,
      status: res.ok ? "sent" : "failed",
      externalId: data?.id || null,
      orderNumber: params.orderNumber || null,
    })
    .catch((err) => console.error("Failed to log outbound email:", err));

  if (!res.ok) {
    return { success: false, error: data?.message || "Failed to send email" };
  }
  return { success: true, id: data?.id };
}

export async function sendFast2SMSWhatsAppTemplate(params: {
  storeId: string;
  toPhone: string;
  templateName: string;
  bodyParams: string[];
  buttonUrlSuffix?: string;
  buttonUrlSuffixes?: string[];
  previewText: string;
  orderNumber?: string;
}) {
  const settings = await db.query.storeSettings.findFirst({
    where: eq(storeSettings.storeId, params.storeId),
  });
  if (!settings || settings.whatsappProvider !== "fast2sms") {
    return { success: false, error: "Fast2SMS WhatsApp is not enabled." };
  }

  const apiKey = safeDecrypt(settings.fast2smsApiKey);
  const phoneNumberId = settings.whatsappPhoneNumberId;
  const to = normalizeWhatsAppTo(params.toPhone);

  if (!apiKey || !phoneNumberId || !to) {
    return { success: false, error: "Missing Fast2SMS credentials or valid recipient phone." };
  }

  const components: Array<Record<string, unknown>> = [
    {
      type: "body",
      parameters: params.bodyParams.map((text) => ({ type: "text", text: String(text) })),
    },
  ];

  const suffixes = params.buttonUrlSuffixes?.length
    ? params.buttonUrlSuffixes
    : params.buttonUrlSuffix
      ? [params.buttonUrlSuffix]
      : [];

  suffixes.forEach((suffix, idx) => {
    components.push({
      type: "button",
      sub_type: "url",
      index: String(idx),
      parameters: [{ type: "text", text: suffix }],
    });
  });

  const res = await fetch(
    `https://www.fast2sms.com/dev/whatsapp/v26.0/${phoneNumberId}/messages`,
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
        type: "template",
        template: {
          name: params.templateName,
          language: { code: "en" },
          components,
        },
      }),
    }
  );

  const data = await res.json().catch(() => ({}));
  const messageId = data?.messages?.[0]?.id || null;

  await db
    .insert(storeMessages)
    .values({
      id: crypto.randomUUID(),
      storeId: params.storeId,
      channel: "whatsapp",
      direction: "outbound",
      fromAddress: settings.whatsappNumber || phoneNumberId,
      toAddress: to,
      subject: `Template: ${params.templateName}`,
      body: params.previewText,
      status: res.ok ? "sent" : "failed",
      externalId: messageId,
      orderNumber: params.orderNumber || null,
    })
    .catch((err) => console.error("Failed to log outbound WhatsApp:", err));

  if (!res.ok) {
    return { success: false, error: data?.error?.message || "WhatsApp send failed" };
  }
  return { success: true, id: messageId };
}

function buildOrderEmailHtml(params: {
  brandName: string;
  supportEmail: string;
  title: string;
  intro: string;
  payload: OrderCommsPayload;
}) {
  const { brandName, supportEmail, title, intro, payload } = params;
  const rows = (payload.items || [])
    .map(
      (it) => `
      <tr>
        <td style="padding:8px 0;border-bottom:1px solid #eee;font-size:14px;color:#2B1B17;">${it.name || "Gift Item"} × ${it.quantity || 1}</td>
        <td style="padding:8px 0;border-bottom:1px solid #eee;font-size:14px;color:#2B1B17;text-align:right;">₹${Number(it.price || 0).toLocaleString("en-IN")}</td>
      </tr>`
    )
    .join("");

  return `
  <div style="font-family:Arial,sans-serif;background:#FFF8F4;padding:24px;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e8dcd5;">
      <div style="background:#132442;padding:20px 24px;color:#ffffff;">
        <h1 style="margin:0;font-size:20px;letter-spacing:1.5px;">${brandName}</h1>
        <p style="margin:4px 0 0;font-size:12px;color:#F0CFC0;">Gifts • Prints • More</p>
      </div>
      <div style="padding:24px;">
        <h2 style="margin:0 0 8px;color:#2B1B17;font-size:18px;">${title}</h2>
        <p style="margin:0 0 16px;color:#5a463f;font-size:14px;line-height:1.5;">${intro}</p>
        <div style="background:#FAF5F0;border-radius:12px;padding:14px 16px;margin-bottom:16px;font-size:13px;color:#2B1B17;">
          <div><strong>Order ID:</strong> ${payload.orderNumber}</div>
          <div><strong>Total Amount:</strong> ₹${Number(payload.totalAmount || 0).toLocaleString("en-IN")}</div>
          ${payload.paymentMethod ? `<div><strong>Payment Mode:</strong> ${payload.paymentMethod}</div>` : ""}
          ${payload.paymentRef ? `<div><strong>Payment Ref:</strong> ${payload.paymentRef}</div>` : ""}
          ${payload.shippingAddress ? `<div style="margin-top:6px;"><strong>Delivery:</strong> ${payload.shippingAddress}</div>` : ""}
        </div>
        ${rows ? `<table style="width:100%;border-collapse:collapse;margin-bottom:18px;">${rows}</table>` : ""}
        <a href="https://www.presentique.in/order-confirmation/${payload.orderNumber}" style="display:inline-block;background:#5B1424;color:#ffffff;text-decoration:none;padding:11px 20px;border-radius:999px;font-size:13px;font-weight:600;">View Order &amp; Receipt</a>
        <p style="margin:20px 0 0;font-size:12px;color:#6B534B;">Need help? Reply to this email or write to <a href="mailto:${supportEmail}" style="color:#5B1424;">${supportEmail}</a>.</p>
      </div>
    </div>
  </div>`;
}

export async function dispatchOrderLifecycleComms(
  storeId: string,
  event: OrderCommsEvent,
  payload: OrderCommsPayload
) {
  const settings = await db.query.storeSettings.findFirst({
    where: eq(storeSettings.storeId, storeId),
  });
  if (!settings) return;

  const brandName = settings.customFromName || "PRESENTIQUE";
  const supportEmail = settings.customReplyToEmail || "support@presentique.in";
  const amountStr = String(Math.round(Number(payload.totalAmount || 0)));

  let subject = `Order ${payload.orderNumber} Update — ${brandName}`;
  let title = "Order Update";
  let intro = `Hi ${payload.customerName}, here is an update on your order ${payload.orderNumber}.`;
  let templateName = "presentique_order_confirmed_v2";
  let bodyParams: string[] = [payload.customerName || "Customer", payload.orderNumber];
  let buttonUrlSuffixes: string[] = [payload.orderNumber];

  if (event === "order_placed") {
    subject = `Order Confirmed (${payload.orderNumber}) — ${brandName}`;
    title = "Thank you for your gift order!";
    intro = `Hi ${payload.customerName}, we have received your order ${payload.orderNumber} and our studio is preparing it with care.`;
    templateName = "presentique_order_confirmed_v2";
    bodyParams = [
      payload.customerName || "Customer",
      payload.orderNumber,
      amountStr,
      payload.paymentMethod || "ONLINE",
    ];
    buttonUrlSuffixes = [payload.orderNumber, `${payload.orderNumber}?print=1`];
  } else if (event === "payment_captured") {
    subject = `Payment Receipt for ${payload.orderNumber} — ${brandName}`;
    title = "Payment Confirmed";
    intro = `Hi ${payload.customerName}, we have received your payment of ₹${amountStr} for order ${payload.orderNumber}.`;
    templateName = "presentique_payment_receipt_v2";
    bodyParams = [
      payload.customerName || "Customer",
      amountStr,
      payload.orderNumber,
      payload.paymentRef || payload.orderNumber,
    ];
    buttonUrlSuffixes = [`${payload.orderNumber}?print=1`, payload.orderNumber];
  } else if (event === "order_shipped") {
    subject = `Your Gift Has Been Dispatched (${payload.orderNumber}) — ${brandName}`;
    title = "Your order is on the way!";
    intro = `Hi ${payload.customerName}, your PRESENTIQUE order ${payload.orderNumber} has been dispatched.`;
    templateName = "presentique_order_dispatched_v2";
    bodyParams = [payload.customerName || "Customer", payload.orderNumber];
    buttonUrlSuffixes = [payload.orderNumber];
  } else if (event === "order_delivered") {
    subject = `Order Delivered (${payload.orderNumber}) — ${brandName}`;
    title = "Your gift has been delivered!";
    intro = `Hi ${payload.customerName}, your PRESENTIQUE order ${payload.orderNumber} has been delivered. We hope it brought happiness!`;
    templateName = "presentique_order_delivered_v2";
    bodyParams = [payload.customerName || "Customer", payload.orderNumber];
    buttonUrlSuffixes = [`${payload.orderNumber}?print=1`];
  }

  const jobs: Promise<unknown>[] = [];

  if (settings.customFromEmail && payload.customerEmail) {
    jobs.push(
      sendStoreEmail({
        storeId,
        to: payload.customerEmail,
        bcc: settings.customReplyToEmail || undefined,
        subject,
        html: buildOrderEmailHtml({ brandName, supportEmail, title, intro, payload }),
        textBody: intro,
        orderNumber: payload.orderNumber,
      })
    );
  }

  if (settings.whatsappProvider === "fast2sms" && payload.customerPhone) {
    jobs.push(
      sendFast2SMSWhatsAppTemplate({
        storeId,
        toPhone: payload.customerPhone,
        templateName,
        bodyParams,
        buttonUrlSuffixes,
        previewText: intro,
        orderNumber: payload.orderNumber,
      })
    );
  }

  await Promise.allSettled(jobs);
}
