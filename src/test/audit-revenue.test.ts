import { describe, it, expect } from "vitest";
import { aggregateLoss, cityKey, motivoCategoria, priceMap, produtoDe, valuate, type Candidate } from "@/lib/audit/revenue";

const prices = priceMap([
  { produto: "TON", grupo_servico: "INSTALAÇÃO", raio: "R1", expected_valor_base: 18.41 },
  { produto: "TON", grupo_servico: "INSTALAÇÃO", raio: "R2", expected_valor_base: 23.53 },
  { produto: "TON", grupo_servico: "TROCA", raio: "R1", expected_valor_base: 18.41 },
  { produto: "STONE", grupo_servico: "DESINSTALAÇÃO", raio: "R1", expected_valor_base: 33.76 },
]);
const cities = new Map([[cityKey("F1", "São Mamede"), "R2"]]);
const cand = (o: Partial<Candidate> = {}): Candidate => ({ franchise_id: "F1", month: "2026-10", contratante: "TON", grupo_servico: "INSTALAÇÃO", cidade: "SÃO MAMEDE", categoria: "STOCKOUT", ...o });

describe("Receita não realizada", () => {
  it("classifica o motivo em categorias fixas e nunca guarda o texto livre", () => {
    expect(motivoCategoria("Stockout")).toBe("STOCKOUT");
    expect(motivoCategoria("STOCK OUT")).toBe("STOCKOUT");
    expect(motivoCategoria("(Remanejamento) Endereço incorreto")).toBe("ENDERECO_INCORRETO");
    expect(motivoCategoria("Cancelada pelo contratante")).toBe("CANCELADA_CONTRATANTE");
    expect(motivoCategoria("Cliente João ligou e pediu para cancelar")).toBe("OUTRO");
    expect(motivoCategoria("  ")).toBeNull();
    expect(motivoCategoria(null)).toBeNull();
  });
  it("deduz o produto da tabela de preços", () => {
    expect(produtoDe("TON", "TROCA")).toBe("TON");
    expect(produtoDe("STONE PAGAMENTOS", "INSTALAÇÃO")).toBe("STONE");
    expect(produtoDe("STONE PAGAMENTOS", "ENVIO DE SUPRIMENTOS")).toBe("BOBINA");
    expect(produtoDe("OUTRO", "TROCA")).toBeNull();
  });
  it("valora pelo raio da cidade (ignorando maiúsculas e acentos) e calcula o piso em R1", () => {
    expect(valuate(cand(), prices, cities)).toMatchObject({ raio: "R2", estimado: 23.53, piso: 18.41 });
  });
  it("cidade sem raio conhecido usa R1; sem preço fica nulo", () => {
    expect(valuate(cand({ cidade: "OUTRA" }), prices, cities)).toMatchObject({ raio: null, estimado: 18.41, piso: 18.41 });
    expect(valuate(cand({ grupo_servico: "DESINSTALAÇÃO" }), prices, cities)).toMatchObject({ estimado: null, piso: null });
  });
  it("agrega por franquia, mês e motivo e conta OS sem preço", () => {
    const rows = [valuate(cand(), prices, cities), valuate(cand({ cidade: "X" }), prices, cities), valuate(cand({ grupo_servico: "DESINSTALAÇÃO" }), prices, cities),
      valuate(cand({ categoria: "CANCELADA_CONTRATANTE", contratante: "STONE PAGAMENTOS", grupo_servico: "DESINSTALAÇÃO", cidade: "X" }), prices, cities)];
    const out = aggregateLoss(rows);
    expect(out.find((r) => r.categoria === "STOCKOUT")).toEqual({ franchise_id: "F1", month: "2026-10", categoria: "STOCKOUT", n: 3, estimado: 41.94, piso: 36.82, sem_preco: 1 });
    expect(out.find((r) => r.categoria === "CANCELADA_CONTRATANTE")).toMatchObject({ n: 1, estimado: 33.76, piso: 33.76 });
  });
  it("motivo ausente cai em OUTRO", () => {
    expect(aggregateLoss([valuate(cand({ categoria: null }), prices, cities)])[0]).toMatchObject({ categoria: "OUTRO", n: 1 });
  });
});
