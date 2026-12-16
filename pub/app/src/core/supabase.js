import { hasBackendConfig } from "./config.js";

let client;

export async function getSupabase(config) {
  if (!hasBackendConfig(config)) return null;
  if (client) return client;

  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
  client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  return client;
}
