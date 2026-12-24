const TOKEN_VERSION = 1;

export interface SuperAdminTokenPayload {
  v: number;
  sub: string;
  email: string;
  name: string;
  role: "super_admin";
  iat: number;
  exp: number;
}

function getSigningSecret(): string {
  const secret =
    process.env.SUPER_ADMIN_SESSION_SECRET ||
    process.env.ENCRYPTION_KEY;

  if (!secret || secret.length < 16) {
    throw new Error(
      "SUPER_ADMIN_SESSION_SECRET (or ENCRYPTION_KEY) must be configured with at least 16 characters."
    );
  }
  return `${secret}:vanij-super-admin-v1`;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getHmacKey(secret: string, usage: "sign" | "verify"): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    [usage]
  );
}

export async function signSuperAdminToken(
  user: { id: string; email: string; name: string },
  ttlSeconds = 60 * 60 * 12 // 12 hours
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: SuperAdminTokenPayload = {
    v: TOKEN_VERSION,
    sub: user.id,
    email: user.email,
    name: user.name,
    role: "super_admin",
    iat: now,
    exp: now + ttlSeconds,
  };

  const enc = new TextEncoder();
  const payloadB64 = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await getHmacKey(getSigningSecret(), "sign");
  const signature = await crypto.subtle.sign("HMAC", key, enc.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(signature));

  return `${payloadB64}.${sigB64}`;
}

export async function verifySuperAdminToken(
  token: string | undefined | null
): Promise<SuperAdminTokenPayload | null> {
  if (!token || typeof token !== "string") return null;

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [payloadB64, sigB64] = parts;

  try {
    const enc = new TextEncoder();
    const key = await getHmacKey(getSigningSecret(), "verify");
    const sigBytes = fromBase64Url(sigB64);
    const sigBuffer = new ArrayBuffer(sigBytes.byteLength);
    new Uint8Array(sigBuffer).set(sigBytes);

    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBuffer,
      enc.encode(payloadB64)
    );

    if (!isValid) return null;

    const payloadJson = new TextDecoder().decode(fromBase64Url(payloadB64));
    const payload = JSON.parse(payloadJson) as SuperAdminTokenPayload;

    if (
      payload.v !== TOKEN_VERSION ||
      payload.role !== "super_admin" ||
      !payload.sub ||
      !payload.email ||
      typeof payload.exp !== "number"
    ) {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (payload.exp <= now) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export const SUPER_ADMIN_COOKIE_NAME = "vanij_super_admin_session";
