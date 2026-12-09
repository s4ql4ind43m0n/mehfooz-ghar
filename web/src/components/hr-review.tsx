"use client";

import { useActionState, useState } from "react";
import { activate, decide, recordCheck, startReview } from "@/app/hr/actions";
import { CHECK_LABEL } from "@/lib/applications";
import { Field, FormError } from "./field";

const btn = "rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60";

export function StartReview({ app }: { app: string }) {
  const [state, action, pending] = useActionState(startReview, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="app" value={app} />
      <FormError state={state} />
      <button disabled={pending} className={btn}>Start review</button>
    </form>
  );
}

export function RecordCheck({ app }: { app: string }) {
  const [state, action, pending] = useActionState(recordCheck, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-3" key={JSON.stringify(state ?? {})}>
      <input type="hidden" name="app" value={app} />
      <div className="sm:col-span-3"><FormError state={state} /></div>
      <Field state={state} name="method" label="Check">
        {(p) => (
          <select {...p} defaultValue={p.defaultValue ?? "manual_everisys"}>
            {["manual_everisys", "sms_8009", "esahulat_biometric", "hr_interview", "reference"].map((m) => (
              <option key={m} value={m}>{CHECK_LABEL[m]}</option>
            ))}
          </select>
        )}
      </Field>
      <Field state={state} name="result" label="Result">
        {(p) => (
          <select {...p} defaultValue={p.defaultValue ?? "pass"}>
            <option value="pass">Pass</option><option value="fail">Fail</option><option value="inconclusive">Inconclusive</option>
          </select>
        )}
      </Field>
      <div className="sm:col-span-3">
        <Field state={state} name="note" label="Note (kept in the audit record; can't be edited later)">{(p) => <textarea {...p} rows={2} />}</Field>
      </div>
      <div><button disabled={pending} className={btn}>Record check</button></div>
    </form>
  );
}

export function Decide({ app, canApprove }: { app: string; canApprove: boolean }) {
  const [state, action, pending] = useActionState(decide, undefined);
  const [rejecting, setRejecting] = useState(false);
  return (
    <div className="space-y-3">
      <FormError state={state} />
      {rejecting ? (
        <form action={action} className="space-y-2">
          <input type="hidden" name="app" value={app} />
          <input type="hidden" name="decision" value="reject" />
          <Field state={state} name="reason" label="Reason for rejecting (internal)">{(p) => <textarea {...p} rows={2} autoFocus />}</Field>
          <div className="flex gap-2">
            <button disabled={pending} className="rounded-lg bg-critical px-4 py-2 text-sm font-semibold text-white">Reject application</button>
            <button type="button" onClick={() => setRejecting(false)} className="rounded-lg border border-ink-300 px-4 py-2 text-sm">Back</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <form action={action}>
            <input type="hidden" name="app" value={app} />
            <input type="hidden" name="decision" value="approve" />
            <button disabled={pending || !canApprove} className={btn}>Approve</button>
          </form>
          <button type="button" onClick={() => setRejecting(true)} className="rounded-lg border border-critical px-4 py-2 text-sm font-semibold text-critical">Reject…</button>
          {!canApprove && <span className="text-sm text-ink-500">Approval needs a passed identity check and a passed HR interview.</span>}
        </div>
      )}
    </div>
  );
}

export function Activate({ app, rate, unit }: { app: string; rate: number | null; unit: string | null }) {
  const [state, action, pending] = useActionState(activate, undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3" key={JSON.stringify(state ?? {})}>
      <input type="hidden" name="app" value={app} />
      <div className="w-full"><FormError state={state} /></div>
      <Field state={state} name="rate" label="Rate (PKR)">{(p) => <input {...p} type="number" min={1} defaultValue={p.defaultValue ?? (rate ? String(rate) : "")} />}</Field>
      <Field state={state} name="rateUnit" label="Per">
        {(p) => (
          <select {...p} defaultValue={p.defaultValue ?? unit ?? "hourly"}>
            <option value="hourly">hour</option><option value="per_shift">shift</option><option value="monthly">month</option>
          </select>
        )}
      </Field>
      <button disabled={pending} className={btn}>Activate and publish</button>
    </form>
  );
}
