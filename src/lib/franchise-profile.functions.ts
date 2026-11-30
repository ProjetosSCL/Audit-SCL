import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeProfile, PROFILE_COLUMNS, type FranchiseProfile } from "./franchise-profile";

// As colunas de perfil entram na tabela por migração; o types.ts gerado pode estar defasado, por isso os resultados são tipados aqui.
export const getFranchiseProfiles = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from("franchises").select(PROFILE_COLUMNS).eq("is_active", true).order("display_name");
  if (error) throw new Error("Não foi possível carregar os perfis das franquias. Confira se a migração do perfil foi aplicada no Supabase.");
  return { franchises: (data ?? []) as unknown as FranchiseProfile[] };
});

export const getFranchiseProfile = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ franchise_id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const res = await context.supabase.from("franchises").select(PROFILE_COLUMNS).eq("id", data.franchise_id).maybeSingle();
    if (res.error) throw new Error("Não foi possível carregar o perfil da franquia.");
    return { franchise: (res.data ?? null) as unknown as FranchiseProfile | null };
  });

const optional = (max: number) => z.string().max(max).nullable().optional();
export const updateFranchiseProfile = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ franchise_id: z.string().uuid(), cnpj: optional(30), responsible_leader: optional(200), phone: optional(60), address: optional(600), notes: optional(3000), photo_url: optional(600) }))
  .handler(async ({ data, context }) => {
    const { franchise_id, ...fields } = data;
    const result = normalizeProfile(fields);
    if (!result.ok) throw new Error(result.error);
    if (!Object.keys(result.patch).length) return { ok: true };
    const { error } = await context.supabase.from("franchises").update(result.patch as never).eq("id", franchise_id);
    if (error) throw new Error("Não foi possível salvar o perfil. Confira se a migração do perfil foi aplicada.");
    return { ok: true };
  });
