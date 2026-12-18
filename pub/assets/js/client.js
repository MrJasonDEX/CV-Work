(function () {
  const config = window.TAVERNSTACK_SUPABASE;
  if (!config || !window.supabase?.createClient) {
    console.error("TavernStack could not load its Supabase configuration.");
    return;
  }
  window.tavernstack = window.supabase.createClient(config.url, config.publishableKey, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      flowType: "pkce"
    }
  });
})();
