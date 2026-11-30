import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { lastMonthsList } from "./audit/trend";

/**
 * Receita não realizada por franquia e mês: chamados CANCELADOS, sem visita e sem técnico que não entraram na apuração.
 * Valor = tabela de preços (produto + serviço + raio da cidade); cidade sem raio conhecido usa R1.
 */
export const getUnrealizedRevenue = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ months: z.number().int().min(1).max(24) }))
  .handler(async ({ data, context }) => {
    const { fetchAll } = await import("./audit.server");
    const { inferPriceTable } = await import("./audit/engine");
    const { aggregateLoss, cityKey, priceMap, valuate } = await import("./audit/revenue");
    const db = context.supabase;
    const range = lastMonthsList(data.months);
    const [franchises, periods, entries] = await Promise.all([
      db.from("franchises").select("id,display_name").eq("is_active", true).order("display_name"),
      db.from("audit_periods").select("id,franchise_id,reference_month,stone_file_id,workinfinity_file_id").gte("reference_month", `${range[0]}-01`),
      db.from("price_table_entries").select("produto,grupo_servico,raio,expected_valor_base"),
    ]);
    if (franchises.error || periods.error || entries.error) throw new Error("Não foi possível carregar a receita não realizada.");
    const empty = { franchises: franchises.data ?? [], months: range, rows: [] as ReturnType<typeof aggregateLoss>, needsReimport: false, priceSource: "nenhuma" as "tabela" | "inferida" | "nenhuma" };
    const withWi = (periods.data ?? []).filter((p) => p.workinfinity_file_id);
    if (!withWi.length) return empty;
    const periodInfo = new Map(withWi.map((p) => [p.id, { franchise_id: p.franchise_id, month: p.reference_month.slice(0, 7) }]));

    const cands = await fetchAll<{ audit_period_id: string; chamado_key: string; contratante: string | null; grupo_servico: string | null; cidade: string | null; descricao_motivo: string | null }>(
      (f, t) => db.from("workinfinity_records").select("audit_period_id,chamado_key,contratante,grupo_servico,cidade,descricao_motivo")
        .in("audit_period_id", [...periodInfo.keys()]).ilike("status", "cancelada").is("tecnico", null).or("numero_visitas.is.null,numero_visitas.eq.0").order("id").range(f, t));
    if (!cands.length) return empty;

    // Quem já está na apuração da Stone não é receita perdida.
    const inStone = new Set<string>();
    for (let i = 0; i < cands.length; i += 150) {
      const { data: rows, error } = await db.from("stone_os_records").select("audit_period_id,os_key").in("os_key", cands.slice(i, i + 150).map((c) => c.chamado_key));
      if (error) throw new Error("Não foi possível conferir a apuração da Stone.");
      for (const r of rows ?? []) inStone.add(`${r.audit_period_id}|${r.os_key}`);
    }

    // Raio por cidade e (se a tabela estiver vazia) preços, a partir das duas apurações mais recentes de cada franquia.
    const recent = new Map<string, { id: string; month: string }[]>();
    for (const p of (periods.data ?? []).filter((x) => x.stone_file_id))
      recent.set(p.franchise_id, [...(recent.get(p.franchise_id) ?? []), { id: p.id, month: p.reference_month }]);
    const stonePeriods = new Map<string, string>();
    for (const [fid, list] of recent) for (const p of list.sort((a, b) => (a.month < b.month ? 1 : -1)).slice(0, 2)) stonePeriods.set(p.id, fid);
    const stone = stonePeriods.size ? await fetchAll<{ audit_period_id: string; cidade: string | null; raio: string | null; produto: string | null; grupo_servico: string | null; valor_base_os: number | null }>(
      (f, t) => db.from("stone_os_records").select("audit_period_id,cidade,raio,produto,grupo_servico,valor_base_os").in("audit_period_id", [...stonePeriods.keys()]).order("id").range(f, t)) : [];
    const count = new Map<string, Map<string, number>>();
    for (const r of stone) {
      if (!r.raio || !/^R\d$/i.test(r.raio)) continue;
      const key = cityKey(stonePeriods.get(r.audit_period_id) as string, r.cidade), m = count.get(key) ?? new Map<string, number>();
      m.set(r.raio.toUpperCase(), (m.get(r.raio.toUpperCase()) ?? 0) + 1);
      count.set(key, m);
    }
    const raioOfCity = new Map([...count].map(([k, m]) => [k, [...m.entries()].sort((a, b) => b[1] - a[1])[0]![0]]));
    const table = entries.data ?? [];
    const priceSource = table.length ? "tabela" as const : stone.length ? "inferida" as const : "nenhuma" as const;
    const prices = priceMap(table.length ? table : inferPriceTable(stone));

    const valued = cands.filter((c) => !inStone.has(`${c.audit_period_id}|${c.chamado_key}`)).map((c) => {
      const info = periodInfo.get(c.audit_period_id) as { franchise_id: string; month: string };
      return valuate({ franchise_id: info.franchise_id, month: info.month, contratante: c.contratante, grupo_servico: c.grupo_servico, cidade: c.cidade, categoria: c.descricao_motivo }, prices, raioOfCity);
    });
    return { franchises: franchises.data ?? [], months: range, rows: aggregateLoss(valued), needsReimport: valued.length > 0 && valued.every((v) => !v.categoria), priceSource };
  });
