import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FranchiseProfilesEditor } from "@/components/franchise-profile";
import { addAlias, deleteAlias, deletePriceEntry, getConfig, inferPriceTableFn, savePriceEntry, setRuleEnabled } from "@/lib/config.functions";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações — SCL Audit" }, { name: "description", content: "Equivalência de nomes, tabela de preços e regras de auditoria." }] }),
  component: Configuracoes,
});

const errMsg = (e: unknown) => (e instanceof Error ? e.message : "Não foi possível concluir a ação.");

function Configuracoes() {
  const qc = useQueryClient();
  const load = useServerFn(getConfig);
  const add = useServerFn(addAlias), delAlias = useServerFn(deleteAlias), toggle = useServerFn(setRuleEnabled);
  const savePrice = useServerFn(savePriceEntry), delPrice = useServerFn(deletePriceEntry), infer = useServerFn(inferPriceTableFn);
  const query = useQuery({ queryKey: ["config"], queryFn: () => load() });
  const [raw, setRaw] = useState("");
  const [franchise, setFranchise] = useState("");
  const [np, setNp] = useState({ produto: "", grupo_servico: "", raio: "", valor: "" });
  const done = () => qc.invalidateQueries({ queryKey: ["config"] });
  const onError = (e: unknown) => toast.error(errMsg(e));

  const addAliasM = useMutation({ mutationFn: (v: { franchise_id: string; raw_name: string }) => add({ data: v }), onSuccess: () => { toast.success("Equivalência salva."); setRaw(""); done(); }, onError });
  const delAliasM = useMutation({ mutationFn: (id: string) => delAlias({ data: { id } }), onSuccess: done, onError });
  const toggleM = useMutation({ mutationFn: (v: { id: number; is_enabled: boolean }) => toggle({ data: v }), onSuccess: () => { toast.success("Regra atualizada. Vale no próximo processamento: use “Reprocessar” na franquia."); done(); }, onError });
  const savePriceM = useMutation({ mutationFn: (v: { produto: string; grupo_servico: string; raio: string; expected_valor_base: number }) => savePrice({ data: v }), onSuccess: () => { toast.success("Preço salvo."); done(); }, onError });
  const delPriceM = useMutation({ mutationFn: (id: string) => delPrice({ data: { id } }), onSuccess: done, onError });
  const inferM = useMutation({ mutationFn: () => infer(), onSuccess: (r) => { toast.success(`Tabela recalculada: ${r.upserted} atualizada(s), ${r.skipped_manual} manual(is) preservada(s).`); done(); }, onError });

  const data = query.data;
  const nameOf = new Map((data?.franchises ?? []).map((f) => [f.id, f.display_name]));

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-semibold">Configurações</h1>
        <p className="text-sm text-muted-foreground">Ajuste o motor de auditoria sem mexer no código.</p>
      </div>
      {query.isLoading && <Skeleton className="h-64" />}
      {query.isError && <p className="text-sm text-destructive">Não foi possível carregar as configurações. <button className="underline" onClick={() => query.refetch()}>Tentar novamente</button></p>}
      {data && (
        <Tabs defaultValue="franquias">
          <TabsList><TabsTrigger value="franquias">Franquias</TabsTrigger><TabsTrigger value="regras">Regras</TabsTrigger><TabsTrigger value="precos">Tabela de preços</TabsTrigger><TabsTrigger value="nomes">Equivalência de nomes</TabsTrigger></TabsList>

          <TabsContent value="franquias"><FranchiseProfilesEditor /></TabsContent>

          <TabsContent value="regras">
            <Card><CardHeader><CardTitle className="text-base">Regras de auditoria</CardTitle></CardHeader><CardContent className="divide-y">
              {data.rules.map((r) => (
                <div key={r.id} className="flex items-start justify-between gap-4 py-3">
                  <div><p className="text-sm font-medium">{r.id}. {r.name}</p>{r.description && <p className="text-xs text-muted-foreground">{r.description}</p>}</div>
                  <Switch checked={r.is_enabled} disabled={toggleM.isPending} onCheckedChange={(v) => toggleM.mutate({ id: r.id, is_enabled: v })} aria-label={`Ligar ou desligar ${r.name}`} />
                </div>))}
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="precos" className="space-y-4">
            <Card><CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle className="text-base">Valor base esperado por produto, serviço e raio</CardTitle>
              <Button size="sm" variant="outline" disabled={inferM.isPending} onClick={() => inferM.mutate()}><RefreshCw className={`mr-2 h-4 w-4 ${inferM.isPending ? "animate-spin" : ""}`} />Recalcular pelo histórico</Button>
            </CardHeader><CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground">Valores “inferidos” são a moda do histórico importado (mínimo de 3 OS). Ao editar um valor ele vira “manual” e não é mais sobrescrito pelo recálculo.</p>
              {data.prices.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nenhum preço cadastrado. Importe um mês e clique em “Recalcular pelo histórico”, ou adicione manualmente abaixo.</p> : (
                <div className="max-h-[420px] overflow-auto rounded-md border"><Table>
                  <TableHeader className="sticky top-0 bg-muted/90"><TableRow><TableHead>Produto</TableHead><TableHead>Serviço</TableHead><TableHead>Raio</TableHead><TableHead className="w-[150px]">Valor base</TableHead><TableHead>Origem</TableHead><TableHead className="w-12" /></TableRow></TableHeader>
                  <TableBody>{data.prices.map((p) => (
                    <TableRow key={p.id}><TableCell>{p.produto}</TableCell><TableCell>{p.grupo_servico}</TableCell><TableCell>{p.raio}</TableCell>
                      <TableCell><Input className="h-8 w-[120px]" type="number" step="0.01" min="0" defaultValue={p.expected_valor_base}
                        onBlur={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v !== p.expected_valor_base) savePriceM.mutate({ produto: p.produto, grupo_servico: p.grupo_servico, raio: p.raio, expected_valor_base: v }); }} /></TableCell>
                      <TableCell className="text-xs text-muted-foreground">{p.is_manual_override ? "manual" : "inferido"}</TableCell>
                      <TableCell><Button size="icon" variant="ghost" aria-label="Remover" onClick={() => { if (window.confirm("Remover este preço?")) delPriceM.mutate(p.id); }}><Trash2 className="h-4 w-4" /></Button></TableCell></TableRow>))}</TableBody>
                </Table></div>)}
              <div className="grid gap-2 sm:grid-cols-5">
                <Input placeholder="Produto (STONE)" value={np.produto} onChange={(e) => setNp({ ...np, produto: e.target.value })} />
                <Input placeholder="Serviço (INSTALAÇÃO)" value={np.grupo_servico} onChange={(e) => setNp({ ...np, grupo_servico: e.target.value })} />
                <Input placeholder="Raio (R1)" value={np.raio} onChange={(e) => setNp({ ...np, raio: e.target.value })} />
                <Input placeholder="Valor" type="number" step="0.01" min="0" value={np.valor} onChange={(e) => setNp({ ...np, valor: e.target.value })} />
                <Button disabled={savePriceM.isPending || !np.produto || !np.grupo_servico || !np.raio || np.valor === ""}
                  onClick={() => savePriceM.mutate({ produto: np.produto.trim(), grupo_servico: np.grupo_servico.trim(), raio: np.raio.trim().toUpperCase(), expected_valor_base: Number(np.valor) }, { onSuccess: () => setNp({ produto: "", grupo_servico: "", raio: "", valor: "" }) })}>Adicionar</Button>
              </div>
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="nomes">
            <Card><CardHeader><CardTitle className="text-base">Nomes dos arquivos → franquia</CardTitle></CardHeader><CardContent className="space-y-4">
              <p className="text-xs text-muted-foreground">O nome do campo Prestador (Workinfinity) ou Franquia (Stone) é associado à franquia na importação. Maiúsculas e espaços duplos são ignorados.</p>
              <div className="max-h-[360px] overflow-auto rounded-md border"><Table>
                <TableHeader className="sticky top-0 bg-muted/90"><TableRow><TableHead>Nome no arquivo</TableHead><TableHead>Franquia</TableHead><TableHead className="w-12" /></TableRow></TableHeader>
                <TableBody>{data.aliases.length === 0 && <TableRow><TableCell colSpan={3} className="py-6 text-center text-sm text-muted-foreground">Nenhuma equivalência ainda. Elas são criadas na primeira importação de cada franquia.</TableCell></TableRow>}
                  {data.aliases.map((a) => (
                    <TableRow key={a.id}><TableCell className="font-mono text-xs">{a.raw_name}</TableCell><TableCell>{nameOf.get(a.franchise_id) ?? "—"}</TableCell>
                      <TableCell><Button size="icon" variant="ghost" aria-label="Remover" onClick={() => { if (window.confirm("Remover esta equivalência? Novas importações com esse nome pedirão associação manual.")) delAliasM.mutate(a.id); }}><Trash2 className="h-4 w-4" /></Button></TableCell></TableRow>))}</TableBody>
              </Table></div>
              <div className="grid gap-2 sm:grid-cols-[1fr_240px_auto]">
                <Input placeholder="Nome como aparece no arquivo (ex.: PB - PATOS FRANQUIA)" value={raw} onChange={(e) => setRaw(e.target.value)} />
                <Select value={franchise} onValueChange={setFranchise}><SelectTrigger><SelectValue placeholder="Franquia" /></SelectTrigger>
                  <SelectContent>{data.franchises.filter((f) => f.is_active).map((f) => <SelectItem key={f.id} value={f.id}>{f.display_name}</SelectItem>)}</SelectContent></Select>
                <Button disabled={addAliasM.isPending || raw.trim().length < 2 || !franchise} onClick={() => addAliasM.mutate({ franchise_id: franchise, raw_name: raw })}>Adicionar</Button>
              </div>
            </CardContent></Card>
          </TabsContent>
        </Tabs>
      )}
      <p className="text-xs text-muted-foreground">Os preços são usados pelas regras “tabela de preços” e “anomalias de valores”.</p>
    </div>
  );
}
