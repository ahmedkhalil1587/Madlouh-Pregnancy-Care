import { getD1 } from "@/db/raw";
import { clean, jsonError, requireAdmin } from "../../_shared";
import { emailLayout, escapeHtml, sendEmail } from "@/lib/mail";

type Target = { userId: string; email: string; displayName: string; role: "admin" | "doctor" | "patient"; status: string };

export async function GET() {
  if (!(await requireAdmin())) return jsonError("غير مصرح", 403);
  const result = await getD1().prepare(`SELECT u.auth_user_id as id, u.email, u.display_name as name, u.role, u.status, u.created_at as createdAt, u.last_login_at as lastLoginAt,
      (SELECT COUNT(*) FROM pregnancies WHERE doctor_user_id = u.auth_user_id) as doctorFiles,
      (SELECT COUNT(*) FROM pregnancies WHERE patient_user_id = u.auth_user_id) as linkedFiles
    FROM users u ORDER BY (u.status = 'pending') DESC, u.created_at DESC`).all();
  return Response.json({ users: result.results });
}

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) return jsonError("غير مصرح", 403);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const userId = clean(body.userId, 200).toLowerCase();
  const action = clean(body.action, 20);
  const db = getD1();
  const target = await db.prepare("SELECT auth_user_id as userId, email, display_name as displayName, role, status FROM users WHERE auth_user_id = ?").bind(userId).first<Target>();
  if (!target) return jsonError("المستخدم غير موجود", 404);
  const isSelf = target.userId === admin.userId;
  const audit = (detail = "") => db.prepare("INSERT INTO admin_audit (actor, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(admin.email, action, target.email, detail, new Date().toISOString()).run();

  switch (action) {
    case "approve": {
      if (target.status !== "pending") return jsonError("الطلب ليس قيد المراجعة");
      await db.prepare("UPDATE users SET status = 'active' WHERE auth_user_id = ?").bind(userId).run();
      await audit();
      await sendEmail({
        to: target.email,
        subject: "تمت الموافقة على حسابك - بكج متابعة الحمل",
        html: emailLayout("تمت الموافقة على حسابك", `<p>مرحبًا ${escapeHtml(target.displayName)}، يمكنك الآن تسجيل الدخول برمز يصلك على بريدك.</p>`),
      });
      return Response.json({ ok: true });
    }
    case "reject": {
      if (target.status !== "pending") return jsonError("الطلب ليس قيد المراجعة");
      await db.prepare("DELETE FROM users WHERE auth_user_id = ?").bind(userId).run();
      await audit();
      return Response.json({ ok: true });
    }
    case "suspend": {
      if (target.role === "admin" || isSelf) return jsonError("لا يمكن إيقاف حساب أدمن");
      await db.prepare("UPDATE users SET status = 'suspended', session_version = session_version + 1 WHERE auth_user_id = ?").bind(userId).run();
      await audit();
      return Response.json({ ok: true });
    }
    case "activate": {
      if (target.status !== "suspended") return jsonError("الحساب ليس موقوفًا");
      await db.prepare("UPDATE users SET status = 'active' WHERE auth_user_id = ?").bind(userId).run();
      await audit();
      return Response.json({ ok: true });
    }
    case "reset": {
      // لا توجد كلمة مرور في النظام (الدخول برمز OTP)، فإعادة التعيين تُنهي كل الجلسات وتمسح محاولات الرمز.
      await db.prepare("UPDATE users SET session_version = session_version + 1 WHERE auth_user_id = ?").bind(userId).run();
      await db.prepare("DELETE FROM otp_codes WHERE email = ?").bind(target.email).run();
      await audit();
      return Response.json({ ok: true });
    }
    default:
      return jsonError("إجراء غير معروف");
  }
}
