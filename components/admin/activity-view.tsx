"use client";

import { useEffect, useState } from "react";
import { api, fmtDateTime } from "@/lib/client";
import { Empty } from "./ui";

type Entry = { kind: "visit" | "lab" | "file"; createdAt: string; detail: string; date: string; pregnancyId: number; patientName: string; mrn: string; author: string };
type Audit = { id: number; actor: string; action: string; target: string; detail: string; createdAt: string };
const ACTIONS: Record<string, string> = { approve: "موافقة على طلب", reject: "رفض طلب", suspend: "إيقاف حساب", activate: "إعادة تفعيل حساب", reset: "إعادة تعيين الدخول", reassign: "نقل ملف إلى طبيب آخر", regenerate_invite: "إلغاء ربط مريضة وإصدار رمز جديد" };

function describe(e: Entry) {
  if (e.kind === "visit") return e.detail === "emergency" ? "زيارة طوارئ" : "زيارة متابعة";
  if (e.kind === "lab") return `نتيجة تحليل — ${e.detail}`;
  return "ملف حمل جديد";
}

export default function ActivityView({ openFile, notify }: { openFile: (id: number) => void; notify: (kind: "success" | "error", text: string) => void }) {
  const [data, setData] = useState<{ entries: Entry[]; audit: Audit[] } | null>(null);
  useEffect(() => { api<{ entries: Entry[]; audit: Audit[] }>("/api/admin/activity").then(setData).catch((e) => notify("error", e.message)); }, []);
  if (!data) return <div className="loading"><p>جارٍ تحميل السجل…</p></div>;
  return <div className="grid-2" style={{ gridTemplateColumns: "minmax(0,1.5fr) minmax(0,1fr)" }}>
    <section className="panel">
      <h2>آخر الإدخالات</h2><p>كل ما أضافه الأطباء: ملفات وزيارات وتحاليل (الأحدث أولًا)</p>
      {data.entries.length === 0 ? <Empty>لا توجد إدخالات بعد.</Empty> : <div className="rows">{data.entries.map((e, i) => (
        <button className="row-item" key={i} onClick={() => openFile(e.pregnancyId)}>
          <span><b>{e.patientName} <small>· ملف {e.mrn}</small></b><small>{describe(e)} — <span dir="ltr">{e.author}</span></small></span><time>{fmtDateTime(e.createdAt)}</time>
        </button>
      ))}</div>}
    </section>
    <section className="panel">
      <h2>سجل الإدارة</h2><p>قرارات الأدمن على المستخدمين والملفات</p>
      {data.audit.length === 0 ? <Empty>لم تُنفَّذ إجراءات إدارية بعد.</Empty> : <ul className="log">{data.audit.map((a) => (
        <li key={a.id}><b>{ACTIONS[a.action] || a.action}</b> — <span dir="ltr">{a.target}</span>{a.detail && <small>{a.detail}</small>}<small>بواسطة <span dir="ltr">{a.actor}</span> · {fmtDateTime(a.createdAt)}</small></li>
      ))}</ul>}
    </section>
  </div>;
}
