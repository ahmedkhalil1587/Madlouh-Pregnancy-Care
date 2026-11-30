"use client";

import { FormEvent, useEffect, useState } from "react";
import { Baby, FolderHeart, Link2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PatientRecord, type Attachment, type PackageProgress, type LabResult, type Pregnancy, type Visit } from "@/components/patient-record-view";
import { api } from "@/lib/client";

type Data = { pregnancies: Pregnancy[]; visits: Visit[]; labs: LabResult[]; progress: Record<number, PackageProgress | null>; attachments: Attachment[] };

export default function PatientApp({ name }: { name: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [view, setView] = useState("record");
  const [selected, setSelected] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    const next = await api<Data>("/api/me");
    setData({ pregnancies: next.pregnancies || [], visits: next.visits || [], labs: next.labs || [], progress: (next as unknown as Data).progress || {}, attachments: (next as unknown as Data).attachments || [] });
    if (!next.pregnancies?.length) setView("link");
  };
  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  const claim = async (e: FormEvent) => {
    e.preventDefault(); setSaving(true); setError(""); setNotice("");
    try { await api("/api/claim-patient", { code }); setCode(""); setNotice("تم ربط الملف بحسابك"); await load(); setView("record"); }
    catch (err) { setError(err instanceof Error ? err.message : "تعذر ربط الملف"); }
    finally { setSaving(false); }
  };

  const pregnancies = data?.pregnancies || [];
  const current = pregnancies.find((p) => p.id === selected) || pregnancies[0];

  return (
    <AppShell nav={[{ id: "record", label: "ملف متابعة الحمل", icon: <FolderHeart /> }, { id: "link", label: "ربط ملف جديد", icon: <Link2 /> }]}
      active={view} onSelect={(id) => { setView(id); setError(""); setNotice(""); }} user={name} roleLabel="مريضة">
      {notice && <div className="notice success">{notice}</div>}
      {error && <div className="notice error">{error}</div>}
      {!data ? <div className="loading"><Baby /><p>يتم تجهيز ملفك…</p></div> : view === "link" ? (
        <section className="panel" style={{ maxWidth: 520 }}>
          <h2>اربطي ملفك برمز طبيبتك</h2>
          <p>اطلبي من طبيبتك رمز الملف المكوّن من 10 أحرف. تكتبينه مرة واحدة فيظهر ملفك في حسابك للقراءة فقط.</p>
          <form className="code-form" onSubmit={claim}>
            <label>رمز الملف<input required dir="ltr" maxLength={20} placeholder="XXXXXXXXXX" value={code} onChange={(e) => setCode(e.target.value)} /></label>
            <button className="primary" disabled={saving}><Link2 />{saving ? "جارٍ الربط…" : "ربط الملف"}</button>
          </form>
        </section>
      ) : !current ? null : <>
        {pregnancies.length > 1 && <div className="toolbar"><div className="seg">{pregnancies.map((p) => <button key={p.id} className={p.id === current.id ? "on" : ""} onClick={() => setSelected(p.id)}>{p.patientName}</button>)}</div></div>}
        <PatientRecord pregnancy={current} visits={data.visits.filter((v) => v.pregnancyId === current.id)} labs={data.labs.filter((l) => l.pregnancyId === current.id)} progress={data.progress[current.id]} files={data.attachments.filter((f) => f.pregnancyId === current.id)} />
      </>}
    </AppShell>
  );
}
