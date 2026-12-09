import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY; 

export const isSupabaseConfigured = !!(supabaseUrl && supabaseKey);

let client: SupabaseClient | null = null;

function getClient(): SupabaseClient {
  if (!isSupabaseConfigured || !supabaseUrl || !supabaseKey) {
    throw new Error("supabase_nao_configurado");
  }
  client ??= createClient(supabaseUrl, supabaseKey);
  return client;
}

export const supabase = {
  get auth() {
    return getClient().auth;
  },
} satisfies Pick<SupabaseClient, "auth">;
