import { createBrowserClient } from "@supabase/ssr";

/** Browser client with the anon key. Used only for uploads that Storage policies allow. */
export function createClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}
