import { env } from "cloudflare:workers";
import { getD1 } from "@/db/raw";
import { investigations } from "@/lib/investigations";
import { MAX_FILES_PER_UPLOAD, MAX_FILE_BYTES, loadAttachments, sniffType } from "@/lib/attachments";
import { loadProgress } from "@/lib/packages";
import { testInPackage } from "@/lib/investigations";
import { currentAppUser, clean, intValue, jsonError } from "../_shared";

/** رفع ملفات (تحاليل) على ملف حمل — للطبيبة المسؤولة فقط. الملفات لا تُحذف ولا تُستبدل. */
export async function POST(request: Request) {
  const { auth, app } = await currentAppUser();
  if (!auth || app?.role !== "doctor") return jsonError("غير مصرح", 403);
  if (!env.BUCKET) return jsonError("تخزين الملفات غير مفعّل بعد على الخادم", 503);
  const form = await request.formData();
  const pregnancyId = intValue(form.get("pregnancyId"));
  const visitId = intValue(form.get("visitId")) || null;
  const db = getD1();
  const owns = await db.prepare("SELECT id FROM pregnancies WHERE id = ? AND doctor_user_id = ?").bind(pregnancyId, auth.userId).first();
  if (!owns) return jsonError("ملف الحمل غير موجود", 404);
  if (visitId && !(await db.prepare("SELECT id FROM visits WHERE id = ? AND pregnancy_id = ?").bind(visitId, pregnancyId).first())) return jsonError("الزيارة غير موجودة", 404);
  const known = new Set<string>(investigations.map(([en]) => en));
  const tests = [...new Set(form.getAll("tests").map(String).filter((t) => known.has(t)))];
  const rawDate = clean(form.get("resultDate"), 20);
  const resultDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null;
  const files = form.getAll("files").filter((f): f is File => typeof f !== "string" && f.size > 0);
  if (!files.length) return jsonError("اختاري ملفًا للرفع");
  if (!tests.length) return jsonError("اختاري التحاليل التي تمت في هذا الملف");
  // كل تحليل يُدخل مرة واحدة فقط، ويجب أن يكون ضمن باقة المريضة
  const done = new Set((await loadAttachments([pregnancyId])).flatMap((a) => a.tests));
  const progress = (await loadProgress([pregnancyId]))[pregnancyId];
  for (const t of tests) {
    if (done.has(t)) return jsonError(`التحليل «${t}» أُدخل من قبل ولا يمكن إدخاله مرة أخرى`, 409);
    if (progress && !testInPackage(t, progress.items)) return jsonError(`التحليل «${t}» غير مشمول في ${progress.nameAr}`, 409);
  }
  if (files.length > MAX_FILES_PER_UPLOAD) return jsonError(`الحد الأقصى ${MAX_FILES_PER_UPLOAD} ملفات في المرة الواحدة`);
  const saved: string[] = [];
  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) return jsonError(`الملف «${file.name}» أكبر من 10 ميجابايت`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffType(bytes);
    if (!type) return jsonError(`الملف «${file.name}» غير مدعوم. المسموح: PDF أو صورة (JPG / PNG / WEBP)`);
    const key = `pregnancies/${pregnancyId}/${crypto.randomUUID()}`;
    await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: type } });
    await db.prepare("INSERT INTO attachments (pregnancy_id, visit_id, filename, content_type, size, r2_key, created_by, created_at, tests, result_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(pregnancyId, visitId, file.name.slice(0, 150), type, bytes.length, key, auth.userId, new Date().toISOString(), JSON.stringify(tests), resultDate).run();
    saved.push(file.name);
  }
  return Response.json({ ok: true, saved: saved.length });
}

/** تنزيل/عرض مرفق: الأدمن أو الطبيبة المسؤولة أو المريضة المرتبطة بالملف فقط */
export async function GET(request: Request) {
  const { auth, app } = await currentAppUser();
  if (!auth || !app) return jsonError("يلزم تسجيل الدخول", 401);
  if (!env.BUCKET) return jsonError("تخزين الملفات غير مفعّل", 503);
  const id = intValue(new URL(request.url).searchParams.get("id"));
  const row = await getD1().prepare(`SELECT a.filename, a.content_type as contentType, a.r2_key as key, p.doctor_user_id as doctorId, p.patient_user_id as patientId
    FROM attachments a JOIN pregnancies p ON p.id = a.pregnancy_id WHERE a.id = ?`).bind(id).first<{ filename: string; contentType: string; key: string; doctorId: string; patientId: string | null }>();
  const allowed = row && (app.role === "admin" || (app.role === "doctor" && row.doctorId === auth.userId) || (app.role === "patient" && row.patientId === auth.userId));
  if (!row || !allowed) return jsonError("الملف غير موجود", 404);
  const object = await env.BUCKET.get(row.key);
  if (!object) return jsonError("الملف غير موجود", 404);
  return new Response(object.body, { headers: {
    "Content-Type": row.contentType, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store",
    "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(row.filename)}`,
    "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'",
  } });
}
