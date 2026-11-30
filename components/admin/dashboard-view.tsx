"use client";

import { useEffect, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { api, fmtDay, fmtMonth } from "@/lib/client";
import { Empty, RiskChip } from "./ui";

type Overview = {
  totals: { activeDoctors: number; pendingDoctors: number; suspendedUsers: number; patients: number; pregnancies: number; linkedPregnancies: number; monthlyVisits: number; emergencyVisits: number; labs: number; withoutVisits: number };
  byPackage: { name: string; n: number; value: number }[];
  risk: { risk: string; n: number }[];
  ages: { bucket: string; n: number }[];
  series: { ym: string; monthly: number; emergency: number; newFiles: number }[];
  perDoctor: { email: string; name: string; pregnancies: number; visits: number }[];
  dueSoon: { id: number; patientName: string; mrn: string; edd: string; risk: string }[];
  overdue: { id: number; patientName: string; mrn: string; nextVisit: string }[];
  highRisk: { id: number; patientName: string; mrn: string; edd: string }[];
};

function Kpi({ value, label, note, attn, onClick }: { value: number | string; label: string; note?: string; attn?: boolean; onClick?: () => void }) {
  const body = <><strong>{value}</strong><small>{label}</small>{note && <em>{note}</em>}</>;
  return onClick ? <button className={attn ? "kpi attn" : "kpi"} onClick={onClick}>{body}</button> : <div className={attn ? "kpi attn" : "kpi"}>{body}</div>;
}

function HBars({ rows, color }: { rows: { label: string; value: number; color?: string }[]; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return <div className="hbars">{rows.map((r) => (
    <div className="hbar" key={r.label}><span title={r.label}>{r.label}</span><span className="track"><i style={{ width: `${(r.value / max) * 100}%`, background: r.color || color }} /></span><b>{r.value}</b></div>
  ))}</div>;
}

const riskColor: Record<string, string> = { "مرتفع": "var(--rose)", "متوسط": "var(--gold)", "منخفض": "var(--sage)" };

export default function DashboardView({ openFile, goUsers, onPending }: { openFile: (id: number) => void; goUsers: () => void; onPending: (n: number) => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<Overview>("/api/admin/overview").then((next) => { setData(next); onPending(next.totals.pendingDoctors); }).catch((e) => setError(e.message));
  }, []);
  if (error) return <div className="notice error">{error}</div>;
  if (!data) return <div className="loading"><p>جارٍ تحميل الإحصائيات…</p></div>;
  const t = data.totals;
  const visitMax = Math.max(1, ...data.series.map((m) => m.monthly + m.emergency));
  const filesMax = Math.max(1, ...data.series.map((m) => m.newFiles));
  const noVisitData = data.series.every((m) => m.monthly + m.emergency === 0);
  const riskRows = ["مرتفع", "متوسط", "منخفض"].map((label) => ({ label, value: Number(data.risk.find((r) => r.risk === label)?.n || 0), color: riskColor[label] }));
  const ageOrder = ["أقل من 20", "20 – 29", "30 – 34", "35 فأكثر"];
  const ageRows = ageOrder.map((label) => ({ label, value: Number(data.ages.find((r) => r.bucket === label)?.n || 0) }));

  return <>
    {t.pendingDoctors > 0 && <div className="banner"><ShieldAlert size={18} /><span><b>{t.pendingDoctors}</b> {t.pendingDoctors === 1 ? "طلب حساب طبيب ينتظر" : "طلبات حساب أطباء تنتظر"} موافقتك</span><button className="btn solid" onClick={goUsers}>مراجعة الطلبات</button></div>}
    <section className="kpis">
      <Kpi value={t.pregnancies} label="ملفات الحمل" note={`${t.linkedPregnancies} مرتبطة بحساب مريضة`} />
      <Kpi value={t.activeDoctors} label="أطباء مفعّلون" note={t.suspendedUsers ? `${t.suspendedUsers} حساب موقوف` : undefined} />
      <Kpi value={t.pendingDoctors} label="طلبات بانتظار الموافقة" attn={t.pendingDoctors > 0} onClick={goUsers} />
      <Kpi value={t.monthlyVisits + t.emergencyVisits} label="زيارات مسجّلة" note={`${t.emergencyVisits} منها طوارئ`} />
      <Kpi value={t.labs} label="نتائج تحاليل" />
      <Kpi value={t.patients} label="مريضات مسجّلات" note={`${t.withoutVisits} ملف بلا زيارات`} />
    </section>

    <div className="grid-2">
      <section className="panel">
        <h2>الزيارات خلال آخر 12 شهرًا</h2>
        <p>حسب تاريخ الزيارة المسجّل في الملف</p>
        {noVisitData ? <Empty>لا توجد زيارات بعد. ستظهر الأعمدة بمجرد أن يسجّل الأطباء زيارات.</Empty> : <>
          <div className="bars">{data.series.map((m) => {
            const total = m.monthly + m.emergency;
            return <div className="bar" key={m.ym} title={`${fmtMonth(m.ym)}: ${m.monthly} متابعة، ${m.emergency} طوارئ`}>
              <b>{total || ""}</b>
              <div className="bar-stack" style={{ height: `${(total / visitMax) * 100}%` }}>
                <i className="a" style={{ height: total ? `${(m.monthly / total) * 100}%` : 0 }} /><i className="b" style={{ height: total ? `${(m.emergency / total) * 100}%` : 0 }} />
              </div>
              <small>{fmtMonth(m.ym)}</small>
            </div>;
          })}</div>
          <div className="legend"><span><i style={{ background: "var(--primary)" }} />زيارات متابعة</span><span><i style={{ background: "var(--rose)" }} />طوارئ</span></div>
        </>}
      </section>
      <section className="panel">
        <h2>مستوى الخطورة</h2>
        <p>يحدده الطبيب عند إنشاء الملف</p>
        <HBars rows={riskRows} />
        <h2 style={{ marginTop: 26 }}>الفئات العمرية</h2>
        <p>عمر المريضة عند فتح الملف</p>
        <HBars rows={ageRows} color="var(--primary)" />
      </section>
    </div>

    <div className="grid-2">
      <section className="panel">
        <h2>ملفات حمل جديدة شهريًا</h2>
        <p>حسب تاريخ إنشاء الملف</p>
        {data.series.every((m) => m.newFiles === 0) ? <Empty>لا توجد ملفات بعد.</Empty> : <div className="bars" style={{ height: 150 }}>{data.series.map((m) => (
          <div className="bar" key={m.ym} title={`${fmtMonth(m.ym)}: ${m.newFiles}`}><b>{m.newFiles || ""}</b><div className="bar-stack" style={{ height: `${(m.newFiles / filesMax) * 100}%` }}><i className="c" style={{ height: "100%" }} /></div><small>{fmtMonth(m.ym)}</small></div>
        ))}</div>}
      </section>
      <section className="panel">
        <h2>نشاط الأطباء</h2>
        <p>عدد الملفات لكل طبيب</p>
        {data.perDoctor.length === 0 ? <Empty>لا يوجد أطباء مفعّلون بعد.</Empty> : <HBars color="var(--primary)" rows={data.perDoctor.map((d) => ({ label: d.name || d.email, value: d.pregnancies }))} />}
      </section>
    </div>

    <div className="grid-2">
      <section className="panel">
        <h2>الباقات المفعّلة</h2>
        <p>عدد المريضات لكل باقة · القيمة الإجمالية {data.byPackage.reduce((a, b) => a + Number(b.value), 0).toLocaleString("en-US")} ر.س</p>
        {data.byPackage.length === 0 ? <Empty>لا توجد ملفات بعد.</Empty> : <HBars color="var(--primary)" rows={data.byPackage.map((d) => ({ label: d.name, value: d.n }))} />}
      </section>
    </div>

    <div className="grid-3">
      <section className="panel">
        <h2>ولادات متوقعة خلال 30 يومًا</h2>
        <div className="rows">{data.dueSoon.length === 0 ? <Empty>لا توجد ولادات متوقعة قريبًا.</Empty> : data.dueSoon.map((p) => (
          <button className="row-item" key={p.id} onClick={() => openFile(p.id)}><span><b>{p.patientName}</b><small>ملف {p.mrn}</small></span><span style={{ textAlign: "left" }}><time>{fmtDay(p.edd)}</time><br /><RiskChip risk={p.risk} /></span></button>
        ))}</div>
      </section>
      <section className="panel">
        <h2>متابعات متأخرة</h2>
        <p>موعد الزيارة القادمة مرّ ولم تُسجَّل زيارة بعده</p>
        <div className="rows">{data.overdue.length === 0 ? <Empty>لا توجد متابعات متأخرة.</Empty> : data.overdue.map((p) => (
          <button className="row-item" key={p.id} onClick={() => openFile(p.id)}><span><b>{p.patientName}</b><small>ملف {p.mrn}</small></span><time>{fmtDay(p.nextVisit)}</time></button>
        ))}</div>
      </section>
      <section className="panel">
        <h2>حالات الخطورة المرتفعة</h2>
        <div className="rows">{data.highRisk.length === 0 ? <Empty>لا توجد حالات مصنّفة مرتفعة الخطورة.</Empty> : data.highRisk.map((p) => (
          <button className="row-item" key={p.id} onClick={() => openFile(p.id)}><span><b>{p.patientName}</b><small>ملف {p.mrn}</small></span><time>الولادة {fmtDay(p.edd)}</time></button>
        ))}</div>
      </section>
    </div>
  </>;
}
