import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { UnrealizedRevenue } from "@/components/unrealized-revenue";
import { getTrend } from "@/lib/trend.functions";
import { buildSeries, detectOutliers, lastMonthsList } from "@/lib/audit/trend";
import { brl } from "@/lib/audit-format";

export const Route = createFileRoute("/_authenticated/tendencia")({
  head: () => ({ meta: [{ title: "Tendência — SCL Audit" }, { name: "description", content: "Evolução mensal da retenção e do valor em risco por franquia." }] }),
  component: Tendencia,
});

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "#0ea5e9", "#a855f7", "#f97316"];
const monthShort = (m: string) => `${m.slice(5)}/${m.slice(2, 4)}`;
const comma = (n: number) => n.toFixed(1).replace(".", ",");

function Tendencia() {
  const load = useServerFn(getTrend);
  const [months, setMonths] = useState(6);
  const [only, setOnly] = useState("all");
  const query = useQuery({ queryKey: ["trend", months], queryFn: () => load({ data: { months } }) });
  const data = query.data;

  const view = useMemo(() => {
    if (!data) return null;
    const series = buildSeries(data.points);
    const franchises = data.franchises.filter((f) => series.has(f.id) && (only === "all" || only === f.id));
    const range = lastMonthsList(months);
    const pctRows = range.map((m) => ({ mes: monthShort(m), ...Object.fromEntries(franchises.map((f) => [f.display_name, series.get(f.id)?.find((r) => r.month === m)?.pctRetido ?? null])) }));
    const riskRows = range.map((m) => ({ mes: monthShort(m), ...Object.fromEntries(franchises.map((f) => [f.display_name, series.get(f.id)?.find((r) => r.month === m)?.value_at_risk ?? 0])) }));
    const outliers = franchises.flatMap((f) => detectOutliers(series.get(f.id) ?? []).map((o) => ({ ...o, name: f.display_name })));
    const withData = new Set(data.points.map((p) => p.month)).size;
    return { franchises, pctRows, riskRows, outliers, withData, range, series };
  }, [data, only, months]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-semibold">Tendência</h1><p className="text-sm text-muted-foreground">Evolução mensal da retenção e do valor em risco.</p></div>
        <div className="flex gap-2">
          <Select value={only} onValueChange={setOnly}><SelectTrigger className="w-[220px]"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Todas as franquias</SelectItem>{(data?.franchises ?? []).map((f) => <SelectItem key={f.id} value={f.id}>{f.display_name}</SelectItem>)}</SelectContent></Select>
          <Select value={String(months)} onValueChange={(v) => setMonths(Number(v))}><SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="6">6 meses</SelectItem><SelectItem value="12">12 meses</SelectItem></SelectContent></Select>
        </div>
      </div>

      <Tabs defaultValue="retencao">
        <TabsList><TabsTrigger value="retencao">Retenção e risco</TabsTrigger><TabsTrigger value="receita">Receita não realizada</TabsTrigger></TabsList>
        <TabsContent value="retencao" className="space-y-6">
      {query.isLoading && <Skeleton className="h-72" />}
      {query.isError && <p className="text-sm text-destructive">Não foi possível carregar a tendência. <button className="underline" onClick={() => query.refetch()}>Tentar novamente</button></p>}
      {view && view.withData === 0 && <section className="rounded-md border py-16 text-center text-sm text-muted-foreground">Nenhum mês processado ainda. Importe os arquivos de uma franquia para começar.</section>}
      {view && view.withData === 1 && <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100">Só há um mês processado. A comparação entre meses aparece a partir do segundo mês; a detecção de variações atípicas exige pelo menos 4 meses.</div>}

      {view && view.withData > 0 && (<>
        <Card><CardHeader><CardTitle className="text-base">% do valor base retido pela Stone</CardTitle></CardHeader><CardContent>
          <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%">
            <LineChart data={view.pctRows}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" fontSize={11} /><YAxis unit="%" fontSize={11} width={44} />
              <Tooltip formatter={(v) => [`${comma(Number(v))}%`, ""]} /><Legend />
              {view.franchises.map((f, i) => <Line key={f.id} dataKey={f.display_name} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot connectNulls type="monotone" />)}
            </LineChart></ResponsiveContainer></div></CardContent></Card>

        <Card><CardHeader><CardTitle className="text-base">Valor em risco (achados pendentes e a contestar)</CardTitle></CardHeader><CardContent>
          <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={view.riskRows}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" fontSize={11} /><YAxis fontSize={11} width={60} tickFormatter={(v) => String(Math.round(Number(v)))} />
              <Tooltip formatter={(v) => [brl(Number(v)), ""]} /><Legend />
              {view.franchises.map((f, i) => <Bar key={f.id} dataKey={f.display_name} stackId="r" fill={COLORS[i % COLORS.length]} />)}
            </BarChart></ResponsiveContainer></div></CardContent></Card>

        <Card><CardHeader><CardTitle className="text-base">Variações atípicas</CardTitle></CardHeader><CardContent>
          {view.outliers.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma variação atípica. A análise compara cada mês com a média dos meses anteriores da mesma franquia e exige pelo menos 3 meses de histórico.</p> : (
            <div className="overflow-auto rounded-md border"><Table>
              <TableHeader><TableRow><TableHead>Franquia</TableHead><TableHead>Mês</TableHead><TableHead>Indicador</TableHead><TableHead className="text-right">Valor</TableHead><TableHead className="text-right">Média anterior</TableHead><TableHead>Sentido</TableHead></TableRow></TableHeader>
              <TableBody>{view.outliers.map((o, i) => (
                <TableRow key={i}><TableCell>{o.name}</TableCell><TableCell>{monthShort(o.month)}</TableCell><TableCell>{o.metric === "pct_retido" ? "% retido" : "Valor em risco"}</TableCell>
                  <TableCell className="text-right tabular-nums">{o.metric === "pct_retido" ? `${comma(o.value)}%` : brl(o.value)}</TableCell>
                  <TableCell className="text-right tabular-nums">{o.metric === "pct_retido" ? `${comma(o.mean)}%` : brl(o.mean)}</TableCell>
                  <TableCell><span className="inline-flex items-center gap-1 text-xs"><AlertTriangle className="h-3 w-3" />{o.direction === "up" ? "acima do normal" : "abaixo do normal"}</span></TableCell></TableRow>))}</TableBody>
            </Table></div>)}
        </CardContent></Card>

        <Card><CardHeader><CardTitle className="text-base">% retido por franquia e mês</CardTitle></CardHeader><CardContent>
          <div className="overflow-auto rounded-md border"><Table>
            <TableHeader><TableRow><TableHead>Franquia</TableHead>{view.range.map((m) => <TableHead key={m} className="text-right">{monthShort(m)}</TableHead>)}</TableRow></TableHeader>
            <TableBody>{view.franchises.map((f) => (
              <TableRow key={f.id}><TableCell className="whitespace-nowrap">{f.display_name}</TableCell>
                {view.range.map((m) => { const r = view.series.get(f.id)?.find((x) => x.month === m); return <TableCell key={m} className="text-right tabular-nums">{r ? `${comma(r.pctRetido)}%` : "—"}</TableCell>; })}</TableRow>))}</TableBody>
          </Table></div></CardContent></Card>
      </>)}
        </TabsContent>
        <TabsContent value="receita"><UnrealizedRevenue months={months} only={only} /></TabsContent>
      </Tabs>
    </div>
  );
}
