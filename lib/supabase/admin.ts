import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServiceRoleKey, getSupabaseDbSchema, getSupabaseUrl } from "@/lib/env";

export function createAdminClient(): SupabaseClient {
  return createClient(getSupabaseUrl(), getServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { schema: getSupabaseDbSchema() },
  }) as SupabaseClient;
}
