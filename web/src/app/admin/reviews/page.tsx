import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { fmtDateTime, namesFor } from "@/lib/admin";
import { ReviewModeration } from "@/components/admin-forms";

export const metadata = { title: "Reviews | Administration" };

export default async function Reviews({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const hidden = show === "hidden";
  const supabase = await createClient();
  const { data: reviews, error } = await supabase.from("reviews")
    .select("id, rating, review_text, created_at, client_id, worker_id, flagged_reason, moderated_by")
    .eq("moderation_status", hidden ? "hidden" : "visible")
    .order("rating", { ascending: true }).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error("Could not load reviews");
  const names = await namesFor(supabase, reviews.flatMap((r) => [r.client_id, r.worker_id, r.moderated_by]));

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">Reviews</h1>
      <nav aria-label="Review visibility" className="flex gap-2">
        {[["visible", "Shown"], ["hidden", "Hidden"]].map(([k, label]) => (
          <Link key={k} href={`/admin/reviews?show=${k}`} aria-current={(k === "hidden") === hidden ? "page" : undefined}
            className={`rounded-full px-3 py-1 text-sm ${(k === "hidden") === hidden ? "bg-primary-700 text-white" : "bg-white text-ink-700 shadow-sm"}`}>
            {label}
          </Link>
        ))}
      </nav>
      <p className="text-sm text-ink-700">Hide reviews that break platform rules (abuse, personal details, off-topic). Hidden reviews are kept, leave the public page and stop counting towards the worker&apos;s rating. Lowest ratings are listed first.</p>
      {reviews.length ? (
        <ul className="space-y-3">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <span><strong aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</strong>{" "}
                  for <strong>{names.get(r.worker_id) ?? "—"}</strong> by {names.get(r.client_id) ?? "—"}</span>
                <span className="text-ink-500">{fmtDateTime(r.created_at)}</span>
              </div>
              {r.review_text && <p className="mt-2 text-ink-700">{r.review_text}</p>}
              {hidden && (
                <p className="mt-2 text-sm text-ink-500">Hidden by {names.get(r.moderated_by ?? "") ?? "—"}: {r.flagged_reason ?? "no reason recorded"}</p>
              )}
              <div className="mt-3"><ReviewModeration id={r.id} hidden={hidden} /></div>
            </li>
          ))}
        </ul>
      ) : <p className="rounded-xl bg-white p-6 text-ink-700 shadow-sm">No {hidden ? "hidden" : "shown"} reviews.</p>}
    </div>
  );
}
