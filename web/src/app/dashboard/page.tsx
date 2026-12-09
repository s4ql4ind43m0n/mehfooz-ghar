import { createClient } from "@/lib/supabase/server";

export default async function Page() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const { data: profile } = await supabase
    .from("profiles").select("full_name, role").eq("id", String(auth?.claims.sub ?? "")).maybeSingle();
  return (
    <div className="space-y-3">
      <h1 className="font-display text-3xl font-bold">Your bookings</h1>
      <p className="text-ink-700">Signed in as {profile?.full_name ?? "—"} ({profile?.role ?? "unknown role"}).</p>
      <p className="rounded-xl bg-white p-6 text-ink-700 shadow-sm">Booking a Muhafiz opens in the next release. Browse verified workers meanwhile.</p>
    </div>
  );
}
