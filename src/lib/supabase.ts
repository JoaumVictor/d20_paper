import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const D20_APP_SLUG = "d20-paper";

const url = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "").trim();

export const D20_HUB_URL = (import.meta.env.VITE_D20_HUB_URL || "https://d20verse.com").trim().replace(/\/$/, "");

export const isSupabaseConfigured = Boolean(url && key);

export const supabase: SupabaseClient = isSupabaseConfigured
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
  : (null as unknown as SupabaseClient);
