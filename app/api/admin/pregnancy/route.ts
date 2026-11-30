import { getD1 } from "@/db/raw";
import { intValue, jsonError, requireAdmin } from "../../_shared";
import { loadProgress, loadVisitServices } from "@/lib/packages";
import { loadAttachments } from "@/lib/attachments";
import { labFields, pregnancyFields, visitFields } from "@/lib/fields";

export async function GET(request: Request) {
  if (!(await requireAdmin())) return jsonError("غير مصرح", 403);
  const id = intValue(new URL(request.url).searchParams.get("id"));
  const db = getD1();
  const pregnancy = await db.prepare(`SELECT ${pregnancyFields}, mobile, invite_code as inviteCode, patient_user_id as patientUserId, doctor_user_id as doctorUserId FROM pregnancies WHERE id = ?`).bind(id).first();
  if (!pregnancy) return jsonError("الملف غير موجود", 404);
  const visits = (await db.prepare(`SELECT ${visitFields} FROM visits WHERE pregnancy_id = ? ORDER BY visit_date DESC, id DESC`).bind(id).all()).results;
  const labs = (await db.prepare(`SELECT ${labFields} FROM lab_results WHERE pregnancy_id = ? ORDER BY result_date DESC, id DESC`).bind(id).all()).results;
  const progress = (await loadProgress([id]))[id] || null;
  const svc = await loadVisitServices((visits as { id: number }[]).map((v) => v.id));
  return Response.json({ pregnancy, visits: (visits as { id: number }[]).map((v) => ({ ...v, services: svc[v.id] || [] })), labs, progress, attachments: await loadAttachments([id]) });
}
