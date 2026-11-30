import { env } from "cloudflare:workers";

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidEmail(value: string): boolean {
  return value.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

export function adminEmails(): string[] {
  return (env.ADMIN_EMAILS || "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
}

export function isAdminEmail(email: string): boolean {
  return adminEmails().includes(email);
}

export function doctorDomain(): string {
  return (env.ALLOWED_DOCTOR_EMAIL_DOMAIN || "madlouh.com.sa").toLowerCase();
}

export function isDoctorEmail(email: string): boolean {
  return email.endsWith(`@${doctorDomain()}`);
}

export type SignupInput = { accountType: "doctor" | "patient"; fullName: string };

export function validateSignup(body: Record<string, unknown>, email: string): { ok: true; value: SignupInput } | { ok: false; error: string } {
  const accountType = body.accountType === "doctor" ? "doctor" : body.accountType === "patient" ? "patient" : null;
  if (!accountType) return { ok: false, error: "اختر نوع الحساب" };
  const fullName = typeof body.fullName === "string" ? body.fullName.trim().slice(0, 100) : "";
  if (fullName.length < 3) return { ok: false, error: "اكتب الاسم الكامل" };
  if (isAdminEmail(email)) return { ok: false, error: "هذا البريد مخصص للإدارة، استخدم تسجيل الدخول" };
  if (accountType === "doctor" && !isDoctorEmail(email)) return { ok: false, error: `حساب الطبيب يتطلب بريدًا ينتهي بـ @${doctorDomain()}` };
  return { ok: true, value: { accountType, fullName } };
}
