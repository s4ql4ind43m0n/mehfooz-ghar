"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/validation";

type Field = { name: string; label: string; type: string; autoComplete: string };

export function AuthForm({ action, fields, submit, next }: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  fields: Field[];
  submit: string;
  next?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm" noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      {state?.error && <p role="alert" className="rounded-lg bg-critical-bg p-3 text-sm text-critical">{state.error}</p>}
      {fields.map((f) => {
        const err = state?.fieldErrors?.[f.name]?.[0];
        return (
          <label key={f.name} className="block text-sm">
            <span className="mb-1 block font-semibold text-ink-700">{f.label}</span>
            <input
              name={f.name} type={f.type} autoComplete={f.autoComplete} required
              defaultValue={f.type === "password" ? undefined : state?.values?.[f.name]}
              key={`${f.name}-${state?.values?.[f.name] ?? ""}`}
              aria-invalid={Boolean(err)} aria-describedby={err ? `${f.name}-err` : undefined}
              className="w-full rounded-lg border border-ink-300 px-3 py-2"
            />
            {err && <span id={`${f.name}-err`} className="mt-1 block text-critical">{err}</span>}
          </label>
        );
      })}
      <button disabled={pending} className="w-full rounded-lg bg-primary-700 py-2.5 font-semibold text-white disabled:opacity-60">
        {pending ? "Please wait…" : submit}
      </button>
    </form>
  );
}
