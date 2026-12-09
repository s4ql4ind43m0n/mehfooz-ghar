import { createClient } from "@/lib/supabase/server";
import { ACTION_LABEL, fmtDateTime, namesFor } from "@/lib/admin";

export const metadata = { title: "Audit log | Administration" };

function detail(meta: Record<string, unknown> | null) {
  if (!meta) return "";
  const parts: string[] = [];
  if (meta.from && meta.to) parts.push(`${meta.from} → ${meta.to}`);
  if (meta.method) parts.push(`${String(meta.method).replaceAll("_", " ")}: ${meta.result ?? ""}`);
  if (meta.reason) parts.push(`“${meta.reason}”`);
  return parts.join(" · ");
}

export default async function Audit() {
  const supabase = await createClient();
  const { data: rows, error } = await supabase.from("admin_actions")
    .select("id, actor_id, action, target_type, target_id, metadata, created_at").order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error("Could not load the audit log");
  const names = await namesFor(supabase, rows.map((r) => r.actor_id));
  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">Audit log</h1>
      <p className="text-sm text-ink-700">The latest 200 HR and admin actions. Entries can&apos;t be edited or deleted.</p>
      <table className="w-full overflow-hidden rounded-xl bg-white text-sm shadow-sm">
        <thead className="bg-sand text-left text-ink-700"><tr><th className="p-3">When</th><th className="p-3">Who</th><th className="p-3">What</th><th className="p-3">Details</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-t border-ink-300/40 align-top">
              <td className="whitespace-nowrap p-3">{fmtDateTime(r.created_at)}</td>
              <td className="p-3">{names.get(r.actor_id) ?? "—"}</td>
              <td className="p-3">{ACTION_LABEL[r.action] ?? r.action}</td>
              <td className="p-3 text-ink-700">{detail(r.metadata as Record<string, unknown> | null)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
