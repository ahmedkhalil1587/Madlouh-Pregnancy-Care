"use client";

import { FormEvent, useEffect, useState } from "react";
import { Baby, CalendarDays, ClipboardPlus, FolderOpen, HeartPulse, LockKeyhole, Plus, ShieldCheck, TriangleAlert, UserRound } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AppShell } from "@/components/app-shell";
import { PatientRecord, RecordHeader, LabSection, FILE_ACCEPT, TestPicker, type Attachment, type PackageCatalogItem, type PackageProgress, type Pregnancy, type Visit, type LabResult } from "@/components/patient-record-view";

type Role = "doctor" | "patient" | "admin" | null;
type Dashboard = { user: { displayName: string; email: string; role: Role }; pregnancies?: Pregnancy[]; visits?: Visit[]; labs?: LabResult[]; progress?: Record<number, PackageProgress | null>; attachments?: Attachment[]; packages?: PackageCatalogItem[] };

const fieldClass = "field";
const today = new Date().toISOString().slice(0, 10);

async function api(path: string, body?: Record<string, unknown>) {
  const response = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  const data = await response.json() as Record<string, unknown>;
  if (!response.ok) throw new Error(String(data.error || "تعذر إتمام العملية"));
  return data;
}

function collect(form: HTMLFormElement) {
  const fd = new FormData(form); fd.delete("files"); fd.delete("tests");
  return Object.fromEntries(fd.entries());
}
function pickedFiles(form: HTMLFormElement) {
  return Array.from(form.querySelector<HTMLInputElement>("input[type=file][name=files]")?.files || []);
}
type UploadMeta = { tests: string[]; resultDate: string };
function pickedMeta(form: HTMLFormElement, fallbackDate: string): UploadMeta {
  return { tests: new FormData(form).getAll("tests").map(String), resultDate: fallbackDate };
}
async function uploadFiles(pregnancyId: number, visitId: number | null, files: File[], meta: UploadMeta) {
  const fd = new FormData(); fd.set("pregnancyId", String(pregnancyId)); if (visitId) fd.set("visitId", String(visitId));
  meta.tests.forEach((t) => fd.append("tests", t)); if (meta.resultDate) fd.set("resultDate", meta.resultDate);
  files.forEach((f) => fd.append("files", f));
  const response = await fetch("/api/attachments", { method: "POST", body: fd });
  const out = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) throw new Error(String(out.error || "تعذر رفع الملف"));
}

