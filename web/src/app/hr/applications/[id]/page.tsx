import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { APP_STATUS_LABEL, CHECK_LABEL } from "@/lib/applications";
import { Activate, Decide, RecordCheck, StartReview } from "@/components/hr-review";
import { rateUnitLabel } from "@/lib/format";
import { DOC_LABEL } from "@/lib/documents";

export const metadata = { title: "Review application | Mehfooz Ghar" };

const IDENTITY = ["manual_everisys", "sms_8009", "verisys_api", "esahulat_biometric"];

export default async function ApplicationDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data: a } = await supabase
    .from("worker_applications")
    .select("*, cities(name), worker_application_subcategories(subcategories(name))")
    .eq("id", id).maybeSingle();
  if (!a) notFound();
  const [{ data: checks }, { data: worker }, { data: account }] = await Promise.all([
    supabase.from("verifications").select("id, method, result, note, verified_at").eq("application_id", id).order("verified_at"),
    supabase.from("worker_profiles").select("id").eq("application_id", id).maybeSingle(),
    a.email ? supabase.from("profiles").select("id, role").eq("email", a.email).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  // Short-lived links, signed with HR's own session so Storage policies apply.
  const { data: docRows } = await supabase.from("application_documents").select("id, doc_type, storage_path, uploaded_at").eq("application_id", id).order("uploaded_at");
  const docs = await Promise.all((docRows ?? []).map(async (d) => {
    const { data } = await supabase.storage.from("application-docs").createSignedUrl(d.storage_path, 300);
    return { ...d, url: data?.signedUrl ?? null, isPdf: d.storage_path.endsWith(".pdf") };
  }));
  const passed = (m: (x: string) => boolean) => (checks ?? []).some((c) => c.result === "pass" && m(c.method));
  const canApprove = passed((m) => IDENTITY.includes(m)) && passed((m) => m === "hr_interview");
  const one = <T,>(x: T | T[]) => (Array.isArray(x) ? x[0] : x);
  const services = (a.worker_application_subcategories as { subcategories: { name: string } | { name: string }[] }[])
    .map((s) => one(s.subcategories)?.name).filter(Boolean).join(", ");
  const card = "space-y-3 rounded-2xl bg-white p-6 shadow-sm";

  return (
    <div className="space-y-6">
      <Link href="/hr" className="text-sm text-primary-700">← All applications</Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">{a.full_name}</h1>
        <span className="rounded-full bg-sand px-3 py-1 text-sm font-semibold">{APP_STATUS_LABEL[a.status]}</span>
      </header>

      <section className={card} aria-labelledby="details">
        <h2 id="details" className="font-display text-xl font-bold">Application</h2>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          {[
            ["CNIC", a.cnic_number], ["Phone", a.phone], ["Email", a.email ?? "—"],
            ["Gender", a.gender], ["Date of birth", a.date_of_birth], ["City", one(a.cities)?.name],
            ["Services", services], ["Experience", a.years_experience !== null ? `${a.years_experience} years` : "—"],
            ["Expected rate", a.expected_rate ? `PKR ${Number(a.expected_rate).toLocaleString("en-PK")} / ${rateUnitLabel(a.expected_rate_unit)}` : "—"],
          ].map(([k, val]) => (
            <div key={k}><dt className="text-ink-500">{k}</dt><dd className="font-semibold">{val}</dd></div>
          ))}
        </dl>
        {a.cover_note && <p className="rounded-lg bg-sand p-3 text-sm text-ink-700">{a.cover_note}</p>}
        {a.rejection_reason && <p className="text-sm text-critical">Rejected: {a.rejection_reason}</p>}
      </section>

      <section className={card} aria-labelledby="documents">
        <h2 id="documents" className="font-display text-xl font-bold">Documents</h2>
        {docs.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {docs.map((d) => (
              <li key={d.id} className="rounded-lg border border-ink-300 p-2 text-sm">
                <p className="mb-2 font-semibold">{DOC_LABEL[d.doc_type] ?? d.doc_type}</p>
                {d.url ? (
                  <a href={d.url} target="_blank" rel="noopener noreferrer" className="block">
                    {d.isPdf ? (
                      <span className="block rounded bg-sand p-6 text-center text-ink-700">PDF: open</span>
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL, not optimisable
                      <img src={d.url} alt={`${DOC_LABEL[d.doc_type]} uploaded by the applicant`} className="h-32 w-full rounded bg-sand object-contain" />
                    )}
                  </a>
                ) : <span className="text-critical">File missing</span>}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-500">No documents uploaded.</p>}
        <p className="text-xs text-ink-500">Links expire after 5 minutes. Reload the page for fresh ones. Checking a document here is a &quot;document reviewed&quot; check, not government verification (BR-025).</p>
      </section>

      <section className={card} aria-labelledby="checks">
        <h2 id="checks" className="font-display text-xl font-bold">Checks</h2>
        {checks?.length ? (
          <ul className="space-y-2 text-sm">
            {checks.map((c) => (
              <li key={c.id} className="rounded-lg border border-ink-300 p-3">
                <span className="font-semibold">{CHECK_LABEL[c.method]}</span>{" "}
                <span className={c.result === "pass" ? "text-primary-700" : "text-critical"}>· {c.result}</span>
                <span className="text-ink-500"> · {new Date(c.verified_at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</span>
                <p className="text-ink-700">{c.note}</p>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-ink-500">No checks recorded yet.</p>}
        {a.status === "in_review" && <RecordCheck app={a.id} />}
      </section>

      <section className={card} aria-labelledby="next">
        <h2 id="next" className="font-display text-xl font-bold">Next step</h2>
        {a.status === "pending_review" && <StartReview app={a.id} />}
        {a.status === "in_review" && <Decide app={a.id} canApprove={canApprove} />}
        {a.status === "approved" && (worker ? (
          <p className="text-sm text-primary-700">Activated. <Link href={`/workers/${worker.id}`} className="underline">View public profile</Link></p>
        ) : account ? (
          <>
            <p className="text-sm text-ink-700">An account with {a.email} exists. Set the rate and activate it as a worker.</p>
            <Activate app={a.id} rate={a.expected_rate ? Number(a.expected_rate) : null} unit={a.expected_rate_unit} />
          </>
        ) : (
          <p className="text-sm text-ink-700">Approved. Ask the applicant to <strong>create an account with {a.email ?? "their email"}</strong>; you can activate it here once they have.</p>
        ))}
        {a.status === "rejected" && <p className="text-sm text-ink-500">This application is closed.</p>}
      </section>
    </div>
  );
}
