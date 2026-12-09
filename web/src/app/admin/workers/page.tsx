import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { namesFor, WORKER_STATUS_LABEL } from "@/lib/admin";
import { rateUnitLabel } from "@/lib/format";
import { WorkerStatusActions } from "@/components/admin-forms";

export const metadata = { title: "Workers | Administration" };
const FILTERS = ["published", "suspended", "terminated"] as const;

export default async function Workers({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status: s } = await searchParams;
  const status = FILTERS.find((f) => f === s) ?? "published";
  const supabase = await createClient();
  const { data: workers, error } = await supabase.from("worker_profiles")
    .select("id, status, rate, rate_unit, rating_avg, rating_count, worker_subcategories(subcategories(name))")
    .eq("status", status).limit(200);
  if (error) throw new Error("Could not load workers");
  const names = await namesFor(supabase, workers.map((w) => w.id));
  const rows = workers.map((w) => ({ ...w, name: names.get(w.id) ?? "—" })).sort((a, b) => a.name.localeCompare(b.name));
  const services = (w: (typeof rows)[number]) =>
    (w.worker_subcategories as unknown as { subcategories: { name: string } | null }[]).map((x) => x.subcategories?.name).filter(Boolean).join(", ");

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">Workers</h1>
      <nav aria-label="Worker status" className="flex gap-2">
        {FILTERS.map((f) => (
          <Link key={f} href={`/admin/workers?status=${f}`} aria-current={f === status ? "page" : undefined}
            className={`rounded-full px-3 py-1 text-sm ${f === status ? "bg-primary-700 text-white" : "bg-white text-ink-700 shadow-sm"}`}>
            {WORKER_STATUS_LABEL[f]}
          </Link>
        ))}
      </nav>
      <p className="text-sm text-ink-700">Suspended workers leave the directory and can&apos;t accept or start shifts until reinstated. Existing requests stay visible so clients can cancel them.</p>
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((w) => (
            <li key={w.id} className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  {w.status === "published"
                    ? <Link href={`/workers/${w.id}`} className="font-semibold underline">{w.name}</Link>
                    : <span className="font-semibold">{w.name}</span>}
                  <span className="ml-2 text-sm text-ink-500">{services(w)}</span>
                </div>
                <span className="text-sm text-ink-700">
                  PKR {Number(w.rate).toLocaleString("en-PK")} / {rateUnitLabel(w.rate_unit)} · {w.rating_count ? `${Number(w.rating_avg).toFixed(1)}★ (${w.rating_count})` : "no reviews"}
                </span>
              </div>
              <div className="mt-3"><WorkerStatusActions id={w.id} status={w.status} /></div>
            </li>
          ))}
        </ul>
      ) : <p className="rounded-xl bg-white p-6 text-ink-700 shadow-sm">No {WORKER_STATUS_LABEL[status].toLowerCase()} workers.</p>}
    </div>
  );
}
