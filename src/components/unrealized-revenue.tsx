import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getUnrealizedRevenue } from "@/lib/revenue.functions";
import { CATEGORIAS } from "@/lib/audit/revenue";
import { brl } from "@/lib/audit-format";

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];
const monthShort = (m: string) => `${m.slice(5)}/${m.slice(2, 4)}`;

export function UnrealizedRevenue({ months, only }: { months: number; only: string }) {
  const load = useServerFn(getUnrealizedRevenue);
  const query = useQuery({ queryKey: ["unrealized", months], queryFn: () => load({ data: { months } }) });
  const [selected, setSelected] = useState<Set<string>>(new Set(CATEGORIAS.filter((c) => c.foraDaFranquia).map((c) => c.key)));
  const [piso, setPiso] = useState(false);
  const data = query.data;

  const view = useMemo(() => {
    if (!data) return null;
    const franchises = data.franchises.filter((f) => only === "all" || f.id === only);
    const ids = new Set(franchises.map((f) => f.id));
    const rows = data.rows.filter((r) => ids.has(r.franchise_id) && selected.has(r.categoria));
    const val = (r: { estimado: number; piso: number }) => (piso ? r.piso : r.estimado);
    const cell = new Map<string, number>(), qty = new Map<string, number>(), monthTotal = new Map<string, number>(), franchiseTotal = new Map<string, number>(), cause = new Map<string, Map<string, number>>();
    for (const r of rows) {
      const v = val(r), k = `${r.franchise_id}|${r.month}`;
      cell.set(k, (cell.get(k) ?? 0) + v); qty.set(k, (qty.get(k) ?? 0) + r.n);
      monthTotal.set(r.month, (monthTotal.get(r.month) ?? 0) + v);
      franchiseTotal.set(r.franchise_id, (franchiseTotal.get(r.franchise_id) ?? 0) + v);
      const c = cause.get(r.month) ?? new Map<string, number>(); c.set(r.categoria, (c.get(r.categoria) ?? 0) + v); cause.set(r.month, c);
    }
    const total = [...monthTotal.values()].reduce((a, b) => a + b, 0);
    const withMonths = data.months.filter((m) => (monthTotal.get(m) ?? 0) > 0).length;
    const stockout = data.rows.filter((r) => ids.has(r.franchise_id) && r.categoria === "STOCKOUT").reduce((a, r) => a + val(r), 0);
    const semPreco = rows.reduce((a, r) => a + r.sem_preco, 0), ocorrencias = rows.reduce((a, r) => a + r.n, 0);
    const chart = data.months.map((m) => ({ mes: monthShort(m), ...Object.fromEntries(CATEGORIAS.filter((c) => selected.has(c.key)).map((c) => [c.label, Math.round((cause.get(m)?.get(c.key) ?? 0) * 100) / 100])) }));
    return { franchises, cell, qty, monthTotal, franchiseTotal, total, withMonths, stockout, semPreco, ocorrencias, chart, last: monthTotal.get(data.months[data.months.length - 1] as string) ?? 0 };
  }, [data, only, selected, piso]);

  if (query.isLoading) return <Skeleton className="h-72" />;
  if (query.isError || !data || !view) return <p className="text-sm text-destructive">Não foi possível carregar a receita não realizada. <button className="underline" onClick={() => query.refetch()}>Tentar novamente</button></p>;
  const toggle = (k: string) => setSelected((old) => { const n = new Set(old); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  return (
    <div className="space-y-6">
      <div className="rounded-md border p-4 text-sm">
        <p className="font-medium">Quanto deixamos de receber por causas que não dependem da franquia</p>
        <p className="text-muted-foreground">Conta os chamados cancelados <b>sem visita e sem técnico</b> que não entraram na apuração da Stone. O valor é o da tabela de preços (produto, serviço e raio da cidade). É receita potencial: nem toda OS seria concluída, e OS adicional no mesmo cliente e dia pagaria 40%.</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
          {CATEGORIAS.map((c) => (
            <label key={c.key} className="inline-flex cursor-pointer items-center gap-2"><input type="checkbox" checked={selected.has(c.key)} onChange={() => toggle(c.key)} />{c.label}</label>))}
          <label className="ml-auto inline-flex cursor-pointer items-center gap-2"><input type="checkbox" checked={piso} onChange={() => setPiso((v) => !v)} />Usar valor mínimo (raio R1)</label>
        </div>
      </div>
      {data.needsReimport && <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"><AlertTriangle className="mt-0.5 h-4 w-4" />Os motivos ainda não foram identificados: o CSV do Workinfinity foi importado antes desta função. Reimporte o CSV do mês para separar por motivo.</div>}
      {data.priceSource !== "tabela" && <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-100"><AlertTriangle className="mt-0.5 h-4 w-4" />{data.priceSource === "inferida" ? "A tabela de preços está vazia: usei os valores mais frequentes das apurações importadas. Para fixar, vá em Configurações > Tabela de preços > Recalcular pelo histórico." : "Sem tabela de preços nem apuração importada: não foi possível valorar as OS."}</div>}
      {view.semPreco > 0 && <p className="text-xs text-muted-foreground">{view.semPreco} de {view.ocorrencias} OS sem valor de referência na tabela de preços ficaram fora do total.</p>}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[["Total no período", brl(view.total)], ["Média mensal", brl(view.withMonths ? view.total / view.withMonths : 0)], ["Último mês", brl(view.last)], ["Só stockout no período", brl(view.stockout)]].map(([l, v]) => (
          <Card key={l}><CardContent className="space-y-1 p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="text-xl font-semibold tracking-tight">{v}</p></CardContent></Card>))}
      </div>

      <Card><CardHeader><CardTitle className="text-base">Por mês e por causa (todas as franquias)</CardTitle></CardHeader><CardContent>
        <div className="h-72 w-full"><ResponsiveContainer width="100%" height="100%">
          <BarChart data={view.chart}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="mes" fontSize={11} /><YAxis fontSize={11} width={60} />
            <Tooltip formatter={(v) => [brl(Number(v)), ""]} /><Legend />
            {CATEGORIAS.filter((c) => selected.has(c.key)).map((c, i) => <Bar key={c.key} dataKey={c.label} stackId="c" fill={COLORS[i % COLORS.length]} />)}
          </BarChart></ResponsiveContainer></div></CardContent></Card>

      <Card><CardHeader><CardTitle className="text-base">Quanto deixamos de receber, por franquia e mês</CardTitle></CardHeader><CardContent>
        <div className="overflow-auto rounded-md border"><Table>
          <TableHeader><TableRow><TableHead>Mês</TableHead>{view.franchises.map((f) => <TableHead key={f.id} className="whitespace-nowrap text-right">{f.display_name}</TableHead>)}<TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
          <TableBody>
            {data.months.map((m) => (
              <TableRow key={m}><TableCell className="whitespace-nowrap font-medium">{monthShort(m)}</TableCell>
                {view.franchises.map((f) => { const v = view.cell.get(`${f.id}|${m}`), n = view.qty.get(`${f.id}|${m}`); return <TableCell key={f.id} className="whitespace-nowrap text-right tabular-nums">{v == null ? "—" : <>{brl(v)} <span className="text-xs text-muted-foreground">({n})</span></>}</TableCell>; })}
                <TableCell className="whitespace-nowrap text-right font-medium tabular-nums">{view.monthTotal.has(m) ? brl(view.monthTotal.get(m)) : "—"}</TableCell></TableRow>))}
            <TableRow className="bg-muted/40 font-semibold"><TableCell>Total</TableCell>
              {view.franchises.map((f) => <TableCell key={f.id} className="whitespace-nowrap text-right tabular-nums">{brl(view.franchiseTotal.get(f.id) ?? 0)}</TableCell>)}
              <TableCell className="whitespace-nowrap text-right tabular-nums">{brl(view.total)}</TableCell></TableRow>
          </TableBody>
        </Table></div>
        <p className="mt-2 text-xs text-muted-foreground">Entre parênteses: quantidade de OS. “—” indica mês sem registro nessa categoria ou sem CSV do Workinfinity importado.</p>
      </CardContent></Card>
    </div>
  );
}
