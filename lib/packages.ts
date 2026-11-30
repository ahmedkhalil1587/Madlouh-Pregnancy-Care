import { getD1 } from "@/db/raw";

/** كود خدمة زيارة الأخصائي — كل زيارة متابعة تستهلك واحدة منها */
export const VISIT_SERVICE = "10104";

export type PackageItem = { serviceCode: string; name: string; qty: number; used: number };
export type PackageProgress = {
  code: string; nameAr: string; nameEn: string; price: number;
  items: PackageItem[]; visitsTotal: number; visitsUsed: number;
};

export async function loadPackageCatalog() {
  const db = getD1();
  const pk = (await db.prepare("SELECT code, name_ar as nameAr, name_en as nameEn, price FROM packages ORDER BY sort_order").all()).results as
    { code: string; nameAr: string; nameEn: string; price: number }[];
  const items = (await db.prepare("SELECT package_code as packageCode, service_code as serviceCode, name, qty FROM package_items ORDER BY sort_order").all()).results as
    { packageCode: string; serviceCode: string; name: string; qty: number }[];
  return pk.map((p) => ({ ...p, items: items.filter((i) => i.packageCode === p.code).map(({ serviceCode, name, qty }) => ({ serviceCode, name, qty })) }));
}

/** تقدّم الباقة لكل ملف حمل: المستهلك من كل بند + مرحلة الزيارات */
export async function loadProgress(pregnancyIds: number[]) {
  const result: Record<number, PackageProgress | null> = {};
  if (!pregnancyIds.length) return result;
  const db = getD1();
  const ph = pregnancyIds.map(() => "?").join(",");
  const catalog = await loadPackageCatalog();
  const preg = (await db.prepare(`SELECT id, package_code as packageCode FROM pregnancies WHERE id IN (${ph})`).bind(...pregnancyIds).all()).results as { id: number; packageCode: string | null }[];
  const monthly = (await db.prepare(`SELECT pregnancy_id as pid, COUNT(*) as n FROM visits WHERE visit_type='monthly' AND pregnancy_id IN (${ph}) GROUP BY pregnancy_id`).bind(...pregnancyIds).all()).results as { pid: number; n: number }[];
  const used = (await db.prepare(`SELECT v.pregnancy_id as pid, vs.service_code as code, COUNT(*) as n FROM visit_services vs JOIN visits v ON v.id = vs.visit_id WHERE v.pregnancy_id IN (${ph}) GROUP BY v.pregnancy_id, vs.service_code`).bind(...pregnancyIds).all()).results as { pid: number; code: string; n: number }[];
  for (const p of preg) {
    const pkg = catalog.find((c) => c.code === p.packageCode);
    if (!pkg) { result[p.id] = null; continue; }
    const visitsUsed = monthly.find((m) => m.pid === p.id)?.n || 0;
    const items = pkg.items.map((i) => ({
      ...i, used: i.serviceCode === VISIT_SERVICE ? visitsUsed : used.find((u) => u.pid === p.id && u.code === i.serviceCode)?.n || 0,
    }));
    const visitItem = items.find((i) => i.serviceCode === VISIT_SERVICE);
    result[p.id] = { code: pkg.code, nameAr: pkg.nameAr, nameEn: pkg.nameEn, price: pkg.price, items, visitsTotal: visitItem?.qty || 0, visitsUsed };
  }
  return result;
}

/** الخدمات المقدّمة في كل زيارة: visitId -> أكواد الخدمات */
export async function loadVisitServices(visitIds: number[]) {
  const out: Record<number, string[]> = {};
  if (!visitIds.length) return out;
  const ph = visitIds.map(() => "?").join(",");
  const rows = (await getD1().prepare(`SELECT visit_id as vid, service_code as code FROM visit_services WHERE visit_id IN (${ph})`).bind(...visitIds).all()).results as { vid: number; code: string }[];
  for (const r of rows) (out[r.vid] ||= []).push(r.code);
  return out;
}
