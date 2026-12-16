import { getSupabase } from "../../core/supabase.js";

export async function getCurrentSession(config) {
  const client = await getSupabase(config);
  if (!client) return { client: null, session: null, configured: false };
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return { client, session: data.session, configured: true };
}

export async function signOut(client) {
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) throw error;
}
