import { env } from "cloudflare:workers";

export const SESSION_COOKIE = "madlouh_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 يوم

function getSecret(): string {
  const secret = env.SESSION_SECRET;
  if (!secret || secret.length < 16) throw new Error("SESSION_SECRET غير مضبوط بشكل صحيح");
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64Url(value: string): Uint8Array {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/") + "=".repeat((4 - (value.length % 4)) % 4);
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(getSecret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data))));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// الجلسة: email.version.expiry.hmac — بدون حالة مخزّنة. رقم الإصدار (version) يُقارَن بقاعدة البيانات،
// فرفعه من لوحة الأدمن يُنهي كل جلسات المستخدم فورًا.
export async function createSessionCookieValue(email: string, version: number): Promise<string> {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `${toBase64Url(new TextEncoder().encode(email))}.${version}.${expiresAt}`;
  return `${payload}.${await hmac(payload)}`;
}

export async function verifySessionCookieValue(value: string | undefined | null): Promise<{ email: string; version: number } | null> {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 4) return null;
  const [encodedEmail, versionRaw, expiresAtRaw, signature] = parts;
  const expiresAt = Number(expiresAtRaw);
  const version = Number(versionRaw);
  if (!Number.isFinite(expiresAt) || !Number.isInteger(version) || expiresAt < Math.floor(Date.now() / 1000)) return null;
  if (!safeEqual(await hmac(`${encodedEmail}.${versionRaw}.${expiresAtRaw}`), signature)) return null;
  try {
    return { email: new TextDecoder().decode(fromBase64Url(encodedEmail)), version };
  } catch {
    return null;
  }
}

export function sessionCookieHeader(value: string): string {
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function clearSessionCookieHeader(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
