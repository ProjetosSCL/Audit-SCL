import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LayoutGrid, List, Search, UploadCloud } from "lucide-react";
import { getDashboard } from "@/lib/dashboard.functions";
import { getUnrealizedRevenue } from "@/lib/revenue.functions";
import { CATEGORIAS } from "@/lib/audit/revenue";
import { brl, pct } from "@/lib/audit-format";
import { currentMonth } from "@/lib/months";
import { periodStatus } from "@/lib/period-status";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MetricStrip } from "@/components/ds/metric";
import { MonthPicker } from "@/components/ds/month-picker";
import { Notice } from "@/components/ds/notice";
import { RetentionBar } from "@/components/ds/retention-bar";
import { StatusPill } from "@/components/ds/status-pill";
import { FranchisePhoto } from "@/components/franchise-photo";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type FranchiseFilter = "all" | "processed" | "pending" | "risk" | "error";
type FranchiseView = "grid" | "table";

export const Route = createFileRoute("/_authenticated/")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { month?: string } => {
    const month = search["month"];
    return typeof month === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? { month } : {};
  },
  head: () => ({
    meta: [
      { title: "Painel — SCL Audit" },
      {
        name: "description",
        content: "Visão consolidada do mês de referência por franquia.",
      },
      { property: "og:title", content: "Painel — SCL Audit" },
      {
        property: "og:description",
        content: "Visão consolidada do mês de referência por franquia.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Painel,
});

function Painel() {
  const dashboardFn = useServerFn(getDashboard);
  const navigate = useNavigate({ from: Route.fullPath });
  const search = Route.useSearch();
  const [initialMonth] = useState(currentMonth);
  const month = search.month ?? initialMonth;
  const [franchiseSearch, setFranchiseSearch] = useState("");
  const [franchiseFilter, setFranchiseFilter] = useState<FranchiseFilter>("all");
  const [franchiseView, setFranchiseView] = useState<FranchiseView>("grid");

  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["dashboard"], queryFn: () => dashboardFn() });
  const franchises = data?.franchises ?? [];

  const periodOf = useMemo(() => {
    const m = new Map<string, NonNullable<typeof data>["periods"][number]>();
    for (const p of data?.periods ?? []) if (p.reference_month.slice(0, 7) === month) m.set(p.franchise_id, p);
    return m;
  }, [data, month]);

  // Receita não realizada: cancelamentos sem visita por causas externas à franquia.
  const revenueFn = useServerFn(getUnrealizedRevenue);
  const revenue = useQuery({ queryKey: ["unrealized", 12], queryFn: () => revenueFn({ data: { months: 12 } }), staleTime: 5 * 60 * 1000 });
  const lossByFranchise = useMemo(() => {
    const external = new Set<string>(CATEGORIAS.filter((c) => c.foraDaFranquia).map((c) => c.key));
    const m = new Map<string, number>();
    for (const r of revenue.data?.rows ?? []) if (r.month === month && external.has(r.categoria)) m.set(r.franchise_id, (m.get(r.franchise_id) ?? 0) + r.estimado);
    return m;
  }, [revenue.data, month]);
  const lossText = (id: string) => (revenue.isError ? "—" : revenue.isLoading ? "…" : brl(lossByFranchise.get(id) ?? 0));

  const totals = useMemo(() => {
    let base = 0, pago = 0, open = 0, risk = 0, processed = 0, loss = 0;
    for (const p of periodOf.values()) {
      base += p.total_valor_base ?? 0; pago += p.total_valor_pago ?? 0; open += p.open_findings_count ?? 0; risk += p.value_at_risk ?? 0;
      if (p.status === "processed") processed++;
    }
    for (const v of lossByFranchise.values()) loss += v;
    return { base, pago, retido: base - pago, open, risk, processed, loss };
  }, [periodOf, lossByFranchise]);
  const pending = franchises.filter((f) => periodStatus(periodOf.get(f.id)).key !== "processed").length;
  const lossTotal = revenue.isError ? "—" : revenue.isLoading ? "…" : brl(totals.loss);

  const visibleFranchises = useMemo(() => {
    const query = franchiseSearch.trim().toLocaleLowerCase("pt-BR");
    return franchises.filter((franchise) => {
      const period = periodOf.get(franchise.id);
      const status = periodStatus(period).key;
      const matchesSearch = !query || franchise.display_name.toLocaleLowerCase("pt-BR").includes(query) || franchise.code.toLocaleLowerCase("pt-BR").includes(query);
      const matchesFilter = franchiseFilter === "all"
        || (franchiseFilter === "processed" && status === "processed")
        || (franchiseFilter === "pending" && status !== "processed" && status !== "error")
        || (franchiseFilter === "risk" && status === "processed" && (period?.value_at_risk ?? 0) > 0)
        || (franchiseFilter === "error" && status === "error");
      return matchesSearch && matchesFilter;
    });
  }, [franchises, periodOf, franchiseSearch, franchiseFilter]);

  const visibleTotals = useMemo(() => visibleFranchises.reduce((sum, franchise) => {
    const period = periodOf.get(franchise.id);
    sum.base += period?.total_valor_base ?? 0;
    sum.pago += period?.total_valor_pago ?? 0;
    sum.risk += period?.value_at_risk ?? 0;
    sum.loss += period?.workinfinity_file_id ? lossByFranchise.get(franchise.id) ?? 0 : 0;
    return sum;
  }, { base: 0, pago: 0, risk: 0, loss: 0 }), [visibleFranchises, periodOf, lossByFranchise]);
  const visibleLossText = revenue.isError ? "—" : revenue.isLoading ? "…" : brl(visibleTotals.loss);

  return (
    <div>
      <header className="mb-7 flex flex-wrap items-center justify-end gap-2">
        <MonthPicker value={month} onChange={(m) => navigate({ search: { month: m }, replace: true })} />
        <Button asChild className="bg-[#c4ef4f] text-[#13171a] hover:bg-[#b5df45] focus-visible:ring-[#c4ef4f]"><Link to="/importar" search={{ month }}><UploadCloud aria-hidden className="mr-2 h-4 w-4" />Importar mês</Link></Button>
      </header>

      {isError ? (
        <Notice tone="danger" title="Não foi possível carregar o painel." action={<Button size="sm" variant="outline" onClick={() => refetch()}>Tentar novamente</Button>}>Confira a conexão e tente de novo.</Notice>
      ) : isLoading ? (
        <div className="space-y-5"><Skeleton className="h-28" /><Skeleton className="h-72" /></div>
      ) : (
        <div className="space-y-5">
          {pending > 0 && (
            <Notice tone="warning" title={`${pending} de ${franchises.length} franquias ainda não foram auditadas.`}>
              A auditoria só roda quando as duas fontes estão importadas. Abra a franquia e envie o que falta.
            </Notice>
          )}
          <MetricStrip
            layout="inline"
            heading="Painel geral"
            items={[
              { label: "Valor com divergências", value: brl(totals.risk), hint: `${totals.open} achados abertos em ${totals.processed} franquia(s) processada(s)`, tone: "warning", lead: true },
              { label: "Valor base", value: brl(totals.base), hint: `${totals.processed} de ${franchises.length} franquias processadas`, tone: "success" },
              { label: "Retido", value: brl(totals.retido), hint: `${pct(totals.retido, totals.base)} do valor base`, tone: "orange" },
              { label: "Receita não realizada", value: lossTotal, hint: "Stockout, endereço, contratante", tone: "warning" },
            ]}
          />
          <section aria-label="Franquias" className="space-y-4 pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="relative block w-full sm:max-w-[360px] sm:flex-1">
                <Search aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input data-st="franchise-search" value={franchiseSearch} onChange={(event) => setFranchiseSearch(event.target.value)} placeholder="Buscar franquia" aria-label="Buscar franquia por nome ou código" className="h-12 rounded-full border-white/15 bg-card pl-11 text-sm placeholder:text-muted-foreground focus-visible:ring-brand" />
              </label>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <Select value={franchiseFilter} onValueChange={(value) => setFranchiseFilter(value as FranchiseFilter)}>
                  <SelectTrigger data-st="franchise-filter-trigger" aria-label="Filtrar franquias por situação" className="h-12 w-full rounded-full border-white/15 bg-card sm:w-48"><SelectValue placeholder="Filtrar situação" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as situações</SelectItem>
                    <SelectItem value="processed">Processadas</SelectItem>
                    <SelectItem value="pending">Pendentes</SelectItem>
                    <SelectItem value="risk">Com valor em risco</SelectItem>
                    <SelectItem value="error">Com erro</SelectItem>
                  </SelectContent>
                </Select>
                <div data-st="franchise-view-toggle" role="group" aria-label="Organizar franquias" className="flex h-12 items-center gap-1 rounded-full border border-white/15 bg-card p-1">
                  <Button type="button" size="sm" variant="ghost" aria-pressed={franchiseView === "grid"} onClick={() => setFranchiseView("grid")} className={`h-10 rounded-full px-3 ${franchiseView === "grid" ? "bg-[#00461e] text-white hover:bg-[#003a19]" : "text-muted-foreground hover:bg-white/10 hover:text-foreground"}`}><LayoutGrid aria-hidden="true" className="mr-1.5 h-3.5 w-3.5" />Grade</Button>
                  <Button type="button" size="sm" variant="ghost" aria-pressed={franchiseView === "table"} onClick={() => setFranchiseView("table")} className={`h-10 rounded-full px-3 ${franchiseView === "table" ? "bg-[#00461e] text-white hover:bg-[#003a19]" : "text-muted-foreground hover:bg-white/10 hover:text-foreground"}`}><List aria-hidden="true" className="mr-1.5 h-3.5 w-3.5" />Tabela</Button>
                </div>
              </div>
            </div>
            {visibleFranchises.length === 0 ? (
              <div className="px-5 py-12 text-center"><p className="font-medium">Nenhuma franquia encontrada</p><p className="mt-1 text-sm text-muted-foreground">Altere a busca ou o filtro para ver resultados.</p></div>
            ) : franchiseView === "grid" ? (
              <div data-st="franchise-grid" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {visibleFranchises.map((franchise) => {
                  const period = periodOf.get(franchise.id), status = periodStatus(period), hasTotals = period?.total_valor_base != null;
                  const baseAmount = period?.total_valor_base ?? 0;
                  const paidAmount = period?.total_valor_pago ?? 0;
                  const retainedAmount = period?.total_difference ?? baseAmount - paidAmount;
                  const paidShare = baseAmount > 0 ? Math.max(0, Math.min(100, 100 * paidAmount / baseAmount)) : 0;
                  const retainedShare = baseAmount > 0 ? Math.max(0, Math.min(100, 100 * retainedAmount / baseAmount)) : 0;
                  const sharesTotal = paidShare + retainedShare;
                  return (
                    <Link key={franchise.id} to="/franquia/$franchiseId/$month" params={{ franchiseId: franchise.id, month }} className="group flex h-full min-h-[330px] flex-col rounded-[22px] border border-white/15 bg-card p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <div className="flex items-center justify-between gap-4"><div className="flex min-w-0 items-center gap-4"><FranchisePhoto url={franchise.photo_url} name={franchise.display_name} size="h-14 w-14" /><p className="min-w-0 truncate font-display text-[15px] font-normal tracking-[-.025em] text-card-foreground">{franchise.display_name}</p></div><StatusPill tone={status.tone}>{status.label}</StatusPill></div>
                      {hasTotals ? (
                        <div className="mt-8">
                          <div className="flex items-end justify-between gap-3"><div><p className="text-[10px] uppercase tracking-[.12em] text-muted-foreground">Valor pago</p><p className="num mt-2 whitespace-nowrap text-[23px] font-bold leading-7 tracking-[-.03em] text-card-foreground">{brl(paidAmount)}</p></div><span className="mb-1 text-[10px] font-medium uppercase tracking-[.1em] text-muted-foreground">Pago no mês</span></div>
                          <div className="mt-5" role="img" aria-label={`Pago ${pct(paidAmount, baseAmount)} e retido ${pct(retainedAmount, baseAmount)} do valor base`}>
                            <div aria-hidden="true" className="flex h-2.5 gap-1 overflow-hidden rounded-full bg-muted/70">
                              {sharesTotal > 0 ? <><span className="min-w-0 rounded-full bg-success" style={{ flex: `${paidShare} 1 0%` }} /><span className="min-w-0 rounded-full bg-[var(--metric-orange)]" style={{ flex: `${retainedShare} 1 0%` }} /></> : <span className="w-full rounded-full bg-muted-foreground/30" />}
                            </div>
                            <div className="mt-2.5 flex items-center justify-between gap-3 text-[11px]"><span className="inline-flex items-center gap-2 text-muted-foreground"><i aria-hidden="true" className="h-2 w-2 rounded-full bg-success" />Pago <strong className="font-semibold text-card-foreground">{pct(paidAmount, baseAmount)}</strong></span><span className="inline-flex items-center gap-2 text-muted-foreground"><i aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--metric-orange)]" />Retido <strong className="font-semibold text-[var(--metric-orange)]">{pct(retainedAmount, baseAmount)}</strong></span></div>
                          </div>
                          <div className="mt-5 divide-y divide-white/10 border-t border-white/10">
                            <div className="flex items-center justify-between gap-3 py-3 text-sm"><span className="text-muted-foreground">Valor base</span><strong className="num whitespace-nowrap font-semibold text-card-foreground">{brl(baseAmount)}</strong></div>
                            <div className="flex items-center justify-between gap-3 py-3 text-sm"><span className="text-muted-foreground">Retido</span><strong className="num whitespace-nowrap font-semibold text-[var(--metric-orange)]">{brl(retainedAmount)}</strong></div>
                            <div className="flex items-center justify-between gap-3 py-3 text-sm"><span className="text-muted-foreground">Em risco <span className="text-xs">· {period?.status === "processed" ? period.open_findings_count ?? 0 : 0} achados</span></span><strong className={`num whitespace-nowrap font-semibold ${period?.status === "processed" && (period.value_at_risk ?? 0) > 0 ? "text-danger" : "text-card-foreground"}`}>{period?.status === "processed" ? brl(period.value_at_risk) : "—"}</strong></div>
                          </div>
                        </div>
                      ) : <p className="mt-5 border-t border-white/10 pt-4 text-xs leading-5 text-muted-foreground">{status.action}</p>}
                      {hasTotals && ((period?.total_validation_diff ?? 0) !== 0 || (period?.realigned_rows_count ?? 0) > 0) && <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-3 text-xs">{(period?.total_validation_diff ?? 0) !== 0 && <span className="text-warning">Divergência no consolidado</span>}{(period?.realigned_rows_count ?? 0) > 0 && <span className="text-muted-foreground">{period?.realigned_rows_count} linhas realinhadas</span>}</div>}
                      <span className="mt-auto flex items-center justify-between border-t border-white/10 pt-4 text-xs font-medium text-brand">Abrir auditoria <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span></span>
                    </Link>
                  );
                })}
              </div>
            ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/60 hover:bg-muted/60">
                    <TableHead className="px-5">Franquia</TableHead><TableHead>Situação</TableHead>
                    <TableHead className="text-right">Valor base</TableHead><TableHead className="text-right">Valor pago</TableHead>
                    <TableHead className="text-right">Retido</TableHead><TableHead className="text-right">Em risco</TableHead><TableHead className="px-5 text-right">Não realizada</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleFranchises.map((f) => {
                    const p = periodOf.get(f.id), st = periodStatus(p), hasTotals = p?.total_valor_base != null;
                    return (
                      <TableRow key={f.id}>
                        <TableCell className="px-5"><Link to="/franquia/$franchiseId/$month" params={{ franchiseId: f.id, month }} className="font-display text-[15px] tracking-[-.025em] underline-offset-4 hover:underline">{f.display_name}</Link></TableCell>
                        <TableCell><StatusPill tone={st.tone}>{st.label}</StatusPill></TableCell>
                        {hasTotals ? (
                          <>
                            <TableCell className="num whitespace-nowrap text-right">{brl(p?.total_valor_base)}</TableCell>
                            <TableCell className="num whitespace-nowrap text-right">{brl(p?.total_valor_pago)}</TableCell>
                            <TableCell className="text-right"><RetentionBar retido={p?.total_difference ?? 0} base={p?.total_valor_base ?? 0} /></TableCell>
                            <TableCell className={`num whitespace-nowrap text-right ${p?.status === "processed" && (p.value_at_risk ?? 0) > 0 ? "font-semibold text-danger" : ""}`}>{p?.status === "processed" ? brl(p.value_at_risk) : "—"}</TableCell>
                          </>
                        ) : (
                          <TableCell colSpan={4}><Link to="/franquia/$franchiseId/$month" params={{ franchiseId: f.id, month }} className="font-medium text-primary underline underline-offset-4">{st.action}</Link></TableCell>
                        )}
                        <TableCell className="num whitespace-nowrap px-5 text-right">{p?.workinfinity_file_id ? lossText(f.id) : "—"}</TableCell>
                      </TableRow>
                    );
                  })}
                  <TableRow className="bg-muted/40 font-semibold hover:bg-muted/40">
                    <TableCell className="px-5" colSpan={2}>Total das {visibleFranchises.length} franquias exibidas</TableCell>
                    <TableCell className="num whitespace-nowrap text-right">{brl(visibleTotals.base)}</TableCell>
                    <TableCell className="num whitespace-nowrap text-right">{brl(visibleTotals.pago)}</TableCell>
                    <TableCell className="text-right"><RetentionBar retido={visibleTotals.base - visibleTotals.pago} base={visibleTotals.base} /></TableCell>
                    <TableCell className="num whitespace-nowrap text-right text-danger">{brl(visibleTotals.risk)}</TableCell>
                    <TableCell className="num whitespace-nowrap px-5 text-right">{visibleLossText}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>)
            }
          </section>
        </div>
      )}
    </div>
  );
}
