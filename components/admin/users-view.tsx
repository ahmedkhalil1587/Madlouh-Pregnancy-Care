"use client";

import { useEffect, useMemo, useState } from "react";
import { Ban, Check, Download, Info, KeyRound, RotateCcw, X } from "lucide-react";
import { api, downloadCsv, fmtDateTime } from "@/lib/client";
import { ConfirmButton, Empty, ROLE_LABEL, RoleChip, STATUS_LABEL, StatusChip } from "./ui";

export type AdminUser = { id: string; email: string; name: string; role: string; status: string; createdAt: string; lastLoginAt: string | null; doctorFiles: number; linkedFiles: number };
type Filter = "all" | "pending" | "doctor" | "patient" | "suspended";

export default function UsersView({ initialFilter, onPending, notify }: { initialFilter: Filter; onPending: (n: number) => void; notify: (kind: "success" | "error", text: string) => void }) {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");

  const load = async () => {
    const result = await api<{ users: AdminUser[] }>("/api/admin/users");
    setUsers(result.users);
    onPending(result.users.filter((u) => u.status === "pending").length);
  };
  useEffect(() => { load().catch((e) => notify("error", e.message)); }, []);

  const act = async (user: AdminUser, action: string, done: string) => {
    setBusy(`${user.id}:${action}`);
    try { await api("/api/admin/users", { userId: user.id, action }); notify("success", done); await load(); }
    catch (e) { notify("error", e instanceof Error ? e.message : "تعذر تنفيذ الإجراء"); }
    finally { setBusy(""); }
  };

  const counts = useMemo(() => ({
    all: users?.length || 0,
    pending: users?.filter((u) => u.status === "pending").length || 0,
    doctor: users?.filter((u) => u.role === "doctor" && u.status !== "pending").length || 0,
    patient: users?.filter((u) => u.role === "patient").length || 0,
    suspended: users?.filter((u) => u.status === "suspended").length || 0,
  }), [users]);

  const shown = (users || []).filter((u) => {
    if (filter === "pending" && u.status !== "pending") return false;
    if (filter === "doctor" && !(u.role === "doctor" && u.status !== "pending")) return false;
    if (filter === "patient" && u.role !== "patient") return false;
    if (filter === "suspended" && u.status !== "suspended") return false;
    const q = query.trim().toLowerCase();
    return !q || u.name.toLowerCase().includes(q) || u.email.includes(q);
  });

  const tabs: [Filter, string][] = [["all", "الكل"], ["pending", "طلبات بانتظار الموافقة"], ["doctor", "الأطباء"], ["patient", "المريضات"], ["suspended", "الموقوفون"]];
  if (!users) return <div className="loading"><p>جارٍ تحميل المستخدمين…</p></div>;

  return <>
    <div className="toolbar">
      <div className="seg">{tabs.map(([id, label]) => (
        <button key={id} className={filter === id ? "on" : ""} onClick={() => setFilter(id)}>{label}{id === "pending" && counts.pending > 0 ? <b>{counts.pending}</b> : id !== "pending" ? <span style={{ opacity: .55, fontSize: 12 }}>{counts[id]}</span> : null}</button>
      ))}</div>
      <input placeholder="بحث بالاسم أو البريد" value={query} onChange={(e) => setQuery(e.target.value)} />
      <button className="btn grow" onClick={() => downloadCsv("users.csv", [["الاسم", "البريد", "النوع", "الحالة", "تاريخ الطلب", "آخر دخول"], ...shown.map((u) => [u.name, u.email, ROLE_LABEL[u.role], STATUS_LABEL[u.status], u.createdAt, u.lastLoginAt])])}><Download />تصدير CSV</button>
    </div>
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>المستخدم</th><th>النوع</th><th>الحالة</th><th>تاريخ الطلب</th><th>آخر دخول</th><th>الملفات</th><th>الإجراءات</th></tr></thead>
      <tbody>
        {shown.length === 0 && <tr><td colSpan={7}><Empty>{filter === "pending" ? "لا توجد طلبات بانتظار الموافقة." : "لا يوجد مستخدمون مطابقون."}</Empty></td></tr>}
        {shown.map((u) => {
          const isBusy = busy.startsWith(`${u.id}:`);
          return <tr key={u.id} className={u.status === "pending" ? "pending" : ""}>
            <td><b>{u.name}</b><span className="sub">{u.email}</span></td>
            <td><RoleChip role={u.role} /></td>
            <td><StatusChip status={u.status} /></td>
            <td className="num">{fmtDateTime(u.createdAt)}</td>
            <td className="num">{fmtDateTime(u.lastLoginAt)}</td>
            <td className="num">{u.role === "doctor" ? `${u.doctorFiles} ملف` : u.role === "patient" ? (u.linkedFiles ? `${u.linkedFiles} مرتبط` : "غير مرتبطة") : "—"}</td>
            <td><div className="acts">
              {u.status === "pending" && <>
                <button className="btn solid" disabled={isBusy} onClick={() => act(u, "approve", `تمت الموافقة على ${u.name}`)}><Check />موافقة</button>
                <ConfirmButton label="رفض" confirmLabel="تأكيد الرفض" icon={<X />} disabled={isBusy} onConfirm={() => act(u, "reject", "تم رفض الطلب")} />
              </>}
              {u.status === "suspended" && <button className="btn" disabled={isBusy} onClick={() => act(u, "activate", "تم تفعيل الحساب")}><RotateCcw />تفعيل</button>}
              {u.status !== "pending" && <ConfirmButton label="إعادة تعيين الدخول" confirmLabel="تأكيد" icon={<KeyRound />} disabled={isBusy} onConfirm={() => act(u, "reset", "تم إنهاء جلسات المستخدم ومسح محاولات الرمز")} />}
              {u.status === "active" && u.role !== "admin" && <ConfirmButton label="إيقاف" confirmLabel="تأكيد الإيقاف" icon={<Ban />} disabled={isBusy} onConfirm={() => act(u, "suspend", "تم إيقاف الحساب")} />}
            </div></td>
          </tr>;
        })}
      </tbody>
    </table></div>
    <p className="note"><Info size={18} /><span>لا توجد كلمات مرور في النظام؛ الدخول برمز يصل إلى البريد. <b>إعادة تعيين الدخول</b> تُخرج المستخدم من كل أجهزته وتمسح محاولات الرمز المنتهية، فيطلب رمزًا جديدًا ويدخل من جديد. الطبيب الذي يُرفض طلبه أو تُلغى صلاحيته يبقى ما سجّله من ملفات محفوظًا.</span></p>
  </>;
}
