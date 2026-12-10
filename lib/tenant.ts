import type { BrowserSupabaseClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/database.types";
import { requireInstitutionId } from "@/lib/domain";

type Tables = Database["public"]["Tables"];
export type TenantTableName = { [K in keyof Tables]: "institution_id" extends keyof Tables[K]["Row"] ? K : never }[keyof Tables];

/** Scope every browser query explicitly; database RLS remains the authoritative tenant boundary. */
export function tenantQuery<T extends TenantTableName>(
  client: BrowserSupabaseClient,
  table: T,
  institutionId: string | null | undefined,
) {
  const tenantId = requireInstitutionId(institutionId);
  // Supabase's union-table overload loses the shared column key; the table-name generic still limits callers to tenant tables.
  return client.from(table as never).select("*").eq("institution_id" as never, tenantId);
}
