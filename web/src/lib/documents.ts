import { z } from "zod";

export const DOC_TYPES = ["cnic_front", "cnic_back", "selfie", "certificate"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const DOC_LABEL: Record<string, string> = {
  cnic_front: "CNIC, front",
  cnic_back: "CNIC, back",
  selfie: "Photo of the applicant",
  certificate: "Certificate or diploma",
  reference_letter: "Reference letter",
};

export const MAX_BYTES = 5 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };

/** Checks a file before upload; returns an error message or null. The bucket enforces the same limits. */
export function checkFile(file: { type: string; size: number }): string | null {
  if (!EXT[file.type]) return "Use a JPG, PNG, WebP or PDF file.";
  if (file.size > MAX_BYTES) return "Files must be 5 MB or smaller.";
  return null;
}

/** Storage path for an upload: a fresh random folder per file, matching the bucket's insert policy. */
export function uploadPath(type: DocType, mime: string, folder: string): string {
  return `pending/${folder}/${type}.${EXT[mime]}`;
}

export const documentsSchema = z
  .string()
  .transform((s, ctx) => {
    try {
      return JSON.parse(s || "[]") as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "Upload your documents again." });
      return z.NEVER;
    }
  })
  .pipe(z.array(z.object({ doc_type: z.enum(DOC_TYPES), path: z.string().regex(/^pending\/[0-9a-f-]{36}\/[a-z_]+\.(jpg|png|webp|pdf)$/) })).max(10))
  .refine((d) => Array.isArray(d) && d.some((x) => x.doc_type === "cnic_front") && d.some((x) => x.doc_type === "cnic_back"), "Upload both sides of your CNIC.");
