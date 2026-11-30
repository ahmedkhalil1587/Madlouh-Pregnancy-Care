import { getD1 } from "@/db/raw";
import { emailLayout, sendEmail } from "@/lib/mail";

const OTP_TTL_SECONDS = 10 * 60; // 10 دقائق
const MAX_ATTEMPTS = 5;
const OTP_REQUEST_COOLDOWN_SECONDS = 60;

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generateCode(): string {
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return String(100000 + (buffer[0] % 900000));
}

// يرسل رمز تحقق من 6 أرقام إلى البريد. سياسة من يحق له الدخول تُطبَّق في مسارات الـ API قبل استدعاء هذه الدالة.
export async function requestOtp(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const db = getD1();
  const now = Math.floor(Date.now() / 1000);
  const existing = await db.prepare("SELECT created_at as createdAt FROM otp_codes WHERE email = ?").bind(email).first<{ createdAt: string }>();
  if (existing && now - Math.floor(new Date(existing.createdAt).getTime() / 1000) < OTP_REQUEST_COOLDOWN_SECONDS) {
    return { ok: false, error: "انتظر دقيقة قبل طلب رمز جديد" };
  }

  const code = generateCode();
  const codeHash = await sha256Hex(code);
  await db.prepare(
    "INSERT INTO otp_codes (email, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, 0, ?) " +
      "ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, created_at = excluded.created_at",
  ).bind(email, codeHash, now + OTP_TTL_SECONDS, new Date().toISOString()).run();

  const sent = await sendEmail({
    to: email,
    subject: "رمز الدخول - بكج متابعة الحمل",
    html: emailLayout("رمز الدخول الخاص بك", `<div style="font-size:32px;letter-spacing:8px;font-weight:bold;background:#f3f4f6;border-radius:12px;padding:16px 24px;display:inline-block">${code}</div>
      <p style="color:#6b7280;margin-top:16px">صالح لمدة 10 دقائق. إذا لم تطلب هذا الرمز تجاهل هذه الرسالة.</p>`),
  });
  if (!sent) return { ok: false, error: "تعذر إرسال رمز التحقق، حاول لاحقًا" };
  return { ok: true };
}

export async function verifyOtp(email: string, rawCode: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const code = rawCode.trim();
  if (!/^\d{6}$/.test(code)) return { ok: false, error: "رمز التحقق غير صحيح" };

  const db = getD1();
  const row = await db.prepare("SELECT code_hash as codeHash, expires_at as expiresAt, attempts FROM otp_codes WHERE email = ?")
    .bind(email).first<{ codeHash: string; expiresAt: number; attempts: number }>();
  if (!row) return { ok: false, error: "لا يوجد طلب تحقق نشط لهذا البريد" };
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, error: "تجاوزت عدد المحاولات المسموحة، اطلب رمزًا جديدًا" };
  if (row.expiresAt < Math.floor(Date.now() / 1000)) return { ok: false, error: "انتهت صلاحية الرمز، اطلب رمزًا جديدًا" };

  if ((await sha256Hex(code)) !== row.codeHash) {
    await db.prepare("UPDATE otp_codes SET attempts = attempts + 1 WHERE email = ?").bind(email).run();
    return { ok: false, error: "رمز التحقق غير صحيح" };
  }
  await db.prepare("DELETE FROM otp_codes WHERE email = ?").bind(email).run();
  return { ok: true };
}
