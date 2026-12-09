import { createClient } from "@/lib/supabase/server";
import { ServiceEditor } from "@/components/admin-forms";

export const metadata = { title: "Services | Administration" };

type Sub = { id: string; name: string; description: string | null; display_order: number; is_active: boolean };

export default async function Services() {
  const supabase = await createClient();
  const { data: categories, error } = await supabase.from("categories")
    .select("id, name, subcategories(id, name, description, display_order, is_active)").order("display_order");
  if (error) throw new Error("Could not load services");
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Services</h1>
      <p className="text-sm text-ink-700">Rename services, reorder them, or switch them off. An inactive service disappears from browsing and can&apos;t be booked or chosen in new applications; existing bookings are not affected.</p>
      {categories.map((c) => (
        <section key={c.id} aria-labelledby={`c-${c.id}`} className="space-y-3">
          <h2 id={`c-${c.id}`} className="font-display text-xl font-bold">{c.name}</h2>
          <ul className="space-y-3">
            {[...(c.subcategories as Sub[])].sort((a, b) => a.display_order - b.display_order).map((s) => (
              <li key={s.id} className={`rounded-xl p-4 shadow-sm ${s.is_active ? "bg-white" : "bg-sand"}`}><ServiceEditor s={s} /></li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
