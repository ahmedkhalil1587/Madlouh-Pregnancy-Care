"use client";

import { ReactNode, useState } from "react";
import { LogOut, Menu, X } from "lucide-react";

export type NavItem = { id: string; label: string; icon: ReactNode; badge?: number };

export function AppShell({ nav, active, onSelect, user, roleLabel, title, actions, children }: {
  nav: NavItem[]; active: string; onSelect: (id: string) => void; user: string; roleLabel: string; title?: string; actions?: ReactNode; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const current = nav.find((item) => item.id === active);
  const signOut = async () => { await fetch("/api/auth/logout", { method: "POST" }); window.location.href = "/login"; };
  return (
    <div className="layout">
      <header className="mobilebar">
        <button aria-label="القائمة" onClick={() => setOpen(true)}><Menu /></button>
        <strong>{title || current?.label}</strong>
        <img src="/madlouhmed-logo.jfif" alt="" />
      </header>
      {open && <div className="side-overlay" onClick={() => setOpen(false)} />}
      <aside className={open ? "side open" : "side"}>
        <div className="side-brand">
          <img className="side-logo" src="/madlouhmed-logo.jfif" alt="مجمع المدلوح الطبي MadlouhMed" />
          <div><strong>بكج متابعة الحمل</strong><small>Pregnancy Follow-up</small></div>
          <button className="side-close" aria-label="إغلاق" onClick={() => setOpen(false)}><X /></button>
        </div>
        <nav className="side-nav">
          {nav.map((item) => (
            <button key={item.id} className={item.id === active ? "side-link active" : "side-link"} onClick={() => { onSelect(item.id); setOpen(false); }}>
              {item.icon}<span>{item.label}</span>{!!item.badge && <b className="count">{item.badge}</b>}
            </button>
          ))}
        </nav>
        <div className="side-user">
          <span className="avatar">{user.slice(0, 1).toUpperCase()}</span>
          <div><b>{user}</b><small>{roleLabel}</small></div>
          <button aria-label="تسجيل الخروج" title="تسجيل الخروج" onClick={signOut}><LogOut /></button>
        </div>
      </aside>
      <main className="main">
        <div className="page-head"><h1>{title || current?.label}</h1>{actions}</div>
        {children}
      </main>
    </div>
  );
}
