import { getSessionUser } from "@/app/auth";

export async function currentAppUser() {
  const auth = await getSessionUser();
  const app = auth ? { authUserId: auth.userId, email: auth.email, displayName: auth.displayName, role: auth.role } : null;
  return { auth, app };
}
export async function requireAdmin() {
  const auth = await getSessionUser();
  return auth && auth.role === "admin" ? auth : null;
}
export function jsonError(message: string, status = 400) { return Response.json({ error: message }, { status }); }
export function clean(value: unknown, max = 2000) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
export function intValue(value: unknown, fallback = 0) { const parsed = Number(value); return Number.isFinite(parsed) ? Math.round(parsed) : fallback; }
