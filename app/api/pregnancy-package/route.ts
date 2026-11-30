import { getD1 } from "@/db/raw";
import { currentAppUser, jsonError, clean, intValue } from "../_shared";
import { loadPackageCatalog, loadProgress } from "@/lib/packages";

/** الطبيبة تفعّل أو تغيّر باقة مريضتها. التغيير مرفوض إن كان المستهلك أكبر من كميات الباقة الجديدة. */
export async function POST(request: Request) {
  const { auth, app } = await currentAppUser();
  if (!auth || app?.role !== "doctor") return jsonError("غير مصرح", 403);
  const b = await request.json() as Record<string, unknown>;
  const pregnancyId = intValue(b.pregnancyId);
  const code = clean(b.packageCode, 20);
  const owns = await getD1().prepare("SELECT id FROM pregnancies WHERE id = ? AND doctor_user_id = ?").bind(pregnancyId, auth.userId).first();
  if (!owns) return jsonError("ملف الحمل غير موجود", 404);
  const target = (await loadPackageCatalog()).find((p) => p.code === code);
  if (!target) return jsonError("الباقة غير موجودة");
  const current = (await loadProgress([pregnancyId]))[pregnancyId];
  if (current) {
    for (const used of current.items.filter((i) => i.used > 0)) {
      const next = target.items.find((i) => i.serviceCode === used.serviceCode);
      if (!next || next.qty < used.used) return jsonError(`لا يمكن التحويل: المستهلك من «${used.name}» (${used.used}) أكبر من المتاح في الباقة الجديدة`, 409);
    }
  }
  await getD1().prepare("UPDATE pregnancies SET package_code = ? WHERE id = ?").bind(code, pregnancyId).run();
  return Response.json({ ok: true });
}