export default function PregnancyApp({ authName }: { authName: string }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState("records");

  const load = async () => {
    try {
      const next = await api("/api/me") as unknown as Dashboard;
      setData(next);
      if (!selectedId && next.pregnancies?.length) setSelectedId(next.pregnancies[0].id);
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر تحميل الملف"); }
  };
  useEffect(() => { void load(); }, []);

  const run = async (path: string, payload: Record<string, unknown>, success: string, form?: HTMLFormElement, files: File[] = [], meta: UploadMeta = { tests: [], resultDate: "" }) => {
    setSaving(true); setError(""); setNotice("");
    try {
      const out = await api(path, payload);
      let message = success;
      if (files.length) {
        try { await uploadFiles(Number(payload.pregnancyId), Number(out.visitId) || null, files, meta); message += " · وتم رفع الملفات"; }
        catch (e) { setError(`تم حفظ الزيارة لكن تعذر رفع الملف: ${e instanceof Error ? e.message : ""}`); }
      }
      setNotice(message); form?.reset(); await load(); return true;
    } catch (e) { setError(e instanceof Error ? e.message : "تعذر الحفظ"); return false; }
    finally { setSaving(false); }
  };
  const uploadOnly = async (pregnancyId: number, files: File[], meta: UploadMeta) => {
    setSaving(true); setError(""); setNotice("");
    try { await uploadFiles(pregnancyId, null, files, meta); setNotice("تم رفع ملف التحاليل وحفظه"); await load(); return true; }
    catch (e) { setError(e instanceof Error ? e.message : "تعذر رفع الملف"); return false; }
    finally { setSaving(false); }
  };
  const createFile = async (path: string, payload: Record<string, unknown>, success: string, form?: HTMLFormElement) => {
    if (await run(path, payload, success, form)) setView("records");
  };

  if (!data) return <div className="loading"><Baby /><p>يتم تجهيز سجل المتابعة…</p></div>;

  const pregnancies = data.pregnancies || [];
  const visits = data.visits || [];
  const labs = data.labs || [];
  const selected = pregnancies.find((p) => p.id === selectedId) || pregnancies[0];
  const selectedVisits = selected ? visits.filter((v) => v.pregnancyId === selected.id) : [];
  const selectedLabs = selected ? labs.filter((lab) => lab.pregnancyId === selected.id) : [];
  const progress = selected ? data.progress?.[selected.id] || null : null;
  const catalog = data.packages || [];
  const selectedFiles = selected ? (data.attachments || []).filter((f) => f.pregnancyId === selected.id) : [];
  const emergencyCount = visits.filter((v) => v.visitType === "emergency").length;

  return (
    <AppShell nav={[{ id: "records", label: "ملفات المراجعات", icon: <FolderOpen />, badge: undefined }, { id: "new", label: "إضافة ملف حمل", icon: <Plus /> }]}
      active={view} onSelect={(id) => { setView(id); setNotice(""); setError(""); }} user={data.user.displayName || authName} roleLabel="طبيب">
      <WebMcpBridge pregnancy={selected} visits={selectedVisits} />
      {notice && <div className="notice success">{notice}</div>}
      {error && <div className="notice error">{error}</div>}
      <section className="stats"><Stat icon={<UserRound />} label="ملفات الحمل" value={pregnancies.length} /><Stat icon={<CalendarDays />} label="الزيارات المحفوظة" value={visits.length} /><Stat icon={<TriangleAlert />} label="زيارات الطوارئ" value={emergencyCount} /></section>
      {view === "new" ? <PregnancyForm run={createFile} saving={saving} catalog={catalog} /> : (
        !pregnancies.length ? <EmptyDoctor /> : <div className="records-layout">
          <aside className="patient-list"><h2>المراجعات</h2>{pregnancies.map((p) => <button key={p.id} className={p.id === selected?.id ? "patient active" : "patient"} onClick={() => setSelectedId(p.id)}><span>{String(p.patientName).slice(0,1)}</span><div><b>{p.patientName}</b><small>ملف {p.medicalRecordNumber}</small></div></button>)}</aside>
          {selected && <section className="record"><RecordHeader pregnancy={selected} />
            <PackagePicker pregnancyId={selected.id} current={progress} catalog={catalog} run={run} saving={saving} key={`pk${selected.id}`} />
            <Tabs defaultValue="timeline" dir="rtl" key={selected.id}><TabsList className="record-tabs"><TabsTrigger value="timeline">سجل الزيارات</TabsTrigger><TabsTrigger value="labs">نتائج التحاليل</TabsTrigger><TabsTrigger value="monthly">زيارة متابعة</TabsTrigger><TabsTrigger value="emergency">زيارة طوارئ</TabsTrigger></TabsList>
              <TabsContent value="timeline"><PatientRecord pregnancy={selected} visits={selectedVisits} labs={selectedLabs} progress={progress} files={selectedFiles} compact /></TabsContent>
              <TabsContent value="labs"><LabSection pregnancyId={selected.id} labs={selectedLabs} files={selectedFiles} progress={progress} canAdd upload={(f, tests, resultDate) => uploadOnly(selected.id, f, { tests, resultDate })} saving={saving} /></TabsContent>
              <TabsContent value="monthly"><VisitForm pregnancyId={selected.id} type="monthly" visitNumber={selectedVisits.filter((v) => v.visitType === "monthly").length + 1} progress={progress} files={selectedFiles} run={run} saving={saving} /></TabsContent>
              <TabsContent value="emergency"><VisitForm pregnancyId={selected.id} type="emergency" progress={progress} files={selectedFiles} run={run} saving={saving} /></TabsContent>
            </Tabs>
          </section>}
        </div>
      )}
    </AppShell>
  );
}

function WebMcpBridge({ pregnancy, visits }: { pregnancy?: Pregnancy; visits: Visit[] }) {
  useEffect(() => {
    const modelContext = (document as Document & { modelContext?: { registerTool: (tool: unknown, options?: { signal?: AbortSignal }) => void | Promise<void> } }).modelContext;
    if (!modelContext?.registerTool || !pregnancy) return;
    const lifecycle = new AbortController();
    void Promise.resolve(modelContext.registerTool({
      name: "read_current_pregnancy_summary",
      title: "قراءة ملخص الحمل الحالي",
      description: "يعرض ملخص ملف الحمل المفتوح وعدد زيارات المتابعة والطوارئ دون تغيير أي بيانات.",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute() {
        return {
          patientName: pregnancy.patientName,
          medicalRecordNumber: pregnancy.medicalRecordNumber,
          estimatedDueDate: pregnancy.estimatedDueDate,
          monthlyVisits: visits.filter((v) => v.visitType === "monthly").length,
          emergencyVisits: visits.filter((v) => v.visitType === "emergency").length,
          latestVisitDate: visits[0]?.visitDate || null,
        };
      },
    }, { signal: lifecycle.signal })).catch(() => undefined);
    return () => lifecycle.abort();
  }, [pregnancy, visits]);
  return null;
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) { return <article className="stat"><span>{icon}</span><div><strong>{value}</strong><small>{label}</small></div></article>; }

function PregnancyForm({ run, saving, catalog }: { run: Function; saving: boolean; catalog: PackageCatalogItem[] }) {
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); run("/api/pregnancies", collect(e.currentTarget), "تم إنشاء ملف الحمل وحفظه نهائيًا", e.currentTarget); };
  return <form className="form-card" onSubmit={submit}><div className="form-title"><span><UserRound /></span><div><h2>برنامج متابعة الحمل - A.N.C</h2><p>الخانات مطابقة للملف الورقي المرفق.</p></div></div>
    <FieldSet title="بيانات المراجعة"><Input name="patientName" label="الاسم - Name" required /><Input name="medicalRecordNumber" label="رقم الملف - File No" required /><Input name="age" label="العمر - Age" type="number" min="10" max="65" required /><Input name="nationality" label="الجنسية - Nationality" required /><Input name="doctorName" label="الطبيب - Doctor" required /><Input name="mobile" label="رقم الجوال (اختياري)" /><Select name="pregnancyRisk" label="مستوى الخطورة" options={["منخفض", "متوسط", "مرتفع"]} /></FieldSet>
    <FieldSet title="بيانات الحمل والتاريخ المرضي"><Input name="lastMenstrualPeriod" label="آخر دورة - LMP" type="date" required onChange={(e) => { const d = new Date(`${e.currentTarget.value}T12:00:00`); const edd = e.currentTarget.form?.elements.namedItem("estimatedDueDate") as HTMLInputElement | null; if (edd && !isNaN(d.getTime())) { d.setDate(d.getDate() + 280); edd.value = d.toISOString().slice(0, 10); } }} /><Input name="estimatedDueDate" label="موعد الولادة حسب الدورة - EDD (LMP)" type="date" required /><Input name="eddUltrasound" label="موعد الولادة حسب السونار - EDD (US) — اختياري" type="date" /><Input name="gravida" label="G - عدد مرات الحمل" type="number" defaultValue="1" /><Input name="para" label="P - عدد الولادات" type="number" defaultValue="0" /><Input name="abortions" label="+ - عدد الإجهاضات" type="number" defaultValue="0" /><Text name="previousPregnancyNotes" label="ملاحظات التاريخ الولادي - Obstetric History" /><Text name="chronicDiseases" label="التاريخ المرضي السابق - Past Medical History" /><Text name="pastSurgicalHistory" label="التاريخ الجراحي السابق - Past Surgical History" /></FieldSet>
    <FieldSet title="باقة المتابعة"><label className="field full"><span>الباقة المفعّلة لهذه المريضة *</span><select name="packageCode" required defaultValue="">
      <option value="" disabled>اختاري الباقة…</option>{catalog.map((p) => <option key={p.code} value={p.code}>{p.nameAr} — {p.price.toLocaleString("en-US")} ر.س ({p.items.find((i) => i.serviceCode === "10104")?.qty || 0} زيارات)</option>)}</select></label></FieldSet>
    <LockNote /><button className="primary wide" disabled={saving}><LockKeyhole />{saving ? "جارٍ الحفظ…" : "حفظ وإنشاء الملف"}</button>
  </form>;
}

