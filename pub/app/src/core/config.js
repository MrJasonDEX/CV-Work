const DEFAULT_CONFIG = Object.freeze({
  supabaseUrl: "https://nrueqeftisjayvfdnqgo.supabase.co",
  supabaseAnonKey: "sb_publishable_4BmGeuTr4RgoQGj8O-kNxw_Jkqu6P6p",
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
