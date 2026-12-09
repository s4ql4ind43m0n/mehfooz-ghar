import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Stars } from "@/components/stars";
import { rateUnitLabel } from "@/lib/format";

export default async function WorkerProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: w } = await supabase.from("worker_public_profiles").select("*").eq("id", id).maybeSingle();
  if (!w) notFound();
  const { data: reviews } = await supabase
    .from("reviews").select("id, rating, review_text, created_at").eq("worker_id", id)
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
        <p className="mt-6 rounded-lg bg-sand p-3 text-sm text-ink-700">Booking opens in the next release.</p>
      </header>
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
