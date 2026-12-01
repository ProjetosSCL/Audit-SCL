export const brl = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));
export const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(1).replace(".", ",")}%` : "0,0%");
export const fmtDay = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "—";
  const [y, m, d] = new Date(t - 3 * 3600 * 1000).toISOString().slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
};
export const SEVERITY: Record<string, { label: string; rank: number; tone: "danger" | "warning" | "neutral" | "success" }> = {
  high: { label: "Alta", rank: 0, tone: "danger" },
  medium: { label: "Média", rank: 1, tone: "warning" },
  low: { label: "Baixa", rank: 2, tone: "neutral" },
  info: { label: "Info", rank: 3, tone: "success" },
};
export const REVIEW_LABEL: Record<string, string> = { pendente: "Pendente", contestar: "Contestar", aceito: "Aceito" };
