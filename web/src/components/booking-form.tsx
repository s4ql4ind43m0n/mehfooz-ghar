"use client";

import { useActionState } from "react";
import { createBooking } from "@/app/bookings/actions";
import { Field, FormError } from "./field";

type Option = { id: string; name: string };

export function BookingForm({ workerId, services, cities, minDate }: {
  workerId: string; services: Option[]; cities: Option[]; minDate: string;
}) {
  const [state, action, pending] = useActionState(createBooking, undefined);
  // Remount inputs when the server echoes values back, so defaultValue applies after React resets the form.
  const k = JSON.stringify(state?.values ?? {});
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate key={k}>
      <input type="hidden" name="workerId" value={workerId} />
      <div className="sm:col-span-2"><FormError state={state} /></div>
      <Field state={state} name="subcategoryId" label="Service">
        {(p) => (
          <select {...p} defaultValue={p.defaultValue ?? (services.length === 1 ? services[0].id : "")}>
            {services.length !== 1 && <option value="">Choose…</option>}
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        )}
      </Field>
      <Field state={state} name="cityId" label="City">
        {(p) => (
          <select {...p} defaultValue={p.defaultValue ?? ""}>
            <option value="">Choose…</option>
            {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        )}
      </Field>
      <Field state={state} name="patientName" label="Who is the care for?" />
      <Field state={state} name="patientAge" label="Their age (optional)">
        {(p) => <input {...p} type="number" min={0} max={120} inputMode="numeric" />}
      </Field>
      <div className="sm:col-span-2">
        <Field state={state} name="serviceAddress" label="Address" hint="Shared only with this worker, and only for this booking." />
      </div>
      <Field state={state} name="date" label="Date">
        {(p) => <input {...p} type="date" min={minDate} />}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field state={state} name="start" label="From">{(p) => <input {...p} type="time" defaultValue={p.defaultValue ?? "09:00"} />}</Field>
        <Field state={state} name="end" label="To">{(p) => <input {...p} type="time" defaultValue={p.defaultValue ?? "13:00"} />}</Field>
      </div>
      <div className="sm:col-span-2">
        <Field state={state} name="patientNotes" label="Notes for the worker (optional)">
          {(p) => <textarea {...p} rows={3} />}
        </Field>
      </div>
      <div className="sm:col-span-2 flex items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-primary-700 px-5 py-2.5 font-semibold text-white disabled:opacity-60">
          {pending ? "Sending…" : "Send booking request"}
        </button>
        <span className="text-sm text-ink-500">The worker confirms the time and price. Nothing is charged now.</span>
      </div>
    </form>
  );
}
