import { getD1 } from "@/db/raw";
import { clean, jsonError } from "../../_shared";
import { requestOtp } from "@/lib/otp-gateway";
import { isAdminEmail, isValidEmail, normalizeEmail, validateSignup } from "@/lib/policy";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const email = normalizeEmail(clean(body.email, 200));
  if (!isValidEmail(email)) return jsonError("اكتب بريدًا إلكترونيًا صحيحًا");
  const mode = body.mode === "signup" ? "signup" : "login";
  const user = await getD1().prepare("SELECT status FROM users WHERE auth_user_id = ?").bind(email).first<{ status: string }>();

  if (mode === "signup") {
    const check = validateSignup(body, email);
    if (!check.ok) return jsonError(check.error);
    if (user) return jsonError("يوجد حساب بهذا البريد، سجّل الدخول بدلًا من إنشاء حساب", 409);
  } else {
    if (!user && !isAdminEmail(email)) return jsonError("لا يوجد حساب بهذا البريد. أنشئ حسابًا جديدًا أولًا", 404);
    if (user?.status === "pending") return jsonError("طلب حسابك قيد مراجعة الإدارة. سيصلك بريد عند الموافقة", 403);
    if (user?.status === "suspended") return jsonError("الحساب موقوف. تواصل مع الإدارة", 403);
  }

  const result = await requestOtp(email);
  if (!result.ok) return jsonError(result.error, 429);
  return Response.json({ ok: true });
}
