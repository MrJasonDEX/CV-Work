const DEFAULT_CONFIG = Object.freeze({
  supabaseUrl: "",
  supabaseAnonKey: "",
  appName: "TavernStack",
  environment: "development"
});

export function getRuntimeConfig() {
  const supplied = window.TAVERNSTACK_CONFIG || {};
  return Object.freeze({ ...DEFAULT_CONFIG, ...supplied });
}

export function hasBackendConfig(config) {
  return Boolean(config.supabaseUrl && config.supabaseAnonKey);
}
