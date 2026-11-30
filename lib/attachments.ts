import { getD1 } from "@/db/raw";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_FILES_PER_UPLOAD = 5;

/** يتحقق من نوع الملف الفعلي من أول بايتات الملف وليس من اسمه فقط */
export function sniffType(bytes: Uint8Array): string | null {
  const hex = (n: number) => Array.from(bytes.slice(0, n)).map((b) => b.toString(16).padStart(2, "0")).join("");
  if (hex(4) === "25504446") return "application/pdf";
  if (hex(3) === "ffd8ff") return "image/jpeg";
  if (hex(4) === "89504e47") return "image/png";
  if (hex(4) === "52494646" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export type AttachmentRow = { id: number; pregnancyId: number; visitId: number | null; filename: string; contentType: string; size: number; createdAt: string; tests: string[]; resultDate: string | null };

export async function loadAttachments(pregnancyIds: number[]): Promise<AttachmentRow[]> {
  if (!pregnancyIds.length) return [];
  const ph = pregnancyIds.map(() => "?").join(",");
  const rows = (await getD1().prepare(`SELECT id, pregnancy_id as pregnancyId, visit_id as visitId, filename, content_type as contentType, size, created_at as createdAt, tests, result_date as resultDate
    FROM attachments WHERE pregnancy_id IN (${ph}) ORDER BY COALESCE(result_date, created_at) DESC, id DESC`).bind(...pregnancyIds).all()).results as (Omit<AttachmentRow, "tests"> & { tests: string | null })[];
  return rows.map((r) => ({ ...r, tests: (() => { try { return JSON.parse(r.tests || "[]") as string[]; } catch { return []; } })() }));
}
