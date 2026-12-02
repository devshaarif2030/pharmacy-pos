import { createClient } from "@supabase/supabase-js";
import { connection } from "next/server";

/**
 * Daily ping (Vercel cron) so the free Supabase project is never paused for inactivity.
 * Runs one tiny read through a public function. Returns no data.
 */
export async function GET() {
  await connection();
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false },
  });
  const { error } = await supabase.rpc("keepalive");
  return Response.json({ ok: !error, at: new Date().toISOString() }, { status: error ? 500 : 200 });
}
