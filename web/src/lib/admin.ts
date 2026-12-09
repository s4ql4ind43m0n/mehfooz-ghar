import type { SupabaseClient } from "@supabase/supabase-js";

/** Display names for a set of profile ids (admins can read all profiles). */
export async function namesFor(supabase: SupabaseClient, ids: (string | null | undefined)[]) {
  const unique = [...new Set(ids.filter((x): x is string => Boolean(x)))];
  if (!unique.length) return new Map<string, string>();
  const { data } = await supabase.from("profiles").select("id, full_name").in("id", unique);
  return new Map((data ?? []).map((p) => [p.id as string, p.full_name as string]));
}

export const ACTION_LABEL: Record<string, string> = {
  start_review: "Started application review",
  record_verification: "Recorded a check",
  approve_worker: "Approved application",
  reject_application: "Rejected application",
  activate_worker: "Activated worker",
  suspend_worker: "Suspended worker",
  reinstate_worker: "Reinstated worker",
  terminate_worker: "Terminated worker",
  hide_review: "Hid review",
  restore_review: "Restored review",
  change_role: "Changed role",
  crud_category: "Edited category",
  crud_subcategory: "Edited service",
};

export const WORKER_STATUS_LABEL: Record<string, string> = {
  published: "Active", suspended: "Suspended", terminated: "Terminated", unpublished: "Not activated",
};

export const fmtDateTime = (d: string) =>
  new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(d));
