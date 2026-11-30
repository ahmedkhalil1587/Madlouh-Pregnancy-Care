import { getD1 } from "@/db/raw";
import { clean, currentAppUser, jsonError } from "../_shared";

export async function POST(request: Request) {
  const { auth, app } = await currentAppUser();
  if (!auth || app?.role !== "patient") return jsonError("غير مصرح", 403);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const code = clean(body.code, 40).toUpperCase();
  if (!code) return jsonError("اكتب رمز الملف");
  const result = await getD1().prepare("UPDATE pregnancies SET patient_user_id = ? WHERE invite_code = ? AND (patient_user_id IS NULL OR patient_user_id = ?)")
    .bind(auth.userId, code, auth.userId).run();
  if (!result.meta.changes) return jsonError("الرمز غير صحيح أو مرتبط بحساب آخر. اطلب رمزًا جديدًا من طبيبتك", 404);
  return Response.json({ ok: true });
}
