import { createClient, SupabaseClient } from '@supabase/supabase-js';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

const RUNTIME_CONFIG_KEY = 'kotonoha_supabase_config_v1';

let cachedClient: SupabaseClient | null = null;
let cachedConfigSig = '';

export function getSupabaseConfig(): SupabaseConfig | null {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey };
  }

  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(RUNTIME_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
        if (parsed.url?.trim() && parsed.anonKey?.trim()) {
          return { url: parsed.url.trim(), anonKey: parsed.anonKey.trim() };
        }
      }
    } catch {
      // ignore malformed runtime config
    }
  }
  return null;
}

export function hasBuiltInSupabaseEnv(): boolean {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
  return Boolean(envUrl && envKey);
}

export function saveRuntimeSupabaseConfig(config: SupabaseConfig | null) {
  if (typeof window === 'undefined') return;
  if (!config || !config.url.trim() || !config.anonKey.trim()) {
    localStorage.removeItem(RUNTIME_CONFIG_KEY);
  } else {
    localStorage.setItem(
      RUNTIME_CONFIG_KEY,
      JSON.stringify({ url: config.url.trim(), anonKey: config.anonKey.trim() })
    );
  }
  cachedClient = null;
  cachedConfigSig = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const sig = `${cfg.url}::${cfg.anonKey}`;
  if (!cachedClient || cachedConfigSig !== sig) {
    cachedClient = createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    cachedConfigSig = sig;
  }
  return cachedClient;
}
