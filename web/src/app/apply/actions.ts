"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { applicationSchema } from "@/lib/applications";
import { echo, type FormState } from "@/lib/validation";

export async function submitApplication(_: FormState, form: FormData): Promise<FormState> {
  const raw = { ...Object.fromEntries(form), services: form.getAll("services") };
  const parsed = applicationSchema.safeParse(raw);
  const values: Record<string, string> = { ...echo(form), services: form.getAll("services").join(",") };
  delete values.documents; // uploads are kept in the browser, not echoed
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors, values };
  const a = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_worker_application", {
    p_full_name: a.fullName,
    p_cnic: a.cnic,
    p_phone: a.phone,
    p_email: a.email,
    p_gender: a.gender,
    p_date_of_birth: a.dateOfBirth,
    p_city: a.cityId,
    p_family: a.family,
    p_subcategories: a.services,
    p_documents: a.documents,
    p_years_experience: a.yearsExperience,
    p_expected_rate: a.expectedRate,
    p_expected_rate_unit: a.expectedRate ? a.expectedRateUnit ?? "hourly" : null,
    p_cover_note: a.coverNote || null,
  });
  if (error) return { error: "We couldn't submit the application. Check the details and try again.", values };
  redirect("/apply/submitted");
}
