import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

/**
 * Deletes the signed-in person's account and every row they own.
 * Called from Me > Delete my account. Needs the caller's JWT; the service role key stays on the server.
 * Deploy: supabase functions deploy delete-account
 */

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Child tables first (pantry_usage points at pantry), profiles last.
const USER_TABLES = [
  "pantry_usage",
  "pantry",
  "transactions",
  "debts",
  "budgets",
  "money_tasks",
  "meal_plans",
  "shopping_list",
  "food_budget",
  "debit_orders",
  "ai_usage",
];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Not signed in" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: { user }, error: userErr } = await userClient.auth.getUser();
  if (userErr || !user) return json({ error: "Not signed in" }, 401);

  const admin = createClient(supabaseUrl, serviceKey);
  const failed: string[] = [];
  for (const table of USER_TABLES) {
    const { error } = await admin.from(table).delete().eq("user_id", user.id);
    // A table that does not exist yet (migration not run) holds no data: skip it.
    if (error && !["42P01", "PGRST205"].includes(error.code ?? "")) failed.push(`${table}: ${error.message}`);
  }
  const { error: profileErr } = await admin.from("profiles").delete().eq("id", user.id);
  if (profileErr) failed.push(`profiles: ${profileErr.message}`);
  if (failed.length) return json({ error: `Some data could not be deleted. ${failed.join("; ")}` }, 500);

  const { error: authErr } = await admin.auth.admin.deleteUser(user.id);
  if (authErr) return json({ error: `Data deleted, but the login could not be removed. ${authErr.message}` }, 500);

  return json({ deleted: true });
});
