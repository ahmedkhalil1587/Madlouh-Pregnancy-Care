"use client";

import { ReactNode, useEffect, useState } from "react";

export const ROLE_LABEL: Record<string, string> = { admin: "أدمن", doctor: "طبيب", patient: "مريضة" };
export const STATUS_LABEL: Record<string, string> = { active: "مفعّل", pending: "بانتظار الموافقة", suspended: "موقوف" };

export function RoleChip({ role }: { role: string }) {
  return <span className={role === "admin" ? "chip plum" : "chip"}>{ROLE_LABEL[role] || role}</span>;
}
export function StatusChip({ status }: { status: string }) {
  const cls = status === "active" ? "ok" : status === "pending" ? "warn" : "bad";
  return <span className={`chip ${cls}`}>{STATUS_LABEL[status] || status}</span>;
}
export function RiskChip({ risk }: { risk: string }) {
  return <span className={`chip ${risk === "مرتفع" ? "bad" : risk === "متوسط" ? "warn" : "ok"}`}>{risk || "منخفض"}</span>;
}

export function ConfirmButton({ label, confirmLabel = "تأكيد", onConfirm, icon, disabled }: { label: string; confirmLabel?: string; onConfirm: () => void; icon?: ReactNode; disabled?: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button className={armed ? "btn danger armed" : "btn danger"} disabled={disabled} onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>
      {icon}{armed ? confirmLabel : label}
    </button>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty-line">{children}</p>;
}
