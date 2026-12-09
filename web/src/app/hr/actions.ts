"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkSchema } from "@/lib/applications";
import { echo, type FormState } from "@/lib/validation";

const id = z.string().uuid();

/** Turn a database error into a message HR can act on. The database rules are the authority. */
function message(error: { message: string } | null, fallback: string) {
  if (!error) return undefined;
  const known = ["record a passed identity check first", "record a passed HR interview first",
    "no account with this email yet; ask the applicant to sign up first", "this account is already a worker",
    "staff accounts cannot be turned into workers", "the application has no email to match an account",
    "start the review before recording checks", "only applications under review can be decided"];
  return known.find((k) => error.message.includes(k)) ?? fallback;
}

async function done(app: string, error: { message: string } | null, fallback: string, form?: FormData): Promise<FormState> {
  const msg = message(error, fallback);
  if (msg) return { error: msg[0].toUpperCase() + msg.slice(1) + ".", values: form ? echo(form) : undefined };
  revalidatePath(`/hr/applications/${app}`);
  revalidatePath("/hr");
  return {};
}

export async function startReview(_: FormState, form: FormData): Promise<FormState> {
  const app = id.parse(form.get("app"));
  const { error } = await (await createClient()).rpc("start_application_review", { p_app: app });
  return done(app, error, "Couldn't start the review");
}

export async function recordCheck(_: FormState, form: FormData): Promise<FormState> {
  const app = id.parse(form.get("app"));
  const parsed = checkSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values: echo(form) };
  const { error } = await (await createClient()).rpc("record_verification", {
    p_app: app, p_method: parsed.data.method, p_result: parsed.data.result, p_note: parsed.data.note,
  });
  return done(app, error, "Couldn't record the check", form);
}

export async function decide(_: FormState, form: FormData): Promise<FormState> {
  const app = id.parse(form.get("app"));
  const approve = form.get("decision") === "approve";
  const reason = String(form.get("reason") ?? "").trim();
  if (!approve && reason.length < 3) return { fieldErrors: { reason: ["Give the reason (kept internal)."] } };
  const { error } = await (await createClient()).rpc("decide_application", { p_app: app, p_approve: approve, p_reason: approve ? null : reason });
  return done(app, error, "Couldn't save the decision", form);
}

export async function activate(_: FormState, form: FormData): Promise<FormState> {
  const app = id.parse(form.get("app"));
  const rate = Number(form.get("rate"));
  if (!(rate > 0)) return { fieldErrors: { rate: ["Set a rate above zero."] }, values: echo(form) };
  const unit = z.enum(["hourly", "per_shift", "monthly"]).parse(form.get("rateUnit"));
  const { error } = await (await createClient()).rpc("activate_worker", { p_app: app, p_rate: rate, p_rate_unit: unit });
  return done(app, error, "Couldn't activate the worker", form);
}