function VisitForm({ pregnancyId, type, visitNumber = 0, progress, files = [], run, saving }: { files?: Attachment[]; pregnancyId: number; type: "monthly" | "emergency"; visitNumber?: number; progress?: PackageProgress | null; run: Function; saving: boolean }) {
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); if (pickedFiles(e.currentTarget).length && !new FormData(e.currentTarget).getAll("tests").length) { window.alert("اختاري التحاليل التي تمت في الملف المرفق قبل الحفظ"); return; } const services = Array.from(e.currentTarget.querySelectorAll<HTMLInputElement>("input[name=svc]:checked")).map((i) => i.value); run("/api/visits", { ...collect(e.currentTarget), pregnancyId, visitType: type, services }, "تم حفظ الزيارة وقفلها نهائيًا", e.currentTarget, pickedFiles(e.currentTarget), pickedMeta(e.currentTarget, String(new FormData(e.currentTarget).get("visitDate") || ""))); };
  const limit = progress?.visitsTotal || 10;
  if (type === "monthly" && visitNumber > limit) return <div className="empty"><ShieldCheck /><h3>{progress ? `اكتملت زيارات ${progress.nameAr}` : "اكتملت الزيارات العشر"}</h3><p>لا يمكن حذف أو استبدال أي زيارة محفوظة. ما زال بالإمكان إضافة زيارات الطوارئ ونتائج التحاليل.</p></div>;
  return <form className="form-card inner" onSubmit={submit}><div className="form-title"><span className={type === "emergency" ? "danger-icon" : ""}>{type === "emergency" ? <TriangleAlert /> : <HeartPulse />}</span><div><h2>{type === "emergency" ? "زيارة طوارئ - Emergency Visit" : `الزيارة ${visitNumber} من 10 - VISIT ${visitNumber}`}</h2><p>تُضاف إلى الملف نفسه وتُقفل بعد الحفظ دون تغيير أي زيارة سابقة.</p></div></div>
    {type === "emergency" && <FieldSet title="سبب الطوارئ"><Text name="emergencyReason" label="الشكوى الرئيسية ووقت بدايتها" required /><Text name="emergencyOutcome" label="الإجراء والنتيجة أو التحويل" required /></FieldSet>}
    <FieldSet title="بيانات الزيارة - Visit Information"><Input name="visitDate" label="التاريخ - Date" type="date" defaultValue={today} required /><Text name="complaint" label="الشكوى - C/O" /><Input name="bloodPressure" label="ضغط الدم - BP" placeholder="120/80" /><Input name="bValue" label="B" /><Input name="weightKg" label="الوزن - WT" type="number" step="0.1" /><Text name="examination" label="الفحص - Examination" /><Text name="investigation" label="الاستقصاءات - Investigation" /><Text name="treatment" label="العلاج - Treatment" /><Input name="nextVisitDate" label="موعد الزيارة القادمة" type="date" /></FieldSet>
    {type === "monthly" && progress && <FieldSet title="خدمات الباقة المقدّمة في هذه الزيارة"><div className="svc-list full">
      {progress.items.map((i) => { const left = i.qty - i.used; const isVisit = i.serviceCode === "10104";
        return <label key={i.serviceCode} className={left <= 0 ? "svc off" : "svc"}><input type="checkbox" name="svc" value={i.serviceCode} defaultChecked={isVisit} disabled={isVisit || left <= 0} />
          <span dir="ltr">{i.name}</span><b>{isVisit ? "تُحسب تلقائيًا" : `متبقي ${Math.max(0, left)} من ${i.qty}`}</b></label>; })}</div></FieldSet>}
    <FieldSet title="موعد الولادة وملف التحاليل"><Input name="eddUltrasound" label="موعد الولادة حسب السونار - EDD (US)" type="date" />
      <label className="field full"><span>إرفاق ملف التحاليل (PDF أو صورة، حتى 10 ميجابايت، حتى 5 ملفات)</span><input type="file" name="files" accept={FILE_ACCEPT} multiple /></label>
      <div className="full"><TestPicker files={files} progress={progress} /></div></FieldSet>
    <LockNote /><button className={type === "emergency" ? "primary danger wide" : "primary wide"} disabled={saving}><LockKeyhole />{saving ? "جارٍ الحفظ…" : "حفظ الزيارة وقفلها"}</button>
  </form>;
}

