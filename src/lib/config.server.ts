import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { fetchAll } from "./audit.server";
import { inferPriceTable } from "./audit/engine";

const k = (e: { produto: string; grupo_servico: string; raio: string }) =>
  [e.produto, e.grupo_servico, e.raio].map((s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()).join("|");

/** Cria ou altera uma entrada manual (protegida contra a inferência automática). */
export async function upsertManualPrice(entry: { produto: string; grupo_servico: string; raio: string; expected_valor_base: number }, userId: string) {
  const { error } = await supabaseAdmin.from("price_table_entries")
    .upsert({ ...entry, is_manual_override: true, updated_by: userId }, { onConflict: "produto,grupo_servico,raio" });
  if (error) throw new Error("Não foi possível salvar o preço.");
}

/** Recalcula a moda do valor base sobre todo o histórico, sem sobrescrever edições manuais. */
export async function inferPrices(userId: string) {
  const history = await fetchAll<{ produto: string | null; grupo_servico: string | null; raio: string | null; valor_base_os: number | null }>(
    (f, t) => supabaseAdmin.from("stone_os_records").select("produto,grupo_servico,raio,valor_base_os").order("id").range(f, t));
  const inferred = inferPriceTable(history);
  const existing = await fetchAll<{ produto: string; grupo_servico: string; raio: string; expected_valor_base: number; is_manual_override: boolean }>(
    (f, t) => supabaseAdmin.from("price_table_entries").select("produto,grupo_servico,raio,expected_valor_base,is_manual_override").order("id").range(f, t));
  const byKey = new Map(existing.map((e) => [k(e), e]));
  let upserted = 0, skipped_manual = 0;
  for (const e of inferred) {
    const cur = byKey.get(k(e));
    if (cur?.is_manual_override) { skipped_manual++; continue; }
    if (cur && cur.expected_valor_base === e.expected_valor_base) continue;
    const { error } = await supabaseAdmin.from("price_table_entries")
      .upsert(cur ? { produto: cur.produto, grupo_servico: cur.grupo_servico, raio: cur.raio, expected_valor_base: e.expected_valor_base, is_manual_override: false, updated_by: userId }
                  : { ...e, is_manual_override: false, updated_by: userId }, { onConflict: "produto,grupo_servico,raio" });
    if (error) throw new Error("Não foi possível atualizar a tabela de preços.");
    upserted++;
  }
  return { upserted, skipped_manual, inferred: inferred.length };
}
