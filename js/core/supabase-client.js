// Supabase client bootstrap (reads window.NF_CONFIG from js/config.js).
const cfg = window.NF_CONFIG || {};

export const SUPABASE_URL = cfg.SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = cfg.SUPABASE_ANON_KEY || '';

export function isConfigured() {
  return (
    /^https?:\/\//.test(SUPABASE_URL) &&
    !SUPABASE_URL.includes('PASTE_') &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes('PASTE_')
  );
}

let client = null;

/** Singleton client. Throws CONFIG_MISSING until config.js is filled in. */
export function sb() {
  if (!isConfigured()) throw new Error('CONFIG_MISSING');
  if (!client) {
    client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        storageKey: 'nf_auth',
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    });
  }
  return client;
}
