import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Stars } from "@/components/stars";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ city?: string }> };

export default async function Directory({ params, searchParams }: Props) {
  const { slug } = await params;
  const { city } = await searchParams;
  const supabase = await createClient();

  const { data: sub } = await supabase.from("subcategories").select("id, name").eq("slug", slug).maybeSingle();
  if (!sub) notFound();

  const [{ data: links }, { data: cities }] = await Promise.all([
    supabase.from("worker_subcategories").select("worker_id").eq("subcategory_id", sub.id),
    supabase.from("cities").select("id, name").order("name"),
  ]);
  const ids = (links ?? []).map((l) => l.worker_id);

  let query = supabase
    .from("worker_public_profiles")
    .select("id, display_name, years_experience, rate, rate_unit, rating_avg, rating_count, city_id")
    .in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"])
    .order("rating_avg", { ascending: false });
  if (city) query = query.eq("city_id", city);
  const { data: workers } = await query;
  const cityName = new Map((cities ?? []).map((c) => [c.id, c.name]));

  return (
    <div className="space-y-6">
      <Link href="/services" className="text-sm text-primary-700">← All services</Link>
      <h1 className="font-display text-3xl font-bold">{sub.name}</h1>

      <form className="flex flex-wrap items-end gap-3 rounded-xl bg-white p-4 shadow-sm" aria-label="Filter">
        <label className="text-sm">
          <span className="mb-1 block font-semibold text-ink-700">City</span>
          <select name="city" defaultValue={city ?? ""} className="rounded-lg border border-ink-300 px-3 py-2">
            <option value="">All cities</option>
            {(cities ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <button className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white">Apply</button>
      </form>

      <p className="text-sm text-ink-500" aria-live="polite">{workers?.length ?? 0} verified Muhafiz</p>
      {workers?.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {workers.map((w) => (
            <li key={w.id}>
              <Link href={`/workers/${w.id}`} className="flex gap-4 rounded-xl bg-white p-4 shadow-sm hover:ring-2 hover:ring-primary-600">
                <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-100 font-bold text-primary-700">
                  {w.display_name.split(" ").map((p: string) => p[0]).slice(0, 2).join("")}
                </span>
                <span className="space-y-1">
                  <span className="flex items-center gap-2 font-semibold">
                    {w.display_name}
                    <span className="rounded-full bg-primary-100 px-2 py-0.5 text-xs text-primary-700">Verified</span>
                  </span>
                  <Stars value={Number(w.rating_avg)} count={w.rating_count} />
                  <span className="block text-sm text-ink-500">
                    {cityName.get(w.city_id) ?? "—"} · PKR {Number(w.rate).toLocaleString("en-PK")}/{w.rate_unit === "hourly" ? "hour" : w.rate_unit === "per_shift" ? "shift" : "month"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl bg-white p-6 text-ink-700">No verified workers for this service yet. Try another city or service.</p>
      )}
    </div>
  );
}
