export interface StoreHandoverWhatsAppOptions {
  toPhone: string;
  clientName: string;
  storeName: string;
  liveStoreUrl: string;
  adminPortalSuffix: string;
  headerImageUrl?: string;
}

const DEFAULT_HEADER_IMAGE_URL =
  "https://juip68hrv7.ufs.sh/f/rbcDy8QRznHhYkVlwbn7jNqR1Dek5wYWI98FLUM0ZlKoCsBV";

function normalizeRecipientPhone(rawPhone?: string | null): string | null {
  if (!rawPhone) return null;
  const trimmed = rawPhone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 10) return null;
  if (trimmed.startsWith("+")) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

/**
 * Sends the approved `store_live_handover` WhatsApp utility template
 * from the Vanij Official Fast2SMS account.
 */
export async function sendStoreHandoverWhatsApp(params: StoreHandoverWhatsAppOptions) {
  const apiKey = process.env.VANIJ_FAST2SMS_API_KEY?.trim();
  const phoneNumberId = process.env.VANIJ_WHATSAPP_PHONE_NUMBER_ID?.trim();

  if (!apiKey || !phoneNumberId) {
    return {
      success: false,
      error: "Vanij Fast2SMS WhatsApp credentials are not configured in .env.",
    };
  }

  const to = normalizeRecipientPhone(params.toPhone);
  if (!to) {
    return {
      success: false,
      error: "Please enter a valid 10-digit mobile number or international number with country code.",
    };
  }

  const headerImage =
    params.headerImageUrl?.trim() ||
    process.env.VANIJ_HANDOVER_HEADER_IMAGE_URL?.trim() ||
    DEFAULT_HEADER_IMAGE_URL;

  const cleanSuffix = params.adminPortalSuffix.trim().replace(/^\/+/, "");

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
          name: "store_live_handover",
          language: { code: "en" },
          components: [
            {
              type: "header",
              parameters: [
                {
                  type: "image",
                  image: { link: headerImage },
                },
              ],
            },
            {
              type: "body",
              parameters: [
                { type: "text", text: params.clientName.trim() || "Partner" },
                { type: "text", text: params.storeName.trim() },
                { type: "text", text: params.liveStoreUrl.trim() },
              ],
            },
            {
              type: "button",
              sub_type: "url",
              index: "0",
              parameters: [{ type: "text", text: cleanSuffix }],
            },
          ],
        },
      }),
    }
  );

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.status === false) {
    return {
      success: false,
      error:
        data?.error?.message ||
        data?.message ||
        `Fast2SMS returned HTTP ${res.status}`,
    };
  }

  return {
    success: true,
    id: data?.messages?.[0]?.id || null,
    to,
  };
}
