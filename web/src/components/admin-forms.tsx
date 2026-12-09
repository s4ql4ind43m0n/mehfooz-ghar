"use client";

import { useActionState, useState } from "react";
import { moderateReview, setRole, setServiceActive, setWorkerStatus, updateService } from "@/app/admin/actions";
import { Field, FormError } from "./field";
import type { FormState } from "@/lib/validation";

const btn = "rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-60";
const primary = `${btn} bg-primary-700 text-white`;
const quiet = `${btn} bg-white text-ink-700 ring-1 ring-ink-300`;
const danger = `${btn} bg-critical text-white`;

type Act = (s: FormState, f: FormData) => Promise<FormState>;

/** A button that opens a small form asking for a reason before a sensitive change (BR-016). */
function ReasonAction({ act, fields, label, confirm, reasonLabel, tone = "quiet", reasonOptional }: {
  act: Act; fields: Record<string, string>; label: string; confirm: string; reasonLabel: string;
  tone?: "quiet" | "danger" | "primary"; reasonOptional?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(act, undefined);
  const cls = tone === "danger" ? danger : tone === "primary" ? primary : quiet;
  if (!open) return <button type="button" className={cls} onClick={() => setOpen(true)}>{label}</button>;
  return (
    <form action={action} className="mt-2 w-full space-y-2 rounded-lg bg-sand p-3">
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <FormError state={state} />
      <Field state={state} name="reason" label={reasonOptional ? `${reasonLabel} (optional)` : reasonLabel}>
        {(p) => <textarea {...p} rows={2} autoFocus />}
      </Field>
      <div className="flex gap-2">
        <button disabled={pending} className={cls}>{confirm}</button>
        <button type="button" className={quiet} onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}

export function WorkerStatusActions({ id, status }: { id: string; status: string }) {
  const f = (s: string) => ({ id, status: s });
  return (
    <div className="flex flex-wrap gap-2">
      {status === "published" && (
        <ReasonAction act={setWorkerStatus} fields={f("suspended")} label="Suspend" confirm="Suspend worker"
          reasonLabel="Reason (kept in the audit log)" />
      )}
      {status === "suspended" && (
        <ReasonAction act={setWorkerStatus} fields={f("published")} label="Reinstate" confirm="Reinstate worker"
          reasonLabel="Reason (kept in the audit log)" tone="primary" />
      )}
      {(status === "published" || status === "suspended") && (
        <ReasonAction act={setWorkerStatus} fields={f("terminated")} label="Terminate" tone="danger"
          confirm="Terminate permanently" reasonLabel="Reason. Termination can't be undone." />
      )}
    </div>
  );
}

export function ReviewModeration({ id, hidden }: { id: string; hidden: boolean }) {
  return hidden ? (
    <ReasonAction act={moderateReview} fields={{ id, hide: "false" }} label="Restore" confirm="Show review again"
      reasonLabel="Note" reasonOptional tone="primary" />
  ) : (
    <ReasonAction act={moderateReview} fields={{ id, hide: "true" }} label="Hide" confirm="Hide review" tone="danger"
      reasonLabel="Which rule does it break? (internal)" />
  );
}

export function ServiceEditor({ s }: { s: { id: string; name: string; description: string | null; display_order: number; is_active: boolean } }) {
  const [state, action, pending] = useActionState(updateService, undefined);
  const [tState, toggle, tPending] = useActionState(setServiceActive, undefined);
  return (
    <div className="space-y-3">
      <form action={action} className="grid gap-3 sm:grid-cols-[2fr_3fr_6rem_auto] sm:items-end">
        <input type="hidden" name="id" value={s.id} />
        <Field state={state} name="name" label="Name">{(p) => <input {...p} defaultValue={s.name} />}</Field>
        <Field state={state} name="description" label="Description">{(p) => <input {...p} defaultValue={s.description ?? ""} />}</Field>
        <Field state={state} name="display_order" label="Order">{(p) => <input {...p} type="number" min={0} defaultValue={String(s.display_order)} />}</Field>
        <button disabled={pending} className={primary}>Save</button>
      </form>
      <FormError state={state} />
      {state?.values?.ok && <p role="status" className="text-sm text-primary-700">Saved.</p>}
      <form action={toggle} className="flex items-center gap-3 text-sm">
        <input type="hidden" name="id" value={s.id} />
        <input type="hidden" name="active" value={String(!s.is_active)} />
        <span className={s.is_active ? "text-primary-700" : "text-critical"}>
          {s.is_active ? "Active: shown to clients and applicants" : "Inactive: hidden, can't be booked or applied for"}
        </span>
        <button disabled={tPending} className={quiet}>{s.is_active ? "Deactivate" : "Activate"}</button>
        <FormError state={tState} />
      </form>
    </div>
  );
}

export function RoleChange({ id, role, self }: { id: string; role: string; self: boolean }) {
  const [state, action, pending] = useActionState(setRole, undefined);
  if (self) return <span className="text-sm text-ink-500">You</span>;
  return (
    <form action={action} className="flex flex-wrap items-center gap-2 text-sm">
      <input type="hidden" name="id" value={id} />
      <label className="sr-only" htmlFor={`role-${id}`}>Role</label>
      <select id={`role-${id}`} name="role" defaultValue={role} className="rounded-lg border border-ink-300 bg-white px-2 py-1">
        <option value="client">Client</option><option value="hr">HR</option><option value="admin">Admin</option>
      </select>
      <button disabled={pending} className={quiet}>Change</button>
      <FormError state={state} />
    </form>
  );
}

export function GrantRole() {
  const [state, action, pending] = useActionState(setRole, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[3fr_1fr_auto] sm:items-end" key={JSON.stringify(state ?? {})}>
      <Field state={state} name="email" label="Account email" hint="They must have signed up as a client first.">
        {(p) => <input {...p} type="email" autoComplete="off" />}
      </Field>
      <Field state={state} name="role" label="Role">
        {(p) => <select {...p} defaultValue="hr"><option value="hr">HR</option><option value="admin">Admin</option></select>}
      </Field>
      <button disabled={pending} className={primary}>Grant role</button>
      <div className="sm:col-span-3"><FormError state={state} />
        {state?.values?.ok && <p role="status" className="text-sm text-primary-700">Role granted. It applies the next time they sign in.</p>}</div>
    </form>
  );
}
