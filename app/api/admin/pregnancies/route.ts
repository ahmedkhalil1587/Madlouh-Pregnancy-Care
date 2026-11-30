import { getD1 } from "@/db/raw";
import { clean, intValue, jsonError, requireAdmin } from "../../_shared";

function inviteCode() { return crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase(); }

export async function GET() {
  if (!(await requireAdmin())) return jsonError("غير مصرح", 403);
  const result = await getD1().prepare(`SELECT p.id, p.patient_name as patientName, p.medical_record_number as mrn, p.age, p.nationality,
      p.doctor_user_id as doctorUserId, COALESCE(u.display_name, p.doctor_name) as doctorName, p.pregnancy_risk as risk,
      p.last_menstrual_period as lmp, p.estimated_due_date as edd, p.created_at as createdAt, p.patient_user_id as patientUserId,
      (SELECT COUNT(*) FROM visits v WHERE v.pregnancy_id = p.id AND v.visit_type = 'monthly') as monthlyVisits,
      (SELECT COUNT(*) FROM visits v WHERE v.pregnancy_id = p.id AND v.visit_type = 'emergency') as emergencyVisits,
      (SELECT COUNT(*) FROM lab_results l WHERE l.pregnancy_id = p.id) as labs,
      (SELECT MAX(visit_date) FROM visits v WHERE v.pregnancy_id = p.id) as lastVisit
    FROM pregnancies p LEFT JOIN users u ON u.auth_user_id = p.doctor_user_id ORDER BY p.created_at DESC`).all();
  return Response.json({ pregnancies: result.results });
}

export async function POST(request: Request) {
  const admin = await requireAdmin();
  if (!admin) return jsonError("غير مصرح", 403);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const db = getD1();
  const pregnancyId = intValue(body.pregnancyId);
  const action = clean(body.action, 30);
  const file = await db.prepare("SELECT id, medical_record_number as mrn FROM pregnancies WHERE id = ?").bind(pregnancyId).first<{ id: number; mrn: string }>();
  if (!file) return jsonError("الملف غير موجود", 404);
  const audit = (detail: string) => db.prepare("INSERT INTO admin_audit (actor, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(admin.email, action, `ملف ${file.mrn}`, detail, new Date().toISOString()).run();

  if (action === "reassign") {
    const doctorId = clean(body.doctorUserId, 200).toLowerCase();
    const doctor = await db.prepare("SELECT auth_user_id as id, display_name as name FROM users WHERE auth_user_id = ? AND role = 'doctor' AND status = 'active'")
      .bind(doctorId).first<{ id: string; name: string }>();
    if (!doctor) return jsonError("اختر طبيبًا مفعّلًا");
    await db.prepare("UPDATE pregnancies SET doctor_user_id = ?, doctor_name = ? WHERE id = ?").bind(doctor.id, doctor.name, pregnancyId).run();
    await audit(`نقل إلى ${doctor.id}`);
    return Response.json({ ok: true });
  }
  if (action === "regenerate_invite") {
    await db.prepare("UPDATE pregnancies SET invite_code = ?, patient_user_id = NULL WHERE id = ?").bind(inviteCode(), pregnancyId).run();
    await audit("إلغاء ربط المريضة وإصدار رمز جديد");
    return Response.json({ ok: true });
  }
  return jsonError("إجراء غير معروف");
}
