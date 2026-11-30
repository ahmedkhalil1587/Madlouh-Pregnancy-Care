import { getD1 } from "@/db/raw";
import { jsonError, requireAdmin } from "../../_shared";

export async function GET() {
  if (!(await requireAdmin())) return jsonError("غير مصرح", 403);
  const db = getD1();
  const [entries, audit] = await db.batch([
    db.prepare(`SELECT * FROM (
        SELECT 'visit' as kind, v.created_at as createdAt, v.visit_type as detail, v.visit_date as date, p.id as pregnancyId, p.patient_name as patientName, p.medical_record_number as mrn, v.created_by as author
          FROM visits v JOIN pregnancies p ON p.id = v.pregnancy_id
        UNION ALL
        SELECT 'lab', l.created_at, l.investigation, l.result_date, p.id, p.patient_name, p.medical_record_number, l.created_by
          FROM lab_results l JOIN pregnancies p ON p.id = l.pregnancy_id
        UNION ALL
        SELECT 'file', p.created_at, '', p.estimated_due_date, p.id, p.patient_name, p.medical_record_number, p.doctor_user_id FROM pregnancies p
      ) ORDER BY createdAt DESC LIMIT 200`),
    db.prepare("SELECT id, actor, action, target, detail, created_at as createdAt FROM admin_audit ORDER BY id DESC LIMIT 100"),
  ]);
  return Response.json({ entries: entries.results, audit: audit.results });
}
