import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Building2, MapPin, Phone, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { getFranchiseProfile, getFranchiseProfiles, updateFranchiseProfile } from "@/lib/franchise-profile.functions";
import type { FranchiseProfile } from "@/lib/franchise-profile";

function Photo({ url, name }: { url: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  if (!url || failed) return <div aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-muted text-lg font-semibold text-muted-foreground">{name.split(" - ").pop()?.slice(0, 2)}</div>;
  return <img src={url} alt={`Foto de ${name}`} referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-16 w-16 shrink-0 rounded-full object-cover" />;
}

/** Resumo do perfil na tela de detalhe da franquia. */
export function FranchiseProfileCard({ franchiseId }: { franchiseId: string }) {
  const load = useServerFn(getFranchiseProfile);
  const q = useQuery({ queryKey: ["franchise-profile", franchiseId], queryFn: () => load({ data: { franchise_id: franchiseId } }) });
  if (q.isLoading) return <Skeleton className="h-24" />;
  const p = q.data?.franchise;
  if (q.isError || !p) return null; // perfil é complementar: não bloqueia a auditoria
  const empty = !p.cnpj && !p.responsible_leader && !p.phone && !p.address;
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-md border p-4">
      <Photo url={p.photo_url} name={p.display_name} />
      {empty ? <p className="text-sm text-muted-foreground">Perfil sem dados. Preencha em Configurações &gt; Franquias.</p> : (
        <dl className="grid flex-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {p.responsible_leader && <div className="flex items-center gap-2"><UserRound className="h-4 w-4 text-muted-foreground" /><dt className="sr-only">Responsável</dt><dd>{p.responsible_leader}</dd></div>}
          {p.phone && <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" /><dt className="sr-only">Telefone</dt><dd>{p.phone}</dd></div>}
          {p.cnpj && <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-muted-foreground" /><dt className="sr-only">CNPJ</dt><dd className="tabular-nums">{p.cnpj}</dd></div>}
          {p.address && <div className="flex items-start gap-2 sm:col-span-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /><dt className="sr-only">Endereço</dt><dd>{p.address}</dd></div>}
        </dl>
      )}
      {p.notes && <p className="w-full border-t pt-2 text-xs text-muted-foreground">{p.notes}</p>}
    </section>
  );
}

function ProfileForm({ p, onSaved }: { p: FranchiseProfile; onSaved: () => void }) {
  const save = useServerFn(updateFranchiseProfile);
  const [f, setF] = useState({ responsible_leader: p.responsible_leader ?? "", phone: p.phone ?? "", cnpj: p.cnpj ?? "", photo_url: p.photo_url ?? "", address: p.address ?? "", notes: p.notes ?? "" });
  const m = useMutation({
    mutationFn: () => save({ data: { franchise_id: p.id, ...f } }),
    onSuccess: () => { toast.success(`Perfil de ${p.display_name} salvo.`); onSaved(); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar."),
  });
  const field = (key: keyof typeof f, label: string, props: { placeholder?: string } = {}) => (
    <div className="space-y-1.5"><Label htmlFor={`${p.id}-${key}`}>{label}</Label>
      <Input id={`${p.id}-${key}`} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} {...props} /></div>
  );
  return (
    <Card>
      <CardHeader className="flex flex-row items-center gap-3 space-y-0"><Photo url={f.photo_url || null} name={p.display_name} /><CardTitle className="text-base">{p.display_name}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          {field("responsible_leader", "Responsável")}{field("phone", "Telefone", { placeholder: "84 9XXXX-XXXX" })}
          {field("cnpj", "CNPJ", { placeholder: "00.000.000/0000-00" })}{field("photo_url", "Foto (link https)")}
        </div>
        <div className="space-y-1.5"><Label htmlFor={`${p.id}-address`}>Endereço</Label><Textarea id={`${p.id}-address`} rows={2} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></div>
        <div className="space-y-1.5"><Label htmlFor={`${p.id}-notes`}>Observações</Label><Textarea id={`${p.id}-notes`} rows={2} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
        <div className="flex justify-end"><Button disabled={m.isPending} onClick={() => m.mutate()}>{m.isPending ? "Salvando…" : "Salvar"}</Button></div>
      </CardContent>
    </Card>
  );
}

/** Aba Franquias das Configurações: edição do perfil das 8 franquias. */
export function FranchiseProfilesEditor() {
  const qc = useQueryClient();
  const load = useServerFn(getFranchiseProfiles);
  const q = useQuery({ queryKey: ["franchise-profiles"], queryFn: () => load() });
  if (q.isLoading) return <Skeleton className="h-64" />;
  if (q.isError || !q.data) return <p className="text-sm text-destructive">{q.error instanceof Error ? q.error.message : "Não foi possível carregar."} <button className="underline" onClick={() => q.refetch()}>Tentar novamente</button></p>;
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Dados de contato e identificação, visíveis só para os sócios logados. O CNPJ é validado e padronizado ao salvar.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {q.data.franchises.map((p) => <ProfileForm key={`${p.id}-${JSON.stringify(p)}`} p={p} onSaved={() => { qc.invalidateQueries({ queryKey: ["franchise-profiles"] }); qc.invalidateQueries({ queryKey: ["franchise-profile", p.id] }); }} />)}
      </div>
    </div>
  );
}
