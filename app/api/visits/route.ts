import { getD1 } from "@/db/raw";
import { VISIT_SERVICE, loadProgress } from "@/lib/packages";
import { currentAppUser, jsonError, clean, intValue } from "../_shared";
export async function POST(request: Request) {
  const { auth, app } = await currentAppUser();
  if (!auth || app?.role !== "doctor") return jsonError("غير مصرح", 403);
  const b = await request.json() as Record<string, unknown>;
  const pregnancyId = intValue(b.pregnancyId);
  const owns = await getD1().prepare("SELECT id, last_menstrual_period as lmp FROM pregnancies WHERE id = ? AND doctor_user_id = ?")
    .bind(pregnancyId, auth.userId).first<{ id: number; lmp: string }>();
  if (!owns) return jsonError("ملف الحمل غير موجود", 404);
  const type = b.visitType === "emergency" ? "emergency" : "monthly";
  if (!clean(b.visitDate)) return jsonError("تاريخ الزيارة مطلوب");
  const countRow = await getD1().prepare("SELECT COUNT(*) as total FROM visits WHERE pregnancy_id = ? AND visit_type = 'monthly'")
    .bind(pregnancyId).first<{ total: number }>();
  const visitNumber = type === "monthly" ? Number(countRow?.total || 0) + 1 : 0;
  const progress = (await loadProgress([pregnancyId]))[pregnancyId];
  const limit = progress?.visitsTotal || 10;
  if (type === "monthly" && visitNumber > limit) return jsonError(progress ? `اكتملت زيارات ${progress.nameAr} (${limit}). حوّلي المريضة لباقة أعلى لإضافة زيارات` : "اكتملت زيارات المتابعة العشر لهذا الملف", 409);
  // الخدمات المقدّمة في هذه الزيارة (زيارة الأخصائي تُحسب تلقائيًا)
  const services: string[] = [];
  if (type === "monthly" && progress) {
    const asked = Array.isArray(b.services) ? (b.services as unknown[]).map(String) : [];
    for (const code of new Set(asked)) {
      if (code === VISIT_SERVICE) continue;
      const item = progress.items.find((i) => i.serviceCode === code);
      if (!item) return jsonError("خدمة غير موجودة في باقة المريضة");
      if (item.used >= item.qty) return jsonError(`استُنفدت كمية «${item.name}» في الباقة`, 409);
      services.push(code);
    }
  }
  const visitTime = new Date(`${clean(b.visitDate, 20)}T12:00:00`).getTime();
  const lmpTime = new Date(`${owns.lmp}T12:00:00`).getTime();
  const gestationalWeek = Number.isFinite(visitTime - lmpTime) ? Math.max(1, Math.min(42, Math.floor((visitTime - lmpTime) / 604800000) + 1)) : 1;
  const eddUs = clean(b.eddUltrasound, 20) || null;
  const db = getD1();
  const insertVisit = db.prepare(`INSERT INTO visits (pregnancy_id, visit_type, visit_date, gestational_week, visit_number, b_value, weight_kg, blood_pressure,
    pulse, temperature, symptoms, fetal_heart_rate, fetal_movement, fundal_height_cm, fetal_presentation, ultrasound_summary,
    lab_results, assessment, plan, medications, emergency_reason, emergency_outcome, next_visit_date, edd_ultrasound, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(pregnancyId, type, clean(b.visitDate, 20), gestationalWeek, visitNumber, clean(b.bValue, 100), clean(b.weightKg, 20), clean(b.bloodPressure, 20),
      null, "", clean(b.complaint), null, "", "", "", "", clean(b.investigation, 5000), clean(b.examination), "",
      clean(b.treatment), clean(b.emergencyReason),
      clean(b.emergencyOutcome), clean(b.nextVisitDate, 20) || null, eddUs, auth.userId, new Date().toISOString());
  // حفظ الزيارة وخدماتها وموعد الولادة بالسونار معًا
  const saved = await insertVisit.run();
  const visitId = Number(saved.meta.last_row_id);
  const after = services.map((code) => db.prepare("INSERT INTO visit_services (visit_id, service_code) VALUES (?, ?)").bind(visitId, code));
  if (eddUs) after.push(db.prepare("UPDATE pregnancies SET edd_ultrasound = ? WHERE id = ?").bind(eddUs, pregnancyId));
  if (after.length) await db.batch(after);
  return Response.json({ ok: true, locked: true, visitId });
}
