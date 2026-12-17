const DEFAULT_CONFIG = Object.freeze({
  supabaseUrl: "https://nrueqeftisjayvfdnqgo.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ydWVxZWZ0aXNqYXl2ZmRucWdvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyNTMwNDksImV4cCI6MjExMjgyOTA0OX0.6z_Iiv-uCRNsqoFTLKalNwSXEX4r5HTH6I0eSCEVLCY",
  appName: "TavernStack",
  environment: "production"
});

export function getRuntimeConfig() {
  const supplied = window.TAVERNSTACK_CONFIG || {};
  return Object.freeze({ ...DEFAULT_CONFIG, ...supplied });
}

export function hasBackendConfig(config) {
  return Boolean(config.supabaseUrl && config.supabaseAnonKey);
}
