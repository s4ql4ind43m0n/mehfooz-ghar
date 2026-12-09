import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  const { data: categories } = await supabase
    .from("categories")
    .select("slug, name, family, subcategories(name)")
    .eq("subcategories.is_active", true)
    .order("display_order");

  return (
    <div className="space-y-14">
      <section className="grid gap-8 md:grid-cols-2 md:items-center">
        <div className="space-y-5">
          <span className="inline-block rounded-full bg-accent-100 px-3 py-1 text-xs font-semibold text-accent-600">Lahore</span>
          <h1 className="font-display text-4xl font-bold leading-tight md:text-5xl">
            Hire home care and home staff you can actually trust.
          </h1>
          <p className="text-lg text-ink-700">
            Every Muhafiz is identity-checked, credential-checked and interviewed by our HR team before anyone can book them.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/services" className="rounded-lg bg-primary-700 px-5 py-3 font-semibold text-white hover:bg-primary-900">Find a Muhafiz</Link>
            <Link href="/sign-up" className="rounded-lg border border-primary-700 px-5 py-3 font-semibold text-primary-700">Create an account</Link>
          </div>
        </div>
        <ol className="grid gap-3 rounded-2xl bg-white p-6 shadow-sm" aria-label="How it works">
          {["Apply: workers submit identity documents and certificates.",
            "Vet: HR verifies the CNIC, checks credentials and interviews.",
            "Book: you choose a verified worker and a time.",
            "Review: you rate the work once it is completed."].map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-100 text-sm font-bold text-primary-700">{i + 1}</span>
              <span className="text-ink-700">{step}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="services-heading" className="space-y-4">
        <h2 id="services-heading" className="font-display text-2xl font-bold">Services</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(categories ?? []).map((c) => (
            <Link key={c.slug} href={`/services#${c.slug}`} className="rounded-2xl bg-white p-5 shadow-sm hover:ring-2 hover:ring-primary-600">
              <h3 className="font-display text-lg font-bold">{c.name}</h3>
              <p className="mt-1 text-sm text-ink-500">{(c.subcategories as { name: string }[]).map((s) => s.name).join(", ")}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
