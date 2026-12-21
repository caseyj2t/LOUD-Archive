import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? "";

let isValidSupabaseUrl = false;
if (supabaseUrl) {
  try {
    const url = new URL(supabaseUrl);
    isValidSupabaseUrl =
      url.protocol === "https:" ||
      (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname));
  } catch {
    isValidSupabaseUrl = false;
  }
}

export const isSupabaseConfigured = isValidSupabaseUrl && Boolean(supabaseAnonKey);
export const supabaseConfigurationError =
  !supabaseUrl && !supabaseAnonKey
    ? ""
    : !isValidSupabaseUrl
    ? "VITE_SUPABASE_URL precisa ser uma URL HTTPS válida (HTTP é aceito apenas em localhost)."
    : !supabaseAnonKey
    ? "VITE_SUPABASE_ANON_KEY não foi configurada."
    : "";

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
