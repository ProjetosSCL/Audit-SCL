import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, RefreshCw, UploadCloud } from "lucide-react";
import { getDashboard } from "@/lib/dashboard.functions";
import { getUnrealizedRevenue } from "@/lib/revenue.functions";
import { CATEGORIAS } from "@/lib/audit/revenue";
import { brl, pct } from "@/lib/audit-format";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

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

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function lastMonths(count: number): string[] {
  const months: string[] = [];
  const now = new Date();
  for (let i = 0; i < count; i += 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return months;
}

function formatMonthLabel(month: string): string {
  const parts = month.split("-");
  const year = Number(parts[0]);
  const m = Number(parts[1]);
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, m - 1, 1));
}

function Painel() {
  const dashboardFn = useServerFn(getDashboard);
  const navigate = useNavigate({ from: Route.fullPath });
  const search = Route.useSearch();
  const [initialMonth] = useState(currentMonth);
  const month = search.month ?? initialMonth;
  const months = useMemo(() => lastMonths(12), []);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => dashboardFn(),
  });

  const franchises = data?.franchises ?? [];

  // Períodos do mês selecionado, por franquia.
  const periodOf = useMemo(() => {
    const m = new Map<string, NonNullable<typeof data>["periods"][number]>();
    for (const p of data?.periods ?? []) if (p.reference_month.slice(0, 7) === month) m.set(p.franchise_id, p);
    return m;
  }, [data, month]);

  // Receita não realizada (cancelamentos sem visita por causas externas à franquia).
  const revenueFn = useServerFn(getUnrealizedRevenue);
  const revenue = useQuery({ queryKey: ["unrealized", 12], queryFn: () => revenueFn({ data: { months: 12 } }), staleTime: 5 * 60 * 1000 });
  const lossByFranchise = useMemo(() => {
    const external = new Set<string>(CATEGORIAS.filter((c) => c.foraDaFranquia).map((c) => c.key));
    const m = new Map<string, number>();
    for (const r of revenue.data?.rows ?? []) if (r.month === month && external.has(r.categoria)) m.set(r.franchise_id, (m.get(r.franchise_id) ?? 0) + r.estimado);
    return m;
  }, [revenue.data, month]);
  const lossOf = (id: string) => (revenue.isError ? "—" : revenue.isLoading ? "…" : brl(lossByFranchise.get(id) ?? 0));

  const totals = useMemo(() => {
    let base = 0, pago = 0, open = 0, risk = 0, processed = 0, loss = 0;
    for (const p of periodOf.values()) {
      base += p.total_valor_base ?? 0; pago += p.total_valor_pago ?? 0; open += p.open_findings_count ?? 0; risk += p.value_at_risk ?? 0;
      if (p.status === "processed") processed++;
    }
    for (const v of lossByFranchise.values()) loss += v;
    return { base, pago, retido: base - pago, open, risk, processed, loss };
  }, [periodOf, lossByFranchise]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-end gap-6">
          <h1 className="text-2xl font-semibold">Painel geral</h1>
          <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Mês de referência</p>
          <Select value={month} onValueChange={(value) => navigate({ search: { month: value }, replace: true })}>
            <SelectTrigger className="w-52" aria-label="Mês de referência">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {months.map((m) => (
                <SelectItem key={m} value={m}>
                  {formatMonthLabel(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          </div>
        </div>
        <Button asChild>
          <Link to="/importar" search={{ month }}>
            <UploadCloud className="mr-2 h-4 w-4" />
            Importar mês
          </Link>
        </Button>
      </div>

      {isError ? (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Erro ao carregar o painel</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-4">
            <span>{error instanceof Error ? error.message : "Tente novamente."}</span>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Tentar novamente
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="space-y-3 pt-6">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-1/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between border-b pb-3">
            <h2 className="text-sm font-medium">Franquias</h2>
            <span className="text-xs text-muted-foreground">{franchises.length} franquias · {formatMonthLabel(month)}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Valor base (8 franquias)", brl(totals.base), `${totals.processed} de ${franchises.length} processadas`],
              ["Valor pago", brl(totals.pago), `Retido: ${brl(totals.retido)} (${pct(totals.retido, totals.base)})`],
              ["Valor em risco", brl(totals.risk), `${totals.open} achados abertos`],
              ["Receita não realizada", revenue.isError ? "—" : revenue.isLoading ? "…" : brl(totals.loss), "Stockout, endereço e contratante"],
            ].map(([label, value, hint]) => (
              <Card key={label}>
                <CardContent className="space-y-1 p-4">
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-xl font-semibold tracking-tight tabular-nums">{value}</p>
                  <p className="text-xs text-muted-foreground">{hint}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {franchises.map((franchise) => {
              const p = periodOf.get(franchise.id);
              const st = !p ? { label: "Sem dados", cls: "" }
                : p.status === "processed" ? { label: "Processado", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" }
                : p.status === "error" ? { label: "Erro no processamento", cls: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200" }
                : p.stone_file_id && p.workinfinity_file_id ? { label: "Pronto para processar", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200" }
                : p.workinfinity_file_id ? { label: "Falta a apuração da Stone", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200" }
                : p.stone_file_id ? { label: "Falta o Workinfinity", cls: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200" }
                : { label: "Sem dados", cls: "" };
              const hasTotals = p?.total_valor_base != null;
              const row = (label: string, value: string) => (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{label}</span>
                  <span>{value}</span>
                </div>
              );
              return (
                <Link
                  key={franchise.id}
                  to="/franquia/$franchiseId/$month"
                  params={{ franchiseId: franchise.id, month }}
                  className="block rounded-lg outline-none focus-visible:ring-2"
                >
                  <Card className="h-full transition-colors hover:bg-accent/40">
                    <CardHeader>
                      <CardTitle className="text-base">{franchise.display_name}</CardTitle>
                      <div>
                        <Badge variant="secondary" className={`whitespace-nowrap ${st.cls}`}>{st.label}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-1 text-sm tabular-nums">
                      {row("Valor base", hasTotals ? brl(p?.total_valor_base) : "—")}
                      {row("Valor pago", hasTotals ? brl(p?.total_valor_pago) : "—")}
                      {row("Diferença", hasTotals ? `${brl(p?.total_difference)} (${pct(p?.total_difference ?? 0, p?.total_valor_base ?? 0)})` : "—")}
                      {row("Achados abertos", p?.status === "processed" ? String(p.open_findings_count) : "—")}
                      {row("Valor em risco", p?.status === "processed" ? brl(p.value_at_risk) : "—")}
                      {row("Receita não realizada", p?.workinfinity_file_id ? lossOf(franchise.id) : "—")}
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
