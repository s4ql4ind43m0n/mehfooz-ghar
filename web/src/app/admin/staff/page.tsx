import { createClient } from "@/lib/supabase/server";
import { GrantRole, RoleChange } from "@/components/admin-forms";

export const metadata = { title: "Staff | Administration" };

export default async function Staff() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const me = String(auth?.claims.sub ?? "");
  const { data: staff, error } = await supabase.from("profiles")
    .select("id, full_name, email, role").in("role", ["hr", "admin"]).order("role").order("full_name");
  if (error) throw new Error("Could not load staff");
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">Staff</h1>
      <section className="space-y-3 rounded-2xl bg-white p-6 shadow-sm" aria-labelledby="grant">
        <h2 id="grant" className="font-display text-xl font-bold">Give someone HR or admin access</h2>
        <GrantRole />
      </section>
      <section aria-labelledby="list" className="space-y-3">
        <h2 id="list" className="font-display text-xl font-bold">HR and admin accounts</h2>
        <table className="w-full overflow-hidden rounded-xl bg-white text-sm shadow-sm">
          <thead className="bg-sand text-left text-ink-700"><tr><th className="p-3">Name</th><th className="p-3">Email</th><th className="p-3">Role</th></tr></thead>
          <tbody>
            {staff.map((p) => (
              <tr key={p.id} className="border-t border-ink-300/40">
                <td className="p-3">{p.full_name}</td><td className="p-3">{p.email}</td>
                <td className="p-3"><RoleChange id={p.id} role={p.role} self={p.id === me} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm text-ink-500">Set a role back to Client to remove access. Workers are created only through HR activation. Role changes apply at the person&apos;s next sign-in.</p>
      </section>
    </div>
  );
}
