import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Administration | Mehfooz Ghar" };

export default async function AdminHome() {
  const supabase = await createClient();
  const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
  const head = { count: "exact" as const, head: true };
  const [active, suspended, open, hidden, inactive, staff] = await Promise.all([
    count(supabase.from("worker_profiles").select("id", head).eq("status", "published")),
    count(supabase.from("worker_profiles").select("id", head).eq("status", "suspended")),
    count(supabase.from("worker_applications").select("id", head).in("status", ["pending_review", "in_review"])),
    count(supabase.from("reviews").select("id", head).eq("moderation_status", "hidden")),
    count(supabase.from("subcategories").select("id", head).eq("is_active", false)),
    count(supabase.from("profiles").select("id", head).in("role", ["hr", "admin"])),
  ]);
  const tiles = [
    { label: "Active workers", value: active, href: "/admin/workers" },
    { label: "Suspended workers", value: suspended, href: "/admin/workers?status=suspended" },
    { label: "Applications to review", value: open, href: "/hr" },
    { label: "Hidden reviews", value: hidden, href: "/admin/reviews?show=hidden" },
    { label: "Inactive services", value: inactive, href: "/admin/services" },
    { label: "HR and admin accounts", value: staff, href: "/admin/staff" },
  ];
  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">Administration</h1>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link href={t.href} className="block rounded-xl bg-white p-5 shadow-sm hover:ring-2 hover:ring-primary-600">
              <span className="block font-display text-3xl font-bold">{t.value}</span>
              <span className="text-sm text-ink-700">{t.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="text-sm text-ink-500">Every change made here is recorded in the audit log with who made it and why.</p>
    </div>
  );
}
