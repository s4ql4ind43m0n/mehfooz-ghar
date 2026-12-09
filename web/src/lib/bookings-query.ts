import type { SupabaseClient } from "@supabase/supabase-js";
import type { BookingRow } from "@/components/booking-list";

/** Bookings visible to the signed-in user (RLS limits rows to their own), newest date first. */
export async function loadBookings(supabase: SupabaseClient, side: "client" | "worker", uid: string): Promise<BookingRow[]> {
  const { data, error } = await supabase
    .from("appointments")
    .select("id, status, requested_date, requested_window_start, requested_window_end, patient_name, patient_age, patient_notes, service_address, rejection_reason, cancellation_reason, client_id, worker_id, subcategories(name), cities(name)")
    .eq(side === "client" ? "client_id" : "worker_id", uid)
    .order("requested_date", { ascending: false })
    .limit(50);
  if (error) throw new Error("Could not load bookings");

  const otherIds = side === "client" ? [...new Set(data.map((a) => a.worker_id))] : [];
  const names = new Map<string, string>();
  if (otherIds.length) {
    // Workers can't read client profiles (RLS); they see the patient name on the booking instead.
    if (side === "client") {
      const { data: w } = await supabase.from("worker_public_profiles").select("id, display_name").in("id", otherIds);
      w?.forEach((r) => names.set(r.id, r.display_name));
    }
  }
  const one = (x: unknown) => (Array.isArray(x) ? x[0] : x) as { name: string } | null;
  return data.map((a) => ({
    ...a,
    service: one(a.subcategories)?.name ?? "Service",
    city: one(a.cities)?.name ?? "",
    counterpart: names.get(side === "client" ? a.worker_id : a.client_id) ?? (side === "client" ? "Worker" : "Client"),
  })) as BookingRow[];
}
