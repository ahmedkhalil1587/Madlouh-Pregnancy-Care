"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Download, Link2Off } from "lucide-react";
import { api, downloadCsv, fmtDay } from "@/lib/client";
import { PatientRecord, type Attachment, type PackageProgress, type LabResult, type Pregnancy, type Visit } from "@/components/patient-record-view";
import { ConfirmButton, Empty, RiskChip } from "./ui";
import type { AdminUser } from "./users-view";

type FileRow = { id: number; patientName: string; mrn: string; age: number; nationality: string; doctorUserId: string; doctorName: string; risk: string; lmp: string; edd: string; createdAt: string; patientUserId: string | null; monthlyVisits: number; emergencyVisits: number; labs: number; lastVisit: string | null };
type Notify = (kind: "success" | "error", text: string) => void;

export default function FilesView({ fileId, setFileId, notify }: { fileId: number | null; setFileId: (id: number | null) => void; notify: Notify }) {
  if (fileId) return <FileDetail id={fileId} back={() => setFileId(null)} notify={notify} />;
  return <FileList open={setFileId} notify={notify} />;
}

function FileList({ open, notify }: { open: (id: number) => void; notify: Notify }) {
  const [rows, setRows] = useState<FileRow[] | null>(null);
  const [query, setQuery] = useState("");
  const [doctor, setDoctor] = useState("");
  const [risk, setRisk] = useState("");
  useEffect(() => { api<{ pregnancies: FileRow[] }>("/api/admin/pregnancies").then((r) => setRows(r.pregnancies)).catch((e) => notify("error", e.message)); }, []);
  const doctors = useMemo(() => [...new Map((rows || []).map((r) => [r.doctorUserId, r.doctorName])).entries()], [rows]);
  if (!rows) return <div className="loading"><p>جارٍ تحميل الملفات…</p></div>;
  const q = query.trim().toLowerCase();
  const shown = rows.filter((r) => (!q || r.patientName.toLowerCase().includes(q) || r.mrn.toLowerCase().includes(q)) && (!doctor || r.doctorUserId === doctor) && (!risk || r.risk === risk));
  return <>
    <div className="toolbar">
      <input placeholder="بحث باسم المريضة أو رقم الملف" value={query} onChange={(e) => setQuery(e.target.value)} />
      <select value={doctor} onChange={(e) => setDoctor(e.target.value)}><option value="">كل الأطباء</option>{doctors.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
      <select value={risk} onChange={(e) => setRisk(e.target.value)}><option value="">كل مستويات الخطورة</option><option>مرتفع</option><option>متوسط</option><option>منخفض</option></select>
      <button className="btn grow" onClick={() => downloadCsv("pregnancy-files.csv", [["المريضة", "رقم الملف", "العمر", "الجنسية", "الطبيب", "الخطورة", "آخر دورة", "الولادة المتوقعة", "زيارات المتابعة", "زيارات الطوارئ", "التحاليل", "آخر زيارة", "مرتبطة بحساب"], ...shown.map((r) => [r.patientName, r.mrn, r.age, r.nationality, r.doctorName, r.risk, r.lmp, r.edd, r.monthlyVisits, r.emergencyVisits, r.labs, r.lastVisit, r.patientUserId ? "نعم" : "لا"])])}><Download />تصدير CSV</button>
    </div>
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>المريضة</th><th>الطبيب</th><th>الخطورة</th><th>الولادة المتوقعة</th><th>زيارات المتابعة</th><th>طوارئ</th><th>تحاليل</th><th>آخر زيارة</th><th>حساب المريضة</th></tr></thead>
      <tbody>
        {shown.length === 0 && <tr><td colSpan={9}><Empty>{rows.length ? "لا توجد ملفات مطابقة." : "لا توجد ملفات حمل بعد. تظهر هنا فور أن يضيفها الأطباء."}</Empty></td></tr>}
        {shown.map((r) => <tr key={r.id} className="click" onClick={() => open(r.id)}>
          <td><b>{r.patientName}</b><span className="sub">ملف {r.mrn}</span></td>
          <td>{r.doctorName}</td><td><RiskChip risk={r.risk} /></td>
          <td className="num">{fmtDay(r.edd)}</td><td className="num">{r.monthlyVisits} / 10</td>
          <td className="num">{r.emergencyVisits ? <span className="chip bad">{r.emergencyVisits}</span> : "0"}</td>
          <td className="num">{r.labs}</td><td className="num">{fmtDay(r.lastVisit)}</td>
          <td>{r.patientUserId ? <span className="chip ok">مرتبطة</span> : <span className="chip">غير مرتبطة</span>}</td>
        </tr>)}
      </tbody>
    </table></div>
  </>;
}

function FileDetail({ id, back, notify }: { id: number; back: () => void; notify: Notify }) {
  const [data, setData] = useState<{ pregnancy: Pregnancy & { doctorUserId: string; patientUserId: string | null }; visits: Visit[]; labs: LabResult[]; progress: PackageProgress | null; attachments: Attachment[] } | null>(null);
  const [doctors, setDoctors] = useState<AdminUser[]>([]);
  const [target, setTarget] = useState("");
  const load = () => api<NonNullable<typeof data>>(`/api/admin/pregnancy?id=${id}`).then(setData).catch((e) => notify("error", e.message));
  useEffect(() => {
    void load();
    api<{ users: AdminUser[] }>("/api/admin/users").then((r) => setDoctors(r.users.filter((u) => u.role === "doctor" && u.status === "active"))).catch(() => undefined);
  }, [id]);
  if (!data) return <div className="loading"><p>جارٍ تحميل الملف…</p></div>;
  const p = data.pregnancy;
  const run = async (body: Record<string, unknown>, done: string) => {
    try { await api("/api/admin/pregnancies", { pregnancyId: id, ...body }); notify("success", done); await load(); }
    catch (e) { notify("error", e instanceof Error ? e.message : "تعذر تنفيذ الإجراء"); }
  };
  return <>
    <div className="detail-bar">
      <button className="btn" onClick={back}><ArrowRight />كل الملفات</button>
      <div><h2>{p.patientName}</h2><small>ملف {p.medicalRecordNumber} · الطبيب {p.doctorName}</small></div>
      <RiskChip risk={String(p.pregnancyRisk)} />
      {p.patientUserId ? <span className="chip ok">مرتبطة بحساب مريضة</span> : <span className="chip">لا يوجد حساب مرتبط</span>}
      <div className="grow">
        <select className="inline-select" value={target} onChange={(e) => setTarget(e.target.value)}><option value="">نقل الملف إلى طبيب…</option>{doctors.filter((d) => d.id !== p.doctorUserId).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <button className="btn" disabled={!target} onClick={() => run({ action: "reassign", doctorUserId: target }, "تم نقل الملف").then(() => setTarget(""))}>نقل</button>
        <ConfirmButton label="إلغاء الربط وإصدار رمز جديد" confirmLabel="تأكيد الإلغاء" icon={<Link2Off />} onConfirm={() => run({ action: "regenerate_invite" }, "تم إلغاء ربط المريضة وإصدار رمز جديد")} />
      </div>
    </div>
    <PatientRecord pregnancy={p} visits={data.visits} labs={data.labs} progress={data.progress} files={data.attachments || []} compact />
  </>;
}
