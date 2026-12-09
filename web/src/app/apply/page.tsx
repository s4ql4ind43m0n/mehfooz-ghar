import { createClient } from "@/lib/supabase/server";
import { ApplyForm } from "@/components/apply-form";
import { maxBirthDate } from "@/lib/applications";

export const metadata = { title: "Apply as a Muhafiz | Mehfooz Ghar" };

export default async function Apply() {
  const supabase = await createClient();
  const [{ data: cities }, { data: subs }] = await Promise.all([
    supabase.from("cities").select("id, name").eq("is_launched", true).order("name"),
    supabase.from("subcategories").select("id, name, display_order, categories(family, display_order)").eq("is_active", true),
  ]);
  const one = <T,>(x: T | T[]) => (Array.isArray(x) ? x[0] : x);
  const services = (subs ?? [])
    .map((s) => ({ id: s.id, name: s.name, family: one(s.categories)?.family, order: (one(s.categories)?.display_order ?? 0) * 100 + s.display_order }))
    .sort((a, b) => a.order - b.order)
    .map(({ id, name, family }) => ({ id, name, family }));

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold">Apply as a Muhafiz</h1>
        <p className="text-ink-700">
          Tell us about yourself and your work. Our HR team checks your identity and credentials and interviews you.
          Once you are approved, you create an account with the same email and HR activates your profile.
        </p>
      </div>
      <ApplyForm cities={cities ?? []} services={services as never} maxDob={maxBirthDate()} />
    </div>
  );
}
