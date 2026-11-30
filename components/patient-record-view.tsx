"use client";

import { useMemo } from "react";
import { HeartPulse, LockKeyhole, TriangleAlert } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { investigations } from "@/lib/investigations";

export type Pregnancy = Record<string, string | number | null> & {
  id: number; patientName: string; medicalRecordNumber: string; estimatedDueDate: string; eddUltrasound?: string | null; lastMenstrualPeriod: string;
  inviteCode?: string; patientUserId?: string | null;
};
export type Visit = Record<string, string | number | string[] | null | undefined> & {
  id: number; pregnancyId: number; visitType: "monthly" | "emergency"; visitDate: string; gestationalWeek: number; visitNumber: number; services?: string[];
};
export type Attachment = { id: number; pregnancyId: number; visitId: number | null; filename: string; contentType: string; size: number; createdAt: string; tests: string[]; resultDate: string | null };
export type PackageProgress = {
  code: string; nameAr: string; nameEn: string; price: number; visitsTotal: number; visitsUsed: number;
  items: { serviceCode: string; name: string; qty: number; used: number }[];
};
export type PackageCatalogItem = { code: string; nameAr: string; nameEn: string; price: number; items: { serviceCode: string; name: string; qty: number }[] };

export function PackageCard({ progress }: { progress?: PackageProgress | null }) {
  if (!progress) return <section className="package-card empty-package"><b>لم تُفعَّل باقة متابعة لهذا الملف بعد</b><small>تختارها الطبيبة من قسم «باقة المتابعة»</small></section>;
  const total = progress.visitsTotal, done = progress.visitsUsed;
  const stage = done >= total ? "اكتملت زيارات الباقة" : `المرحلة الحالية: الزيارة ${done + 1} من ${total}`;
  return <section className="package-card">
    <div className="package-top"><div><p className="eyebrow">باقة المتابعة المفعّلة</p><h2>{progress.nameAr}</h2><small dir="ltr">{progress.nameEn} · {progress.code}</small></div>
      <div className="package-stage"><strong>{done}<span>/{total}</span></strong><small>زيارات منجزة</small></div></div>
    <p className="package-now">{stage}</p>
    <Progress value={total ? Math.min(100, (done / total) * 100) : 0} />
    <div className="package-items">{progress.items.map((i) => {
      const left = i.qty - i.used;
      return <div key={i.serviceCode} className={left <= 0 ? "pkg-item done" : "pkg-item"}><span dir="ltr">{i.name}</span><b>{i.used}/{i.qty}</b></div>;
    })}</div>
  </section>;
}

export type LabResult = { id: number; pregnancyId: number; investigation: string; examination: string; resultDate: string };

export { investigations };

export function formatDate(value: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("ar-SA", { day: "numeric", month: "long", year: "numeric" }).format(new Date(`${value}T12:00:00`));
}

export function Info({ label, value }: { label: string; value: unknown }) {
  return <div className="info"><small>{label}</small><strong>{String(value || "—")}</strong></div>;
}

export function RecordHeader({ pregnancy }: { pregnancy: Pregnancy }) {
  const copy = () => { void navigator.clipboard?.writeText(String(pregnancy.inviteCode)); };
  return <div className="record-header">
    <div><p className="eyebrow">ملف الحمل</p><h1>{pregnancy.patientName}</h1><p>رقم الملف {pregnancy.medicalRecordNumber} · موعد الولادة (حسب الدورة) {formatDate(pregnancy.estimatedDueDate)}{pregnancy.eddUltrasound ? <> · (حسب السونار) {formatDate(String(pregnancy.eddUltrasound))}</> : null}</p></div>
    {pregnancy.inviteCode && <div className="invite"><small>رمز ربط المريضة — تسلّمه لها لتربط به حسابها</small><strong>{pregnancy.inviteCode}</strong><Badge variant="outline">{pregnancy.patientUserId ? "مرتبط بحساب المريضة" : "بانتظار الربط"}</Badge> <button type="button" className="btn" onClick={copy}>نسخ الرمز</button></div>}
  </div>;
}

