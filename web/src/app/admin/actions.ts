"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/validation";

const uuid = z.string().uuid();
const KNOWN = ["give a reason", "give a reason for hiding the review", "you cannot change your own role",
  "only client, HR and admin roles can be changed here", "only an admin can do this"];

function result(error: { message: string } | null, fallback: string, path: string): FormState {
  if (error) {
    const known = KNOWN.find((k) => error.message.includes(k)) ?? (error.message.match(/cannot change a worker from \w+ to \w+/)?.[0]);
    const msg = known ?? fallback;
    return { error: msg[0].toUpperCase() + msg.slice(1) + "." };
  }
  revalidatePath(path);
  return { error: undefined, fieldErrors: undefined, values: { ok: "1" } };
}

const reason = (form: FormData) => String(form.get("reason") ?? "").trim();

export async function setWorkerStatus(_: FormState, form: FormData): Promise<FormState> {
  const status = z.enum(["published", "suspended", "terminated"]).parse(form.get("status"));
  if (reason(form).length < 3) return { fieldErrors: { reason: ["Give a reason. It is kept in the audit log."] } };
  const { error } = await (await createClient()).rpc("set_worker_status", {
    p_worker: uuid.parse(form.get("id")), p_status: status, p_reason: reason(form) });
  return result(error, "Couldn't change the worker's status", "/admin/workers");
}

export async function moderateReview(_: FormState, form: FormData): Promise<FormState> {
  const hide = form.get("hide") === "true";
  if (hide && reason(form).length < 3) return { fieldErrors: { reason: ["Say which rule the review breaks."] } };
  const { error } = await (await createClient()).rpc("moderate_review", {
    p_review: uuid.parse(form.get("id")), p_hide: hide, p_reason: reason(form) || null });
  return result(error, "Couldn't update the review", "/admin/reviews");
}

const serviceSchema = z.object({
  id: uuid,
  name: z.string().trim().min(2, "Name is too short.").max(60),
  description: z.string().trim().max(300).optional(),
  display_order: z.coerce.number().int().min(0).max(999),
});

export async function updateService(_: FormState, form: FormData): Promise<FormState> {
  const parsed = serviceSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };
  const { id, ...fields } = parsed.data;
  const { error } = await (await createClient()).from("subcategories")
    .update({ ...fields, description: fields.description || null }).eq("id", id);
  return result(error, "Couldn't save the service", "/admin/services");
}

export async function setServiceActive(_: FormState, form: FormData): Promise<FormState> {
  const { error } = await (await createClient()).from("subcategories")
    .update({ is_active: form.get("active") === "true" }).eq("id", uuid.parse(form.get("id")));
  return result(error, "Couldn't change the service", "/admin/services");
}

export async function setRole(_: FormState, form: FormData): Promise<FormState> {
  const role = z.enum(["client", "hr", "admin"]).parse(form.get("role"));
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const supabase = await createClient();
  let user = String(form.get("id") ?? "");
  if (!user) {
    if (!z.string().email().safeParse(email).success) return { fieldErrors: { email: ["Enter the account's email."] }, values: { email } };
    const { data } = await supabase.from("profiles").select("id").eq("email", email).maybeSingle();
    if (!data) return { fieldErrors: { email: ["No account with this email. Ask them to sign up first."] }, values: { email } };
    user = data.id;
  }
  const { error } = await supabase.rpc("set_user_role", { p_user: uuid.parse(user), p_role: role });
  return result(error, "Couldn't change the role", "/admin/staff");
}
