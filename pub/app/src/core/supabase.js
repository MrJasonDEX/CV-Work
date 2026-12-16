import { hasBackendConfig } from "./config.js";

let client;

export async function getSupabase(config) {
  if (!hasBackendConfig(config)) return null;
  if (client) return client;

  const createClient = window.supabase?.createClient;
  if (!createClient) throw new Error("TavernStack connection library is unavailable. Reconnect and reload the app.");
  client = createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  return client;
}
