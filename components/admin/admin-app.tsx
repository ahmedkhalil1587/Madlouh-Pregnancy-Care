"use client";

import { useState } from "react";
import { FolderOpen, History, LayoutDashboard, Users } from "lucide-react";
import { AppShell, type NavItem } from "@/components/app-shell";
import DashboardView from "./dashboard-view";
import UsersView from "./users-view";
import FilesView from "./files-view";
import ActivityView from "./activity-view";

export default function AdminApp({ name }: { name: string }) {
  const [view, setView] = useState("dashboard");
  const [fileId, setFileId] = useState<number | null>(null);
  const [usersFilter, setUsersFilter] = useState<"all" | "pending">("all");
  const [pending, setPending] = useState(0);
  const [flash, setFlash] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const notify = (kind: "success" | "error", text: string) => { setFlash({ kind, text }); if (kind === "success") setTimeout(() => setFlash(null), 4000); };
  const openFile = (id: number) => { setFileId(id); setView("files"); };
  const select = (id: string) => { setView(id); setFlash(null); if (id === "files") setFileId(null); if (id === "users") setUsersFilter("all"); };
  const goPending = () => { setUsersFilter("pending"); setView("users"); setFlash(null); };

  const nav: NavItem[] = [
    { id: "dashboard", label: "لوحة التحكم", icon: <LayoutDashboard /> },
    { id: "users", label: "المستخدمون", icon: <Users />, badge: pending },
    { id: "files", label: "ملفات الحمل", icon: <FolderOpen /> },
    { id: "activity", label: "سجل الإدخالات", icon: <History /> },
  ];

  return (
    <AppShell nav={nav} active={view} onSelect={select} user={name} roleLabel="مسؤول النظام">
      {flash && <div className={`notice ${flash.kind}`}>{flash.text}</div>}
      {view === "dashboard" && <DashboardView openFile={openFile} goUsers={goPending} onPending={setPending} />}
      {view === "users" && <UsersView key={usersFilter} initialFilter={usersFilter} onPending={setPending} notify={notify} />}
      {view === "files" && <FilesView fileId={fileId} setFileId={setFileId} notify={notify} />}
      {view === "activity" && <ActivityView openFile={openFile} notify={notify} />}
    </AppShell>
  );
}