function FieldSet({ title, children }: { title: string; children: React.ReactNode }) { return <fieldset><legend>{title}</legend><div className="fields">{children}</div></fieldset>; }
function Input({ label, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) { return <label className={fieldClass}><span>{label}{props.required && " *"}</span><input {...props} /></label>; }
function Text({ label, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) { return <label className={`${fieldClass} full`}><span>{label}{props.required && " *"}</span><textarea rows={3} {...props} /></label>; }
function Select({ label, options, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: string[] }) { return <label className={fieldClass}><span>{label}</span><select {...props}>{options.map((o) => <option key={o}>{o}</option>)}</select></label>; }
function LockNote() { return <div className="lock-note"><LockKeyhole /><p><b>تأكيد الحفظ النهائي</b><br/>بعد الضغط على الحفظ لن يمكن تعديل هذا السجل أو حذفه.</p></div>; }
function EmptyDoctor() { return <div className="empty tall"><ClipboardPlus /><h3>لا توجد ملفات حمل</h3><p>ابدئي بإضافة بيانات المراجعة والحمل الحالي.</p></div>; }

function PackagePicker({ pregnancyId, current, catalog, run, saving }: { pregnancyId: number; current: PackageProgress | null; catalog: PackageCatalogItem[]; run: Function; saving: boolean }) {
  const [code, setCode] = useState(current?.code || "");
  const [open, setOpen] = useState(!current);
  if (!open) return <div className="package-picker"><span>باقة المتابعة: <b>{current?.nameAr}</b></span><button type="button" className="ghost" onClick={() => setOpen(true)}>تغيير الباقة</button></div>;
  return <div className="package-picker"><label>باقة المتابعة
    <select value={code} onChange={(e) => setCode(e.target.value)}><option value="" disabled>اختاري الباقة…</option>{catalog.map((p) => <option key={p.code} value={p.code}>{p.nameAr} — {p.price.toLocaleString("en-US")} ر.س</option>)}</select></label>
    <button type="button" className="primary" disabled={saving || !code || code === current?.code}
      onClick={async () => { if (await run("/api/pregnancy-package", { pregnancyId, packageCode: code }, "تم تفعيل الباقة للمريضة")) setOpen(false); }}>{current ? "حفظ التغيير" : "تفعيل الباقة"}</button>
    {current && <button type="button" className="ghost" onClick={() => setOpen(false)}>إلغاء</button>}</div>;
}
