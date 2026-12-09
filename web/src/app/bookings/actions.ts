"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { bookingSchema, reasonSchema, reviewSchema, type BookingStatus } from "@/lib/booking";
import { echo, type FormState } from "@/lib/validation";

export async function createBooking(_: FormState, form: FormData): Promise<FormState> {
  const parsed = bookingSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values: echo(form) };
  const b = parsed.data;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims.sub;
  if (!uid) redirect(`/sign-in?next=/workers/${b.workerId}`);

  // Price is agreed later by the worker; RLS checks the client role and that the worker is bookable.
  const { error } = await supabase.from("appointments").insert({
    client_id: uid,
    worker_id: b.workerId,
    subcategory_id: b.subcategoryId,
    patient_name: b.patientName,
    patient_age: b.patientAge === "" || b.patientAge === undefined ? null : b.patientAge,
    patient_notes: b.patientNotes || null,
    service_address: b.serviceAddress,
    service_city_id: b.cityId,
    requested_date: b.date,
    requested_window_start: b.start,
    requested_window_end: b.end,
  });
  if (error) return { error: "We couldn't send this request. Only client accounts can book, and the worker must be available.", values: echo(form) };
  revalidatePath("/dashboard");
  redirect("/dashboard?booked=1");
}

export async function transition(_: FormState, form: FormData): Promise<FormState> {
  const id = String(form.get("id") ?? "");
  const to = String(form.get("to") ?? "") as BookingStatus;
  const needsReason = to === "rejected" || to === "cancelled";
  let reason: string | null = null;
  if (needsReason) {
    const r = reasonSchema.safeParse(form.get("reason") ?? "");
    if (!r.success) return { fieldErrors: { reason: r.error.flatten().formErrors } };
    reason = r.data;
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("transition_appointment", { p_id: id, p_to: to, p_reason: reason });
  if (error) return { error: "That change isn't allowed any more. Refresh the page to see the latest status." };
  revalidatePath("/dashboard");
  revalidatePath("/worker");
  return {};
}

export async function review(_: FormState, form: FormData): Promise<FormState> {
  const parsed = reviewSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values: echo(form) };
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_review", {
    p_appointment: parsed.data.appointmentId,
    p_rating: parsed.data.rating,
    p_text: parsed.data.text || null,
  });
  if (error) return { error: "This booking can't be reviewed. Only completed bookings can be reviewed, once.", values: echo(form) };
  revalidatePath("/dashboard");
  return {};
}
