"use client";

import { useActionState, useState } from "react";
import { submitApplication } from "@/app/apply/actions";
import { Field, FormError } from "./field";
import { DocumentUpload, type Uploaded } from "./document-upload";
import type { DocType } from "@/lib/documents";

type Service = { id: string; name: string; family: "healthcare" | "domestic_office" };

export function ApplyForm({ cities, services, maxDob }: { cities: { id: string; name: string }[]; services: Service[]; maxDob: string }) {
  const [state, action, pending] = useActionState(submitApplication, undefined);
  const v = state?.values;
  const [family, setFamily] = useState<string>(v?.family ?? "");
  // Kept outside the form's key so uploads survive a failed submit.
  const [docs, setDocs] = useState<Partial<Record<DocType, Uploaded>>>({});
  const setDoc = (type: DocType) => (doc: Uploaded | null) =>
    setDocs((d) => { const next = { ...d }; if (doc) next[type] = doc; else delete next[type]; return next; });
  const documents = JSON.stringify(Object.values(docs).map(({ doc_type, path }) => ({ doc_type, path })));
  const chosen = new Set((v?.services ?? "").split(",").filter(Boolean));
  const err = (n: string) => state?.fieldErrors?.[n]?.[0];

  return (
    <form action={action} noValidate className="space-y-6">
      <input type="hidden" name="documents" value={documents} />
      <div className="space-y-6" key={JSON.stringify(v ?? {})}>
      <FormError state={state} />
      <fieldset className="grid gap-4 rounded-2xl bg-white p-6 shadow-sm sm:grid-cols-2">
        <legend className="mb-2 font-display text-lg font-bold">About you</legend>
        <Field state={state} name="fullName" label="Full name (as on your CNIC)">{(p) => <input {...p} autoComplete="name" />}</Field>
        <Field state={state} name="cnic" label="CNIC number" hint="Format 00000-0000000-0">{(p) => <input {...p} inputMode="numeric" />}</Field>
        <Field state={state} name="phone" label="Mobile number">{(p) => <input {...p} type="tel" autoComplete="tel" />}</Field>
        <Field state={state} name="email" label="Email" hint="You'll sign in with this once approved.">{(p) => <input {...p} type="email" autoComplete="email" />}</Field>
        <Field state={state} name="dateOfBirth" label="Date of birth">{(p) => <input {...p} type="date" max={maxDob} />}</Field>
        <div className="text-sm">
          <span className="mb-1 block font-semibold text-ink-700" id="gender-label">Gender</span>
          <div role="radiogroup" aria-labelledby="gender-label" className="flex gap-4 py-2">
            {["female", "male"].map((g) => (
              <label key={g} className="flex items-center gap-2 capitalize">
                <input type="radio" name="gender" value={g} defaultChecked={v?.gender === g} /> {g}
              </label>
            ))}
          </div>
          {err("gender") && <span className="text-critical">{err("gender")}</span>}
        </div>
        <Field state={state} name="cityId" label="City">
          {(p) => (
            <select {...p} defaultValue={p.defaultValue ?? ""}>
              <option value="">Choose…</option>
              {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}
        </Field>
      </fieldset>

      <fieldset className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
        <legend className="mb-2 font-display text-lg font-bold">Your work</legend>
        <div className="text-sm">
          <span className="mb-1 block font-semibold text-ink-700" id="family-label">Type of work</span>
          <div role="radiogroup" aria-labelledby="family-label" className="flex flex-wrap gap-4 py-1">
            {[["healthcare", "Healthcare"], ["domestic_office", "Childcare, home and office"]].map(([val, label]) => (
              <label key={val} className="flex items-center gap-2">
                <input type="radio" name="family" value={val} checked={family === val} onChange={() => setFamily(val)} /> {label}
              </label>
            ))}
          </div>
          {err("family") && <span className="text-critical">{err("family")}</span>}
        </div>
        {family && (
          <fieldset className="text-sm">
            <legend className="mb-1 font-semibold text-ink-700">Services you offer</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {services.filter((s) => s.family === family).map((s) => (
                <label key={s.id} className="flex items-center gap-2">
                  <input type="checkbox" name="services" value={s.id} defaultChecked={chosen.has(s.id)} /> {s.name}
                </label>
              ))}
            </div>
            {err("services") && <span className="text-critical">{err("services")}</span>}
          </fieldset>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field state={state} name="yearsExperience" label="Years of experience (optional)">{(p) => <input {...p} type="number" min={0} max={60} step="0.5" />}</Field>
          <Field state={state} name="expectedRate" label="Expected rate in PKR (optional)">{(p) => <input {...p} type="number" min={0} />}</Field>
          <Field state={state} name="expectedRateUnit" label="Per">
            {(p) => (
              <select {...p} defaultValue={p.defaultValue ?? "hourly"}>
                <option value="hourly">hour</option>
                <option value="per_shift">shift</option>
                <option value="monthly">month</option>
              </select>
            )}
          </Field>
        </div>
        <Field state={state} name="coverNote" label="Tell HR about your experience (optional)">{(p) => <textarea {...p} rows={4} />}</Field>
      </fieldset>

      </div>
      <fieldset className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
        <legend className="mb-2 font-display text-lg font-bold">Documents</legend>
        <p className="text-sm text-ink-700">JPG, PNG, WebP or PDF, up to 5 MB each. Only our HR team can see them.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <DocumentUpload type="cnic_front" required onChange={setDoc("cnic_front")} />
          <DocumentUpload type="cnic_back" required onChange={setDoc("cnic_back")} />
          <DocumentUpload type="selfie" onChange={setDoc("selfie")} />
          <DocumentUpload type="certificate" onChange={setDoc("certificate")} />
        </div>
        {err("documents") && <span role="alert" className="block text-sm text-critical">{err("documents")}</span>}
      </fieldset>

      <div className="space-y-3 rounded-2xl bg-white p-6 shadow-sm text-sm">
        <label className="flex items-start gap-2">
          <input type="checkbox" name="consent" className="mt-1" defaultChecked={v?.consent === "on"} />
          <span>I agree that Mehfooz Ghar HR may check my CNIC with NADRA, contact my references and interview me. My CNIC and phone number are never shown to clients.</span>
        </label>
        {err("consent") && <span className="block text-critical">{err("consent")}</span>}
        <button disabled={pending} className="rounded-lg bg-primary-700 px-5 py-2.5 font-semibold text-white disabled:opacity-60">
          {pending ? "Submitting…" : "Submit application"}
        </button>
      </div>
    </form>
  );
}
