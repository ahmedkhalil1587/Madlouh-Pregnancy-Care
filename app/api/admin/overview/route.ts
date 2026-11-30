import { getD1 } from "@/db/raw";
import { jsonError, requireAdmin } from "../../_shared";

type Row = Record<string, string | number | null>;

function lastMonths(count: number): string[] {
  const months: string[] = [];
  const cursor = new Date();
  cursor.setUTCDate(1);
  for (let i = 0; i < count; i++) {
    months.unshift(cursor.toISOString().slice(0, 7));
    cursor.setUTCMonth(cursor.getUTCMonth() - 1);
  }
  return months;
}

export async function GET() {
  if (!(await requireAdmin())) return jsonError("غير مصرح", 403);
  const db = getD1();
  const q = (sql: string) => db.prepare(sql);
  const [users, preg, visits, labs, risk, vByMonth, pByMonth, perDoctor, due, overdue, noVisits, highRisk, ages] = await db.batch<Row>([
    q("SELECT role, status, COUNT(*) as n FROM users GROUP BY role, status"),
    q("SELECT COUNT(*) as total, COALESCE(SUM(CASE WHEN patient_user_id IS NOT NULL THEN 1 ELSE 0 END), 0) as linked FROM pregnancies"),
    q("SELECT visit_type as type, COUNT(*) as n FROM visits GROUP BY visit_type"),
    q("SELECT COUNT(*) as n FROM lab_results"),
    q("SELECT pregnancy_risk as risk, COUNT(*) as n FROM pregnancies GROUP BY pregnancy_risk"),
    q("SELECT substr(visit_date, 1, 7) as ym, visit_type as type, COUNT(*) as n FROM visits GROUP BY ym, visit_type"),
    q("SELECT substr(created_at, 1, 7) as ym, COUNT(*) as n FROM pregnancies GROUP BY ym"),
    q(`SELECT u.email, u.display_name as name, COUNT(DISTINCT p.id) as pregnancies, COUNT(v.id) as visits
       FROM users u LEFT JOIN pregnancies p ON p.doctor_user_id = u.auth_user_id LEFT JOIN visits v ON v.pregnancy_id = p.id
       WHERE u.role = 'doctor' AND u.status = 'active' GROUP BY u.auth_user_id ORDER BY pregnancies DESC, visits DESC LIMIT 12`),
    q(`SELECT id, patient_name as patientName, medical_record_number as mrn, estimated_due_date as edd, pregnancy_risk as risk
       FROM pregnancies WHERE estimated_due_date >= date('now') AND estimated_due_date <= date('now', '+30 day') ORDER BY estimated_due_date LIMIT 10`),
    q(`SELECT p.id, p.patient_name as patientName, p.medical_record_number as mrn, v.next_visit_date as nextVisit
       FROM pregnancies p JOIN visits v ON v.id = (SELECT id FROM visits WHERE pregnancy_id = p.id ORDER BY visit_date DESC, id DESC LIMIT 1)
       WHERE v.next_visit_date IS NOT NULL AND v.next_visit_date < date('now') ORDER BY v.next_visit_date LIMIT 10`),
    q("SELECT COUNT(*) as n FROM pregnancies p WHERE NOT EXISTS (SELECT 1 FROM visits v WHERE v.pregnancy_id = p.id)"),
    q("SELECT id, patient_name as patientName, medical_record_number as mrn, estimated_due_date as edd FROM pregnancies WHERE pregnancy_risk = 'مرتفع' ORDER BY estimated_due_date LIMIT 10"),
    q(`SELECT CASE WHEN age < 20 THEN 'أقل من 20' WHEN age < 30 THEN '20 – 29' WHEN age < 35 THEN '30 – 34' ELSE '35 فأكثر' END as bucket, COUNT(*) as n FROM pregnancies GROUP BY bucket`),
  ]);

  const byPackage = (await q(`SELECT COALESCE(k.name_ar, 'بدون باقة') as name, COUNT(*) as n, COALESCE(SUM(k.price), 0) as value
    FROM pregnancies p LEFT JOIN packages k ON k.code = p.package_code GROUP BY p.package_code ORDER BY k.sort_order`).all()).results as { name: string; n: number; value: number }[];

  const count = (role: string, status: string) => Number(users.results.find((r) => r.role === role && r.status === status)?.n || 0);
  const visitCount = (type: string) => Number(visits.results.find((r) => r.type === type)?.n || 0);
  const months = lastMonths(12);
  const series = months.map((ym) => ({
    ym,
    monthly: Number(vByMonth.results.find((r) => r.ym === ym && r.type === "monthly")?.n || 0),
    emergency: Number(vByMonth.results.find((r) => r.ym === ym && r.type === "emergency")?.n || 0),
    newFiles: Number(pByMonth.results.find((r) => r.ym === ym)?.n || 0),
  }));
  const totalPregnancies = Number(preg.results[0]?.total || 0);
  const linked = Number(preg.results[0]?.linked || 0);

  return Response.json({
    byPackage,
    totals: {
      activeDoctors: count("doctor", "active"),
      pendingDoctors: count("doctor", "pending"),
      suspendedUsers: users.results.filter((r) => r.status === "suspended").reduce((sum, r) => sum + Number(r.n), 0),
      patients: count("patient", "active"),
      pregnancies: totalPregnancies,
      linkedPregnancies: linked,
      monthlyVisits: visitCount("monthly"),
      emergencyVisits: visitCount("emergency"),
      labs: Number(labs.results[0]?.n || 0),
      withoutVisits: Number(noVisits.results[0]?.n || 0),
    },
    risk: risk.results,
    ages: ages.results,
    series,
    perDoctor: perDoctor.results,
    dueSoon: due.results,
    overdue: overdue.results,
    highRisk: highRisk.results,
  });
}
