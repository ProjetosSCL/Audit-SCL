import { describe, it, expect } from "vitest";
import { buildSeries, detectOutliers, lastMonthsList, type PeriodPoint } from "@/lib/audit/trend";
import { inferPriceTable } from "@/lib/audit/engine";

const pt = (month: string, base: number, pago: number, risk = 100): PeriodPoint => ({ franchise_id: "F1", month, base, pago, value_at_risk: risk, open_findings: 3, byRule: {} });

describe("Tendência", () => {
  it("calcula retido e percentual e ordena por mês", () => {
    const s = buildSeries([pt("2026-09", 1000, 900), pt("2026-08", 1000, 800)]).get("F1")!;
    expect(s.map((r) => r.month)).toEqual(["2026-08", "2026-09"]);
    expect(s[0]).toMatchObject({ retido: 200, pctRetido: 20 });
  });
  it("não marca variação sem histórico mínimo", () => {
    const s = buildSeries([pt("2026-06", 1000, 900), pt("2026-07", 1000, 700), pt("2026-08", 1000, 500)]).get("F1")!;
    expect(detectOutliers(s)).toEqual([]);
  });
  it("marca mês com retenção muito acima do histórico", () => {
    const s = buildSeries([pt("2026-05", 1000, 900), pt("2026-06", 1000, 895), pt("2026-07", 1000, 905), pt("2026-08", 1000, 900), pt("2026-09", 1000, 700)]).get("F1")!;
    const o = detectOutliers(s);
    expect(o).toMatchObject([{ month: "2026-09", metric: "pct_retido", direction: "up" }]);
  });
  it("lista os últimos meses terminando no mês atual", () => {
    expect(lastMonthsList(3, new Date(2026, 10, 15))).toEqual(["2026-09", "2026-10", "2026-11"]);
  });
});

describe("Tabela de preços inferida", () => {
  const r = (v: number, raio = "R1") => ({ produto: "STONE", grupo_servico: "INSTALAÇÃO", raio, valor_base_os: v });
  it("usa a moda e exige pelo menos 3 amostras", () => {
    const out = inferPriceTable([r(30), r(30), r(31), r(50, "R2"), r(50, "R2")]);
    expect(out).toEqual([{ produto: "STONE", grupo_servico: "INSTALAÇÃO", raio: "R1", expected_valor_base: 30 }]);
  });
  it("ignora valor base zerado ou ausente", () => {
    expect(inferPriceTable([r(0), r(0), r(0)])).toEqual([]);
  });
});
