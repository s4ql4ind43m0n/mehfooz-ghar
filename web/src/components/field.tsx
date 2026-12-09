import type { FormState } from "@/lib/validation";

const input = "w-full rounded-lg border border-ink-300 bg-white px-3 py-2";

export function Field({ state, name, label, children, hint }: {
  state: FormState; name: string; label: string; hint?: string;
  children?: (p: { id: string; name: string; className: string; defaultValue?: string; "aria-invalid": boolean; "aria-describedby"?: string }) => React.ReactNode;
}) {
  const err = state?.fieldErrors?.[name]?.[0];
  const id = `f-${name}`;
  const props = {
    id, name, className: input, defaultValue: state?.values?.[name],
    "aria-invalid": Boolean(err), "aria-describedby": err ? `${id}-err` : hint ? `${id}-hint` : undefined,
  };
  return (
    <div className="text-sm">
      <label htmlFor={id} className="mb-1 block font-semibold text-ink-700">{label}</label>
      {children ? children(props) : <input {...props} />}
      {hint && !err && <span id={`${id}-hint`} className="mt-1 block text-ink-500">{hint}</span>}
      {err && <span id={`${id}-err`} className="mt-1 block text-critical">{err}</span>}
    </div>
  );
}

export function FormError({ state }: { state: FormState }) {
  return state?.error ? <p role="alert" className="rounded-lg bg-critical-bg p-3 text-sm text-critical">{state.error}</p> : null;
}
