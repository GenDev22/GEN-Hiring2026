import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

export async function authorizeInstitution(institutionId: string, allowedRoles: Role[]) {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return { ok: false as const, status: 503, error: "Supabase is not configured." };
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return { ok: false as const, status: 401, error: "Sign in to continue." };
  const { data: member, error: memberError } = await supabase
    .from("institution_members")
    .select("role")
    .eq("institution_id", institutionId)
    .eq("user_id", authData.user.id)
    .eq("is_active", true)
    .maybeSingle();
  if (memberError || !member) return { ok: false as const, status: 403, error: "You do not have access to this institution." };
  if (!allowedRoles.includes(member.role)) return { ok: false as const, status: 403, error: "Your institution role cannot perform this action." };
  return { ok: true as const, supabase, user: authData.user, role: member.role };
}
