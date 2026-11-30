import { env } from "cloudflare:workers";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}

export function emailLayout(title: string, bodyHtml: string): string {
  return `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:480px;margin:auto;padding:24px;text-align:center">
    <p style="color:#6b7280;margin:0 0 8px">بكج متابعة الحمل · مجمع المدلوح الطبي</p>
    <h2 style="margin:0 0 16px;color:#241b28">${escapeHtml(title)}</h2>
    ${bodyHtml}
  </div>`;
}

export async function sendEmail(input: { to: string; subject: string; html: string }): Promise<boolean> {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ from: env.OTP_FROM_EMAIL || "onboarding@resend.dev", to: [input.to], subject: input.subject, html: input.html }),
    });
    return response.ok;
  } catch {
    return false;
  }
}
