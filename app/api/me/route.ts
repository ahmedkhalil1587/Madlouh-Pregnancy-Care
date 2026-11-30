import { getD1 } from "@/db/raw";
import { currentAppUser, jsonError } from "../_shared";
import { loadPackageCatalog, loadProgress, loadVisitServices } from "@/lib/packages";
import { loadAttachments } from "@/lib/attachments";
import { labFields, pregnancyFields, visitFields } from "@/lib/fields";

export async function GET() {
  const { auth, app } = await currentAppUser();
  if (!auth || !app) return jsonError("يلزم تسجيل الدخول", 401);
  if (app.role === "admin") return Response.json({ user: app });
  const db = getD1();
  const isDoctor = app.role === "doctor";
  const extra = isDoctor ? ", mobile, invite_code as inviteCode, patient_user_id as patientUserId" : "";
  const column = isDoctor ? "doctor_user_id" : "patient_user_id";
  const pregnancyResult = await db.prepare(`SELECT ${pregnancyFields}${extra} FROM pregnancies WHERE ${column} = ? ORDER BY created_at DESC`).bind(auth.userId).all();
  const pregnancies = pregnancyResult.results as { id: number }[];
  let visits: unknown[] = [];
  let labs: unknown[] = [];
  if (pregnancies.length) {
    const ids = pregnancies.map((p) => p.id);
    const placeholders = ids.map(() => "?").join(",");
    visits = (await db.prepare(`SELECT ${visitFields} FROM visits WHERE pregnancy_id IN (${placeholders}) ORDER BY visit_date DESC, id DESC`).bind(...ids).all()).results;
    labs = (await db.prepare(`SELECT ${labFields} FROM lab_results WHERE pregnancy_id IN (${placeholders}) ORDER BY result_date DESC, id DESC`).bind(...ids).all()).results;
  }
  const progress = await loadProgress(pregnancies.map((p) => p.id));
  const svc = await loadVisitServices((visits as { id: number }[]).map((v) => v.id));
  visits = (visits as { id: number }[]).map((v) => ({ ...v, services: svc[v.id] || [] }));
  const attachments = await loadAttachments(pregnancies.map((p) => p.id));
  return Response.json({ user: app, pregnancies, visits, labs, progress, attachments, packages: isDoctor ? await loadPackageCatalog() : undefined });
}
