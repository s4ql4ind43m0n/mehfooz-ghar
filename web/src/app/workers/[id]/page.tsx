import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Stars } from "@/components/stars";
import { rateUnitLabel } from "@/lib/format";
import { BookingForm } from "@/components/booking-form";
import { todayPk } from "@/lib/booking";
import { roleFromClaims } from "@/lib/roles";

export default async function WorkerProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: w } = await supabase.from("worker_public_profiles").select("*").eq("id", id).maybeSingle();
  if (!w) notFound();
  const [{ data: auth }, { data: services }, { data: cities }] = await Promise.all([
    supabase.auth.getClaims(),
    supabase.from("worker_subcategories").select("subcategories(id, name)").eq("worker_id", id),
    supabase.from("cities").select("id, name").eq("is_launched", true).order("name"),
  ]);
  const role = roleFromClaims(auth?.claims as Record<string, unknown> | undefined);
  const serviceOptions = (services ?? []).flatMap((s) => (Array.isArray(s.subcategories) ? s.subcategories : [s.subcategories])).filter(Boolean) as { id: string; name: string }[];
  const { data: reviews } = await supabase
    .from("reviews").select("id, rating, review_text, created_at").eq("worker_id", id).eq("moderation_status", "visible")
    .order("created_at", { ascending: false }).limit(10);

  return (
    <article className="space-y-6">
      <Link href="/services" className="text-sm text-primary-700">← Services</Link>
      <header className="rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="font-display text-3xl font-bold">{w.display_name}</h1>
        <p className="mt-1 text-sm text-primary-700">Identity and credentials checked by HR</p>
        <div className="mt-3"><Stars value={Number(w.rating_avg)} count={w.rating_count} /></div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div><dt className="text-ink-500">Experience</dt><dd className="font-semibold">{w.years_experience ?? "—"} years</dd></div>
          <div><dt className="text-ink-500">Rate</dt><dd className="font-semibold">PKR {Number(w.rate).toLocaleString("en-PK")} / {rateUnitLabel(w.rate_unit)}</dd></div>
        </dl>
        {w.bio && <p className="mt-4 text-ink-700">{w.bio}</p>}
      </header>
      <section aria-labelledby="book" className="space-y-3 rounded-2xl bg-white p-6 shadow-sm">
        <h2 id="book" className="font-display text-xl font-bold">Request a booking</h2>
        {role === "client" ? (
          <BookingForm workerId={w.id} services={serviceOptions} cities={cities ?? []} minDate={todayPk()} />
        ) : auth?.claims?.sub ? (
          <p className="text-sm text-ink-700">Only client accounts can book a Muhafiz.</p>
        ) : (
          <p className="text-sm text-ink-700">
            <Link href={`/sign-in?next=/workers/${w.id}`} className="font-semibold text-primary-700 underline">Log in</Link> or{" "}
            <Link href="/sign-up" className="font-semibold text-primary-700 underline">create a client account</Link> to book.
          </p>
        )}
      </section>
      <section aria-labelledby="reviews" className="space-y-3">
        <h2 id="reviews" className="font-display text-xl font-bold">Reviews</h2>
        {reviews?.length ? reviews.map((r) => (
          <div key={r.id} className="rounded-xl bg-white p-4 shadow-sm">
            <Stars value={r.rating} />
            {r.review_text && <p className="mt-2 text-ink-700">{r.review_text}</p>}
          </div>
        )) : <p className="text-ink-500">No reviews yet.</p>}
      </section>
    </article>
  );
}
