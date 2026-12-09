"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { checkFile, DOC_LABEL, uploadPath, type DocType } from "@/lib/documents";

export type Uploaded = { doc_type: DocType; path: string; fileName: string };
type Status = { state: "idle" } | { state: "uploading" } | { state: "done"; fileName: string } | { state: "error"; message: string };

/** Uploads one document straight to the private bucket as soon as it is chosen. */
export function DocumentUpload({ type, required, onChange }: { type: DocType; required?: boolean; onChange: (doc: Uploaded | null) => void }) {
  const [status, setStatus] = useState<Status>({ state: "idle" });
  const id = `doc-${type}`;

  async function pick(file: File | undefined) {
    onChange(null);
    if (!file) return setStatus({ state: "idle" });
    const problem = checkFile(file);
    if (problem) return setStatus({ state: "error", message: problem });
    setStatus({ state: "uploading" });
    const path = uploadPath(type, file.type, crypto.randomUUID());
    const { error } = await createClient().storage.from("application-docs").upload(path, file, { contentType: file.type, upsert: false });
    if (error) return setStatus({ state: "error", message: "Upload failed. Check your connection and try again." });
    setStatus({ state: "done", fileName: file.name });
    onChange({ doc_type: type, path, fileName: file.name });
  }

  return (
    <div className="text-sm">
      <label htmlFor={id} className="mb-1 block font-semibold text-ink-700">
        {DOC_LABEL[type]} {required ? "" : <span className="font-normal text-ink-500">(optional)</span>}
      </label>
      <input id={id} type="file" accept="image/jpeg,image/png,image/webp,application/pdf"
        aria-describedby={`${id}-status`} onChange={(e) => pick(e.target.files?.[0])}
        className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary-100 file:px-3 file:py-2 file:font-semibold file:text-primary-700" />
      <span id={`${id}-status`} aria-live="polite" className="mt-1 block">
        {status.state === "uploading" && <span className="text-ink-500">Uploading…</span>}
        {status.state === "done" && <span className="text-primary-700">Uploaded ✓</span>}
        {status.state === "error" && <span className="text-critical">{status.message}</span>}
      </span>
    </div>
  );
}
