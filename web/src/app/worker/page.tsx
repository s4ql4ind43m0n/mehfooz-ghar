import { createClient } from "@/lib/supabase/server";
import { BookingList } from "@/components/booking-list";
import { loadBookings } from "@/lib/bookings-query";

export const metadata = { title: "Worker dashboard | Mehfooz Ghar" };

export default async function WorkerDashboard() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const rows = await loadBookings(supabase, "worker", String(auth?.claims.sub ?? ""));
  const open = rows.filter((r) => ["requested", "accepted", "in_progress"].includes(r.status));
  const past = rows.filter((r) => !open.includes(r));
  return (
    <div className="space-y-8">
      <h1 className="font-display text-3xl font-bold">Your requests and shifts</h1>
      <section aria-labelledby="open" className="space-y-3">
        <h2 id="open" className="font-display text-xl font-bold">Open ({open.length})</h2>
        <BookingList rows={open} side="worker" empty="No open requests." />
      </section>
      <section aria-labelledby="past" className="space-y-3">
        <h2 id="past" className="font-display text-xl font-bold">History</h2>
        <BookingList rows={past} side="worker" empty="Nothing here yet." />
      </section>
    </div>
  );
}
