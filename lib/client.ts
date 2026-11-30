export async function api<T = Record<string, unknown>>(path: string, body?: Record<string, unknown>): Promise<T> {
  const response = await fetch(path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined);
  const data = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (response.status === 401 && !path.startsWith("/api/auth")) { window.location.href = "/login"; throw new Error("انتهت الجلسة"); }
  if (!response.ok) throw new Error(String(data.error || "تعذر إتمام العملية"));
  return data as T;
}

const locale = "ar-SA-u-ca-gregory-nu-latn";
export function fmtMonth(ym: string) {
  return new Intl.DateTimeFormat(locale, { month: "short" }).format(new Date(`${ym}-15T12:00:00`));
}
export function fmtDay(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value.slice(0, 10)}T12:00:00`));
}
export function fmtDateTime(value?: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Riyadh" }).format(new Date(value));
}
export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]) {
  const body = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + body], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = filename; link.click();
  URL.revokeObjectURL(url);
}