export function VisitCard({ visit: v, progress, files = [] }: { visit: Visit; progress?: PackageProgress | null; files?: Attachment[] }) {
  const rows = [["الشكوى - C/O", v.symptoms], ["ضغط الدم - BP", v.bloodPressure], ["B", v.bValue], ["الوزن - WT", v.weightKg && `${v.weightKg} كجم`], ["الفحص - Examination", v.assessment], ["الاستقصاءات - Investigation", v.labResults], ["العلاج - Treatment", v.medications], ["موعد الولادة حسب السونار", v.eddUltrasound && formatDate(String(v.eddUltrasound))], ["الموعد القادم", v.nextVisitDate && formatDate(String(v.nextVisitDate))]];
  return <article className={v.visitType === "emergency" ? "visit emergency" : "visit"}>
    <div className="visit-head"><span>{v.visitType === "emergency" ? <TriangleAlert /> : <HeartPulse />}</span>
      <div><Badge variant={v.visitType === "emergency" ? "destructive" : "secondary"}>{v.visitType === "emergency" ? "طوارئ - Emergency" : `VISIT ${v.visitNumber || ""} - الزيارة ${v.visitNumber || ""}`}</Badge><h3>{formatDate(v.visitDate)}</h3></div>
      <LockKeyhole className="locked" /></div>
    {v.visitType === "emergency" && <div className="emergency-note"><b>سبب الزيارة:</b> {v.emergencyReason || "—"}<br/><b>الإجراء والنتيجة:</b> {v.emergencyOutcome || "—"}</div>}
    {v.visitType === "monthly" && progress && <div className="visit-services"><small>الخدمات المقدّمة في هذه الزيارة</small><div>
      <em>{progress.items.find((i) => i.serviceCode === "10104")?.name || "Specialist"}</em>
      {(v.services || []).map((c) => <em key={c}>{progress.items.find((i) => i.serviceCode === c)?.name || c}</em>)}</div></div>}
    {files.length > 0 && <FileList files={files} title="ملفات التحاليل المرفقة" />}
    <div className="visit-grid">{rows.filter(([, value]) => value).map(([label, value]) => <Info key={String(label)} label={String(label)} value={value} />)}</div>
  </article>;
}

