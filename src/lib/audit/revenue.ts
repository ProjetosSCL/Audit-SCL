/**
 * Receita não realizada: OS canceladas sem visita (não entram na apuração, logo não geram pagamento).
 * Funções puras, sem imports, para rodar também com node --experimental-strip-types.
 */
export type MotivoCategoria = "STOCKOUT" | "ENDERECO_INCORRETO" | "CANCELADA_CONTRATANTE" | "OUTRO";

/** Categorias exibidas. `foraDaFranquia` = causa que não depende da franquia (entra no total por padrão). */
export const CATEGORIAS: { key: MotivoCategoria; label: string; foraDaFranquia: boolean }[] = [
  { key: "STOCKOUT", label: "Stockout (sem máquina)", foraDaFranquia: true },
  { key: "ENDERECO_INCORRETO", label: "Endereço incorreto", foraDaFranquia: true },
  { key: "CANCELADA_CONTRATANTE", label: "Cancelada pelo contratante", foraDaFranquia: true },
  { key: "OUTRO", label: "Outros motivos", foraDaFranquia: false },
];

const strip = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Converte a "Descrição Motivo" do Workinfinity numa categoria fixa. O texto original nunca é guardado
 * (campo livre pode conter dados de cliente): só a categoria vai para o banco.
 */
export function motivoCategoria(text: string | null | undefined): MotivoCategoria | null {
  const t = strip(text ?? "");
  if (!t) return null;
  if (/\bstock\s*-?\s*out\b|sem estoque/.test(t)) return "STOCKOUT";
  if (/endereco (incorreto|errado)/.test(t)) return "ENDERECO_INCORRETO";
  if (/cancelad[ao] pel[oa] contratante/.test(t)) return "CANCELADA_CONTRATANTE";
  return "OUTRO";
}

export interface Candidate {
  franchise_id: string; month: string; /* YYYY-MM */
  contratante: string | null; grupo_servico: string | null; cidade: string | null; categoria: string | null;
}
export interface Valued extends Candidate { raio: string | null; estimado: number | null; piso: number | null }
export interface LossRow { franchise_id: string; month: string; categoria: string; n: number; estimado: number; piso: number; sem_preco: number }

const k3 = (p: string, g: string, r: string) => [strip(p), strip(g), strip(r)].join("|");
export const cityKey = (franchiseId: string, cidade: string | null) => `${franchiseId}|${strip(cidade ?? "")}`;
export const priceMap = (entries: { produto: string; grupo_servico: string; raio: string; expected_valor_base: number }[]) =>
  new Map(entries.map((e) => [k3(e.produto, e.grupo_servico, e.raio), e.expected_valor_base]));

/** Produto da tabela de preços a partir do contratante e do grupo de serviço do Workinfinity. */
export function produtoDe(contratante: string | null, grupo: string | null): string | null {
  if (/suprimento/.test(strip(grupo ?? ""))) return "BOBINA";
  const c = strip(contratante ?? "");
  if (c === "ton") return "TON";
  return c.includes("stone") ? "STONE" : null;
}

/**
 * Valor que a franquia teria recebido: tabela de preços para produto + serviço + raio da cidade.
 * Cidade sem raio conhecido usa R1 (o menor valor), então a estimativa nunca passa do real por falta de dado.
 * `piso` = sempre o valor do raio R1.
 */
export function valuate(c: Candidate, prices: Map<string, number>, raioOfCity: Map<string, string>): Valued {
  const produto = produtoDe(c.contratante, c.grupo_servico), grupo = c.grupo_servico;
  const raio = raioOfCity.get(cityKey(c.franchise_id, c.cidade)) ?? null;
  if (!produto || !grupo) return { ...c, raio, estimado: null, piso: null };
  return { ...c, raio, estimado: prices.get(k3(produto, grupo, raio ?? "R1")) ?? null, piso: prices.get(k3(produto, grupo, "R1")) ?? null };
}

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export function aggregateLoss(rows: Valued[]): LossRow[] {
  const m = new Map<string, LossRow>();
  for (const r of rows) {
    const categoria = r.categoria ?? "OUTRO", key = `${r.franchise_id}|${r.month}|${categoria}`;
    const o = m.get(key) ?? { franchise_id: r.franchise_id, month: r.month, categoria, n: 0, estimado: 0, piso: 0, sem_preco: 0 };
    o.n++;
    if (r.estimado == null) o.sem_preco++; else o.estimado += r.estimado;
    o.piso += r.piso ?? 0;
    m.set(key, o);
  }
  return [...m.values()].map((o) => ({ ...o, estimado: r2(o.estimado), piso: r2(o.piso) }));
}
