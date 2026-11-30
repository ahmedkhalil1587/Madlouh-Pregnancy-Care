import { getD1 } from "@/db/raw";
import { clean, jsonError } from "../../_shared";
import { verifyOtp } from "@/lib/otp-gateway";
import { adminEmails, isAdminEmail, isValidEmail, normalizeEmail, validateSignup } from "@/lib/policy";
import { createSessionCookieValue, sessionCookieHeader } from "@/lib/session";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/mail";

type UserRow = { userId: string; role: "admin" | "doctor" | "patient"; status: string; version: number };
const userQuery = "SELECT auth_user_id as userId, role, status, session_version as version FROM users WHERE auth_user_id = ?";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const email = normalizeEmail(clean(body.email, 200));
  const code = clean(body.code, 10);
  const mode = body.mode === "signup" ? "signup" : "login";
  if (!isValidEmail(email) || !code) return jsonError("البريد ورمز التحقق مطلوبان");

  // نتحقق من بيانات التسجيل قبل استهلاك الرمز حتى لا يضيع على خطأ في الإدخال.
  const signup = mode === "signup" ? validateSignup(body, email) : null;
  if (signup && !signup.ok) return jsonError(signup.error);

  const verified = await verifyOtp(email, code);
  if (!verified.ok) return jsonError(verified.error, 401);

  const db = getD1();
  const now = new Date().toISOString();
  let user = await db.prepare(userQuery).bind(email).first<UserRow>();

  if (signup && signup.ok) {
    if (user) return jsonError("يوجد حساب بهذا البريد، سجّل الدخول", 409);
    const { accountType, fullName } = signup.value;
    const status = accountType === "doctor" ? "pending" : "active";
    await db.prepare("INSERT INTO users (auth_user_id, email, display_name, role, status, session_version, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)")
      .bind(email, email, fullName, accountType, status, now).run();
    if (accountType === "doctor") {
      await Promise.all(adminEmails().map((to) => sendEmail({
        to,
        subject: "طلب حساب طبيب جديد - بكج متابعة الحمل",
        html: emailLayout("طلب حساب طبيب جديد", `<p>${escapeHtml(fullName)}<br/><span dir="ltr">${escapeHtml(email)}</span></p><p style="color:#6b7280">افتح لوحة الإدارة ← المستخدمون للموافقة على الطلب.</p>`),
      })));
      return Response.json({ ok: true, pending: true });
    }
    user = await db.prepare(userQuery).bind(email).first<UserRow>();
  } else {
    if (!user && isAdminEmail(email)) {
      await db.prepare("INSERT INTO users (auth_user_id, email, display_name, role, status, session_version, created_at) VALUES (?, ?, ?, 'admin', 'active', 0, ?)")
        .bind(email, email, email.split("@")[0], now).run();
    } else if (user && isAdminEmail(email) && (user.role !== "admin" || user.status !== "active")) {
      await db.prepare("UPDATE users SET role = 'admin', status = 'active' WHERE auth_user_id = ?").bind(email).run();
    }
    user = await db.prepare(userQuery).bind(email).first<UserRow>();
    if (!user) return jsonError("لا يوجد حساب بهذا البريد", 404);
    if (user.status === "pending") return Response.json({ ok: true, pending: true });
    if (user.status !== "active") return jsonError("الحساب موقوف. تواصل مع الإدارة", 403);
  }

  if (!user) return jsonError("تعذر إنشاء الحساب", 500);
  await db.prepare("UPDATE users SET last_login_at = ? WHERE auth_user_id = ?").bind(now, email).run();
  const cookieValue = await createSessionCookieValue(email, user.version);
  return new Response(JSON.stringify({ ok: true, role: user.role }), {
    status: 200,
    headers: { "Content-Type": "application/json", "Set-Cookie": sessionCookieHeader(cookieValue) },
  });
}
