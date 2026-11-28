/** Séries mensais por franquia e detecção de variações atípicas (funções puras). */
export interface PeriodPoint {
  franchise_id: string; month: string; /* YYYY-MM */ base: number; pago: number;
  value_at_risk: number; open_findings: number; byRule: Record<number, number>;
}
export interface TrendRow extends PeriodPoint { retido: number; pctRetido: number }
export interface Outlier {
  franchise_id: string; month: string; metric: "pct_retido" | "value_at_risk";
  value: number; mean: number; sd: number; z: number; direction: "up" | "down";
}

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

export function buildSeries(points: PeriodPoint[]): Map<string, TrendRow[]> {
  const out = new Map<string, TrendRow[]>();
  for (const p of points) {
    const retido = p.base - p.pago;
    const row: TrendRow = { ...p, retido: round(retido), pctRetido: p.base ? round((100 * retido) / p.base) : 0 };
    out.set(p.franchise_id, [...(out.get(p.franchise_id) ?? []), row]);
  }
  for (const rows of out.values()) rows.sort((a, b) => (a.month < b.month ? -1 : 1));
  return out;
}

/** Marca meses que fogem da média dos meses anteriores da mesma franquia (precisa de histórico mínimo). */
export function detectOutliers(series: TrendRow[], opts: { minHistory?: number; zLimit?: number } = {}): Outlier[] {
  const minHistory = opts.minHistory ?? 3, zLimit = opts.zLimit ?? 2;
  const found: Outlier[] = [];
  const metrics: { key: "pct_retido" | "value_at_risk"; get: (r: TrendRow) => number; floor: (mean: number) => number }[] = [
    { key: "pct_retido", get: (r) => r.pctRetido, floor: () => 0.5 },
    { key: "value_at_risk", get: (r) => r.value_at_risk, floor: (mean) => Math.max(10, 0.1 * Math.abs(mean)) },
  ];
  for (let i = minHistory; i < series.length; i++) {
    const row = series[i] as TrendRow;
    for (const m of metrics) {
      const prev = series.slice(0, i).map(m.get);
      const mean = prev.reduce((a, b) => a + b, 0) / prev.length;
      const sd = Math.sqrt(prev.reduce((a, b) => a + (b - mean) ** 2, 0) / prev.length);
      const value = m.get(row), scale = Math.max(sd, m.floor(mean)), z = (value - mean) / scale;
      if (Math.abs(z) >= zLimit)
        found.push({ franchise_id: row.franchise_id, month: row.month, metric: m.key, value: round(value), mean: round(mean), sd: round(sd), z: round(z), direction: z > 0 ? "up" : "down" });
    }
  }
  return found;
}

export function lastMonthsList(n: number, from = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(from.getFullYear(), from.getMonth() - (n - 1 - i), 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
}
