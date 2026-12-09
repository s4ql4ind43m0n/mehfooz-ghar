import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { BookingList } from "@/components/booking-list";
import { loadBookings } from "@/lib/bookings-query";

export const metadata = { title: "Your bookings | Mehfooz Ghar" };

export default async function ClientDashboard({ searchParams }: { searchParams: Promise<{ booked?: string }> }) {
  const { booked } = await searchParams;
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = String(auth?.claims.sub ?? "");
  const rows = await loadBookings(supabase, "client", uid);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">Your bookings</h1>
        <Link href="/services" className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white">Book a Muhafiz</Link>
      </div>
      {booked && <p role="status" className="rounded-lg bg-primary-100 p-3 text-sm text-primary-900">Request sent. The worker will accept or decline it; you&apos;ll see the status here.</p>}
      <BookingList rows={rows} side="client" empty={<>No bookings yet. <Link href="/services" className="text-primary-700 underline">Find a verified Muhafiz</Link>.</>} />
    </div>
  );
}
