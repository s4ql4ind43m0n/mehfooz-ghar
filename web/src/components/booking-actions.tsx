"use client";

import { useActionState, useState } from "react";
import { review, transition } from "@/app/bookings/actions";
import { actionsFor, type BookingStatus } from "@/lib/booking";
import { Field, FormError } from "./field";

export function TransitionButtons({ id, side, status, bookedDate }: { id: string; side: "client" | "worker"; status: BookingStatus; bookedDate: string }) {
  const [state, action, pending] = useActionState(transition, undefined);
  const [reasonFor, setReasonFor] = useState<BookingStatus | null>(null);
  const actions = actionsFor(side, status, bookedDate);
  if (!actions.length) return null;
  return (
    <div className="mt-3 space-y-2">
      <FormError state={state} />
      {reasonFor ? (
        <form action={action} className="space-y-2">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="to" value={reasonFor} />
          <Field state={state} name="reason" label={reasonFor === "cancelled" ? "Why are you cancelling?" : "Why are you declining?"}>
            {(p) => <input {...p} autoFocus />}
          </Field>
          <div className="flex gap-2">
            <button disabled={pending} className="rounded-lg bg-critical px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">Confirm</button>
            <button type="button" onClick={() => setReasonFor(null)} className="rounded-lg border border-ink-300 px-3 py-1.5 text-sm">Back</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((a) =>
            a.needsReason ? (
              <button key={a.to} type="button" onClick={() => setReasonFor(a.to)} className="rounded-lg border border-critical px-3 py-1.5 text-sm font-semibold text-critical">
                {a.label}
              </button>
            ) : (
              <form key={a.to} action={action}>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="to" value={a.to} />
                <button disabled={pending} className="rounded-lg bg-primary-700 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">{a.label}</button>
              </form>
            ),
          )}
        </div>
      )}
    </div>
  );
}

export function ReviewForm({ appointmentId }: { appointmentId: string }) {
  const [state, action, pending] = useActionState(review, undefined);
  return (
    <form action={action} className="mt-3 space-y-2 rounded-lg bg-primary-50 p-3">
      <input type="hidden" name="appointmentId" value={appointmentId} />
      <FormError state={state} />
      <fieldset>
        <legend className="mb-1 text-sm font-semibold text-ink-700">Rate this booking</legend>
        <div className="flex gap-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="flex items-center gap-1 text-sm">
              <input type="radio" name="rating" value={n} defaultChecked={state?.values?.rating === String(n)} /> {n}★
            </label>
          ))}
        </div>
        {state?.fieldErrors?.rating && <span className="text-sm text-critical">{state.fieldErrors.rating[0]}</span>}
      </fieldset>
      <Field state={state} name="text" label="Review (optional)">{(p) => <textarea {...p} rows={2} />}</Field>
      <button disabled={pending} className="rounded-lg bg-primary-700 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-60">Submit review</button>
    </form>
  );
}
