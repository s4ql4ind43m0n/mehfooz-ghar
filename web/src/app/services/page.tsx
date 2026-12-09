import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Services | Mehfooz Ghar" };

export default async function Services() {
  const supabase = await createClient();
  const { data: categories, error } = await supabase
    .from("categories")
    .select("slug, name, subcategories(slug, name, display_order)")
    .eq("subcategories.is_active", true)
    .order("display_order");
  if (error) throw new Error("Could not load services");

  return (
    <div className="space-y-10">
      <h1 className="font-display text-3xl font-bold">Choose a service</h1>
      {categories.map((c) => (
        <section key={c.slug} id={c.slug} aria-labelledby={`h-${c.slug}`} className="space-y-3">
          <h2 id={`h-${c.slug}`} className="font-display text-xl font-bold">{c.name}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[...(c.subcategories as { slug: string; name: string; display_order: number }[])]
              .sort((a, b) => a.display_order - b.display_order)
              .map((s) => (
                <li key={s.slug}>
                  <Link href={`/services/${s.slug}`} className="block rounded-xl bg-white p-4 shadow-sm hover:ring-2 hover:ring-primary-600">
                    {s.name}
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