function fileSize(n: number) { return n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`; }
export function FileList({ files, title }: { files: Attachment[]; title: string }) {
  return <div className="file-list"><small>{title}</small><div>{files.map((f) => <a key={f.id} href={`/api/attachments?id=${f.id}`} target="_blank" rel="noopener noreferrer">
    <span>{f.contentType === "application/pdf" ? "PDF" : "IMG"}</span>{f.filename}<em>{fileSize(f.size)}</em>{f.resultDate && <em>{formatDate(f.resultDate)}</em>}{(f.tests || []).length > 0 && <b className="file-tests">{f.tests.join(" · ")}</b>}</a>)}</div></div>;
}
export function TestPicker({ required = false }: { required?: boolean }) {
  return <fieldset className="test-picker"><legend>التحاليل التي تمت (الموجودة في الملف){required && " *"}</legend>
    <div>{investigations.map(([en, ar]) => <label key={en}><input type="checkbox" name="tests" value={en} /><span>{en}<small>{ar}</small></span></label>)}</div></fieldset>;
}
export const FILE_ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";

export function LabSection({ pregnancyId, labs, files = [], canAdd = false, run, upload, saving = false }: { pregnancyId: number; labs: LabResult[]; files?: Attachment[]; canAdd?: boolean; run?: Function; upload?: (files: File[], tests: string[], resultDate: string) => Promise<boolean>; saving?: boolean }) {
  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    run?.("/api/labs", { ...Object.fromEntries(new FormData(e.currentTarget).entries()), pregnancyId }, "تم حفظ نتيجة التحليل وقفلها نهائيًا", e.currentTarget);
  };
  return <section className="timeline lab-section">
    <div className="section-heading"><div><h2>نتائج التحاليل - LAB RESULTS</h2><p>كل نتيجة جديدة تُضاف دون حذف النتائج السابقة</p></div><Badge variant="secondary">{labs.length} نتيجة</Badge></div>
    {canAdd && <form className="lab-form" onSubmit={submit}>
      <label className="field"><span>التحليل - Investigation *</span><select name="investigation" required>{investigations.map(([en, ar]) => <option value={en} key={en}>{en} - {ar}</option>)}</select></label>
      <label className="field"><span>النتيجة - Examination *</span><input name="examination" required /></label>
      <label className="field"><span>التاريخ - Date DD/MM/YY *</span><input name="resultDate" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
      <button className="primary" disabled={saving}><LockKeyhole />حفظ النتيجة</button>
    </form>}
    {canAdd && upload && <form className="lab-form upload-form" onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget; const fd = new FormData(form);
      const picked = Array.from(form.querySelector<HTMLInputElement>("input[type=file]")?.files || []); const tests = fd.getAll("tests").map(String);
      if (!picked.length) return; if (!tests.length) { window.alert("اختاري التحاليل التي تمت في هذا الملف"); return; }
      if (await upload(picked, tests, String(fd.get("resultDate") || ""))) form.reset(); }}>
      <label className="field"><span>ملف نتائج التحاليل (PDF أو صورة، حتى 10 ميجابايت) *</span><input type="file" name="files" accept={FILE_ACCEPT} multiple required /></label>
      <label className="field"><span>تاريخ النتائج *</span><input name="resultDate" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
      <TestPicker required />
      <button className="primary" disabled={saving}>رفع الملف</button>
    </form>}
    {files.length > 0 && <FileList files={files} title="كل ملفات التحاليل المرفقة بهذا الملف" />}
    <div className="lab-table"><div className="lab-row lab-head"><b>التحليل<br/>Investigation</b><b>النتيجة<br/>Examination</b><b>التاريخ<br/>Date DD/MM/YY</b></div>
      {investigations.map(([en, ar]) => {
        const entries = labs.filter((lab) => lab.investigation === en);
        const docs = files.filter((f) => (f.tests || []).includes(en));
        return <div className="lab-row" key={en}><strong>{en}<small>{ar}</small></strong>
          <span>{entries.map((entry) => <em key={entry.id}>{entry.examination}</em>)}{docs.map((f) => <a key={f.id} className="lab-doc" href={`/api/attachments?id=${f.id}`} target="_blank" rel="noopener noreferrer">عرض النتيجة ({f.contentType === "application/pdf" ? "PDF" : "صورة"})</a>)}{!entries.length && !docs.length && <i>لم تُسجل نتيجة<br/>Not entered yet</i>}</span>
          <time>{entries.length || docs.length ? <>{entries.map((entry) => <em key={entry.id}>{formatDate(entry.resultDate)}</em>)}{docs.map((f) => <em key={f.id}>{f.resultDate ? formatDate(f.resultDate) : "—"}</em>)}</> : "—"}</time></div>;
      })}
    </div>
  </section>;
}

export function PatientRecord({ pregnancy, visits, labs, progress, files = [], compact = false }: { pregnancy: Pregnancy; visits: Visit[]; labs: LabResult[]; progress?: PackageProgress | null; files?: Attachment[]; compact?: boolean }) {
  const slots = progress?.visitsTotal || 10;
  const week = useMemo(() => Math.max(1, Math.min(40, Math.floor((Date.now() - new Date(pregnancy.lastMenstrualPeriod).getTime()) / 604800000) + 1)), [pregnancy.lastMenstrualPeriod]);
  const monthlyVisits = visits.filter((v) => v.visitType === "monthly").sort((a, b) => a.visitDate.localeCompare(b.visitDate)).map((v, index) => ({ ...v, visitNumber: v.visitNumber || index + 1 }));
  const emergencyVisits = visits.filter((v) => v.visitType === "emergency");
  return <div className={compact ? "patient-view compact" : "patient-view"}>{!compact && <RecordHeader pregnancy={pregnancy} />}
    <PackageCard progress={progress} />
    <section className="journey"><div className="journey-top"><div><p className="eyebrow">رحلة الحمل</p><h2>الأسبوع {week} من 40</h2></div><strong>{Math.ceil(week / 4.4)}<small>الشهر</small></strong></div><Progress value={(week / 40) * 100} /><div className="months">{Array.from({ length: 9 }, (_, i) => <span key={i} className={i < Math.ceil(week / 4.4) ? "done" : ""}>{i + 1}</span>)}</div></section>
    <section className="info-grid"><Info label="العمر - Age" value={pregnancy.age} /><Info label="الجنسية - Nationality" value={pregnancy.nationality} /><Info label="الطبيب - Doctor" value={pregnancy.doctorName} /><Info label="آخر دورة - LMP" value={formatDate(pregnancy.lastMenstrualPeriod)} /><Info label="موعد الولادة حسب الدورة - EDD (LMP)" value={formatDate(pregnancy.estimatedDueDate)} /><Info label="موعد الولادة حسب السونار - EDD (US)" value={pregnancy.eddUltrasound ? formatDate(String(pregnancy.eddUltrasound)) : "—"} /><Info label="التاريخ الولادي G / P / +" value={`${pregnancy.gravida || 0} / ${pregnancy.para || 0} / ${pregnancy.abortions || 0}`} /><Info label="التاريخ المرضي السابق" value={pregnancy.chronicDiseases || "لا يوجد مسجل"} /><Info label="التاريخ الجراحي السابق" value={pregnancy.pastSurgicalHistory || "لا يوجد مسجل"} /><Info label="ملاحظات التاريخ الولادي" value={pregnancy.previousPregnancyNotes || "لا يوجد مسجل"} /></section>
    <section className="timeline"><div className="section-heading"><div><h2>زيارات متابعة الحمل - A.N.C Visits</h2><p>{slots} {slots === 1 ? "زيارة" : "زيارات"} حسب الباقة؛ كل زيارة محفوظة للقراءة فقط</p></div><Badge variant="secondary">{monthlyVisits.length} / {slots}</Badge></div>
      <div className="visit-slots">{Array.from({ length: slots }, (_, index) => { const item = monthlyVisits.find((v) => v.visitNumber === index + 1); return item ? <VisitCard key={item.id} visit={item} progress={progress} files={files.filter((f) => f.visitId === item.id)} /> : <div className="empty-visit" key={index}><span>{index + 1}</span><div><b>VISIT {index + 1} - الزيارة {index + 1}</b><small>بانتظار إضافة الطبيب - Not entered yet</small></div><LockKeyhole /></div>; })}</div>
    </section>
    {emergencyVisits.length > 0 && <section className="timeline emergency-list"><div className="section-heading"><div><h2>زيارات الطوارئ - Emergency Visits</h2><p>سجل إضافي مستقل لا يستهلك من زيارات الباقة</p></div><Badge variant="destructive">{emergencyVisits.length}</Badge></div>{emergencyVisits.map((v) => <VisitCard key={v.id} visit={v} files={files.filter((f) => f.visitId === v.id)} />)}</section>}
    <LabSection pregnancyId={pregnancy.id} labs={labs} files={files} />
  </div>;
}
