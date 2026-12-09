import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { APP_STATUS_LABEL } from "@/lib/applications";

export const metadata = { title: "HR review queue | Mehfooz Ghar" };

const TABS = [
  { key: "open", label: "To review", statuses: ["pending_review", "in_review"] },
  { key: "approved", label: "Approved", statuses: ["approved"] },
  { key: "rejected", label: "Rejected", statuses: ["rejected"] },
];

export default async function HrQueue({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "open" } = await searchParams;
  const current = TABS.find((t) => t.key === tab) ?? TABS[0];
  const supabase = await createClient();
  const { data: apps, error } = await supabase
    .from("worker_applications")
    .select("id, full_name, status, desired_service_family, created_at, cities(name)")
    .in("status", current.statuses)
    .order("created_at", { ascending: current.key === "open" })
    .limit(100);
  if (error) throw new Error("Could not load applications");
  const one = <T,>(x: T | T[]) => (Array.isArray(x) ? x[0] : x);

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">Worker applications</h1>
      <nav aria-label="Application status" className="flex gap-2">
        {TABS.map((t) => (
          <Link key={t.key} href={`/hr?tab=${t.key}`} aria-current={t.key === current.key ? "page" : undefined}
            className={`rounded-full px-3 py-1 text-sm ${t.key === current.key ? "bg-primary-700 text-white" : "bg-white text-ink-700 shadow-sm"}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      {apps.length ? (
        <table className="w-full overflow-hidden rounded-xl bg-white text-sm shadow-sm">
          <thead className="bg-sand text-left text-ink-700">
            <tr><th className="p-3">Applicant</th><th className="p-3">Work</th><th className="p-3">City</th><th className="p-3">Applied</th><th className="p-3">Status</th></tr>
          </thead>
          <tbody>
            {apps.map((a) => (
              <tr key={a.id} className="border-t border-ink-300">
                <td className="p-3"><Link href={`/hr/applications/${a.id}`} className="font-semibold text-primary-700 underline">{a.full_name}</Link></td>
                <td className="p-3">{a.desired_service_family === "healthcare" ? "Healthcare" : "Home and office"}</td>
                <td className="p-3">{one(a.cities)?.name}</td>
                <td className="p-3">{new Date(a.created_at).toLocaleDateString("en-PK", { day: "numeric", month: "short" })}</td>
                <td className="p-3">{APP_STATUS_LABEL[a.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="rounded-xl bg-white p-6 text-ink-700 shadow-sm">Nothing here.</p>
      )}
    </div>
  );
}
