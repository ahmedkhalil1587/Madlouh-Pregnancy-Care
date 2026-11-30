export const investigations = [
  ["BLOOD GROUP", "فصيلة الدم"], ["RH", "عامل ريسوس"], ["RUBELLA IgG", "مناعة الحصبة الألمانية"],
  ["VDRL", "فحص الزهري"], ["HbsAg", "التهاب الكبد ب"], ["Toxoplasma IgG", "داء المقوسات"],
  ["CBC 1", "صورة دم كاملة 1"], ["CBC 2", "صورة دم كاملة 2"], ["CBC 3", "صورة دم كاملة 3"],
  ["BLOOD SUGAR 1", "سكر الدم 1"], ["BLOOD SUGAR 2", "سكر الدم 2"], ["BLOOD SUGAR 3", "سكر الدم 3"],
  ["URINE ANALYSIS 1", "تحليل البول 1"], ["URINE ANALYSIS 2", "تحليل البول 2"], ["URINE ANALYSIS 3", "تحليل البول 3"],
] as const;

/** ربط خانات التحاليل بخدمات الباقة (أكواد الخدمات من ملف الباقات) */
const SINGLE: Record<string, string> = { "BLOOD GROUP": "10474", "RH": "10474", "RUBELLA IgG": "104206", "VDRL": "104101", "HbsAg": "104186", "Toxoplasma IgG": "104201" };
const NUMBERED: Record<string, string> = { "CBC": "10419", "BLOOD SUGAR": "10407", "URINE ANALYSIS": "10481" };

/** هل التحليل مشمول بالباقة؟ (CBC 2 مثلًا يحتاج كمية 2 فأكثر) */
export function testInPackage(test: string, items: { serviceCode: string; qty: number }[]): boolean {
  if (SINGLE[test]) return items.some((i) => i.serviceCode === SINGLE[test] && i.qty >= 1);
  const m = test.match(/^(CBC|BLOOD SUGAR|URINE ANALYSIS) (\d)$/);
  if (!m) return false;
  return items.some((i) => i.serviceCode === NUMBERED[m[1]] && i.qty >= Number(m[2]));
}
