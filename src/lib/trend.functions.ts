import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { PeriodPoint } from "./audit/trend";
import { lastMonthsList } from "./audit/trend";

/** Pontos mensais por franquia (totais do período + valor estimado em aberto por regra). */
export const getTrend = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ months: z.number().int().min(2).max(24) }))
  .handler(async ({ data, context }) => {
    const { fetchAll } = await import("./audit.server");
    const db = context.supabase;
    const first = `${lastMonthsList(data.months)[0]}-01`;
    const [franchises, periods, rules] = await Promise.all([
      db.from("franchises").select("id,display_name").eq("is_active", true).order("display_name"),
      db.from("audit_periods").select("id,franchise_id,reference_month,total_valor_base,total_valor_pago,open_findings_count,value_at_risk,status").gte("reference_month", first).eq("status", "processed"),
      db.from("audit_rules").select("id,name").order("id"),
    ]);
    if (franchises.error || periods.error || rules.error) throw new Error("Não foi possível carregar a tendência.");
    const byPeriod = new Map((periods.data ?? []).map((p) => [p.id, p]));
    const points = new Map<string, PeriodPoint>();
    for (const p of periods.data ?? [])
      points.set(p.id, { franchise_id: p.franchise_id, month: p.reference_month.slice(0, 7), base: p.total_valor_base ?? 0, pago: p.total_valor_pago ?? 0, value_at_risk: p.value_at_risk, open_findings: p.open_findings_count, byRule: {} });
    const ids = [...byPeriod.keys()];
    if (ids.length) {
      const findings = await fetchAll<{ audit_period_id: string; rule_id: number; diferenca: number | null }>(
        (f, t) => db.from("audit_findings").select("audit_period_id,rule_id,diferenca").in("audit_period_id", ids).in("review_status", ["pendente", "contestar"]).order("id").range(f, t));
      for (const f of findings) {
        const pt = points.get(f.audit_period_id);
        if (pt) pt.byRule[f.rule_id] = (pt.byRule[f.rule_id] ?? 0) + (f.diferenca ?? 0);
      }
    }
    return { franchises: franchises.data ?? [], rules: rules.data ?? [], points: [...points.values()] };
  });
