import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeName } from "./import-types";

export const getConfig = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const db = context.supabase;
  const [franchises, aliases, rules, prices] = await Promise.all([
    db.from("franchises").select("id,display_name,is_active").order("display_name"),
    db.from("franchise_name_aliases").select("id,franchise_id,raw_name").order("raw_name"),
    db.from("audit_rules").select("id,rule_key,name,description,is_enabled").order("id"),
    db.from("price_table_entries").select("id,produto,grupo_servico,raio,expected_valor_base,is_manual_override").order("produto").order("grupo_servico").order("raio"),
  ]);
  if (franchises.error || aliases.error || rules.error || prices.error) throw new Error("Não foi possível carregar as configurações.");
  return { franchises: franchises.data ?? [], aliases: aliases.data ?? [], rules: rules.data ?? [], prices: prices.data ?? [] };
});

export const addAlias = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ franchise_id: z.string().uuid(), raw_name: z.string().trim().min(2).max(120) }))
  .handler(async ({ data, context }) => {
    const normalized = normalizeName(data.raw_name);
    const existing = await context.supabase.from("franchise_name_aliases").select("franchise_id").eq("raw_name_normalized", normalized).maybeSingle();
    if (existing.error) throw new Error("Não foi possível conferir a equivalência.");
    if (existing.data) throw new Error("Este nome já está associado a uma franquia.");
    const { error } = await context.supabase.from("franchise_name_aliases").insert({ franchise_id: data.franchise_id, raw_name: data.raw_name.trim(), raw_name_normalized: normalized, created_by: context.userId });
    if (error) throw new Error("Não foi possível salvar a equivalência.");
    return { ok: true };
  });

export const deleteAlias = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("franchise_name_aliases").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível remover a equivalência.");
    return { ok: true };
  });

export const setRuleEnabled = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.number().int().min(1).max(99), is_enabled: z.boolean() }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("audit_rules").update({ is_enabled: data.is_enabled, updated_by: context.userId }).eq("id", data.id);
    if (error) throw new Error("Não foi possível alterar a regra.");
    return { ok: true };
  });

export const savePriceEntry = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ produto: z.string().trim().min(1).max(60), grupo_servico: z.string().trim().min(1).max(80), raio: z.string().trim().min(1).max(10), expected_valor_base: z.number().min(0).max(100000) }))
  .handler(async ({ data, context }) => {
    const { upsertManualPrice } = await import("./config.server");
    await upsertManualPrice(data, context.userId);
    return { ok: true };
  });

export const deletePriceEntry = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("price_table_entries").delete().eq("id", data.id);
    if (error) throw new Error("Não foi possível remover o preço.");
    return { ok: true };
  });

export const inferPriceTableFn = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { inferPrices } = await import("./config.server");
  return inferPrices(context.userId);
});
