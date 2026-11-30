import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getD1 } from "@/db/raw";
import { SESSION_COOKIE, verifySessionCookieValue } from "@/lib/session";

export type Role = "admin" | "doctor" | "patient";

export type SessionUser = {
  userId: string;
  email: string;
  displayName: string;
  role: Role;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const session = await verifySessionCookieValue(cookieStore.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  const row = await getD1().prepare("SELECT auth_user_id as userId, email, display_name as displayName, role, status, session_version as version FROM users WHERE auth_user_id = ?")
    .bind(session.email).first<SessionUser & { status: string; version: number }>();
  if (!row || row.status !== "active" || row.version !== session.version) return null;
  return { userId: row.userId, email: row.email, displayName: row.displayName, role: row.role };
}

export async function requireSessionUser(returnTo: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (user) return user;
  redirect(`/login?return_to=${encodeURIComponent(safeRelativeReturnPath(returnTo))}`);
}

function safeRelativeReturnPath(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  try {
    const url = new URL(value, "https://app.local");
    if (url.origin !== "https://app.local") return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}
