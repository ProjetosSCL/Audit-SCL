import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { UploadCloud } from "lucide-react";
import { getDashboard } from "@/lib/dashboard.functions";
import { getUnrealizedRevenue } from "@/lib/revenue.functions";
import { CATEGORIAS } from "@/lib/audit/revenue";
import { brl, pct } from "@/lib/audit-format";
import { currentMonth, monthLabel } from "@/lib/months";
import { periodStatus } from "@/lib/period-status";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MetricStrip } from "@/components/ds/metric";
import { MonthPicker } from "@/components/ds/month-picker";
import { Notice } from "@/components/ds/notice";
import { PageHeader } from "@/components/ds/page-header";
import { RetentionBar } from "@/components/ds/retention-bar";
import { StatusPill } from "@/components/ds/status-pill";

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

  return (
    <div>
      <PageHeader
        title="Painel geral"
        description="Apuração da Stone contra o Workinfinity, por franquia."
        actions={
          <>
            <MonthPicker value={month} onChange={(m) => navigate({ search: { month: m }, replace: true })} />
            <Button asChild><Link to="/importar" search={{ month }}><UploadCloud aria-hidden className="mr-2 h-4 w-4" />Importar mês</Link></Button>
          </>
        }
      />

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
            items={[
              { label: "Valor em risco", value: brl(totals.risk), hint: `${totals.open} achados abertos em ${totals.processed} franquia(s) processada(s)`, tone: "danger", lead: true },
              { label: "Valor base", value: brl(totals.base), hint: `${totals.processed} de ${franchises.length} franquias processadas` },
              { label: "Retido pela Stone", value: brl(totals.retido), hint: `${pct(totals.retido, totals.base)} do valor base` },
              { label: "Receita não realizada", value: lossTotal, hint: "Stockout, endereço, contratante" },
            ]}
          />
          <section aria-labelledby="ledger-title" className="overflow-hidden rounded-lg border bg-card">
            <div className="flex items-baseline justify-between border-b px-5 py-3.5">
              <h2 id="ledger-title" className="text-[15px] font-semibold">Franquias</h2>
              <span className="text-[13px] text-muted-foreground">{monthLabel(month)}</span>
            </div>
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
                  {franchises.map((f) => {
                    const p = periodOf.get(f.id), st = periodStatus(p), hasTotals = p?.total_valor_base != null;
                    return (
                      <TableRow key={f.id}>
                        <TableCell className="px-5 font-semibold"><Link to="/franquia/$franchiseId/$month" params={{ franchiseId: f.id, month }} className="underline-offset-4 hover:underline">{f.display_name}</Link></TableCell>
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
                    <TableCell className="px-5" colSpan={2}>Total das {franchises.length} franquias</TableCell>
                    <TableCell className="num whitespace-nowrap text-right">{brl(totals.base)}</TableCell>
                    <TableCell className="num whitespace-nowrap text-right">{brl(totals.pago)}</TableCell>
                    <TableCell className="text-right"><RetentionBar retido={totals.retido} base={totals.base} /></TableCell>
                    <TableCell className="num whitespace-nowrap text-right text-danger">{brl(totals.risk)}</TableCell>
                    <TableCell className="num whitespace-nowrap px-5 text-right">{lossTotal}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
