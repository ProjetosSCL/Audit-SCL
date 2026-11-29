import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCircle2, Circle, FileSpreadsheet, LoaderCircle, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ingestMonthFiles } from "@/lib/import.functions";

type Props = { franchiseId: string; month: string; hasStone: boolean; hasWorkinfinity: boolean };

/** Envio de arquivos direto na franquia: a franquia já é conhecida, então não há associação de nome. */
export function FranchiseUpload({ franchiseId, month, hasStone, hasWorkinfinity }: Props) {
  const qc = useQueryClient();
  const ingest = useServerFn(ingestMonthFiles);
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<{ original_filename: string; message: string }[]>([]);

  function add(incoming: File[]) {
    const ok = incoming.filter((f) => /\.(csv|xlsx)$/i.test(f.name));
    if (ok.length !== incoming.length) toast.error("Envie apenas arquivos CSV ou XLSX.");
    setFiles((old) => [...old, ...ok.filter((f) => !old.some((o) => o.name === f.name && o.size === f.size))]);
  }

  async function submit() {
    setBusy(true); setErrors([]);
    const sent: File[] = [];
    try {
      for (const file of files) {
        const payload = new FormData();
        payload.append("reference_month", `${month}-01`);
        payload.append("franchise_id", franchiseId);
        payload.append("files", file);
        try {
          const res = await ingest({ data: payload });
          if (res.errors.length) setErrors((old) => [...old, ...res.errors]); else sent.push(file);
        } catch {
          setErrors((old) => [...old, { original_filename: file.name, message: "Não foi possível importar. Tente novamente." }]);
        }
      }
      setFiles((old) => old.filter((f) => !sent.includes(f)));
      if (sent.length) toast.success(`${sent.length} arquivo(s) importado(s).`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["franchise-audit", franchiseId, month] }),
        qc.invalidateQueries({ queryKey: ["dashboard"] }),
        qc.invalidateQueries({ queryKey: ["imports"] }),
      ]);
    } finally { setBusy(false); }
  }

  const Status = ({ ok, label }: { ok: boolean; label: string }) => (
    <span className={`inline-flex items-center gap-1.5 text-sm ${ok ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>
      {ok ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}{label}: {ok ? "importado" : "pendente"}
    </span>
  );

  return (
    <section className="space-y-4 rounded-md border p-5">
      <div>
        <h2 className="font-semibold">Arquivos desta franquia</h2>
        <p className="text-sm text-muted-foreground">Envie a apuração da Stone (XLSX) desta franquia. Se precisar, envie também um CSV do Workinfinity só dela. A auditoria roda sozinha quando as duas fontes estiverem importadas.</p>
      </div>
      <div className="flex flex-wrap gap-x-6 gap-y-1"><Status ok={hasWorkinfinity} label="Workinfinity (CSV)" /><Status ok={hasStone} label="Apuração da Stone (XLSX)" /></div>
      <div
        className={`flex min-h-32 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-5 ${dragging ? "border-primary bg-accent" : "border-border"}`}
        onDragOver={(e) => { e.preventDefault(); if (!busy) setDragging(true); }} onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); if (!busy) add(Array.from(e.dataTransfer.files)); }}>
        <UploadCloud className="h-7 w-7 text-muted-foreground" />
        <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}><FileSpreadsheet className="mr-2 h-4 w-4" />Selecionar arquivos</Button>
        <input ref={input} aria-label="Arquivos CSV e XLSX da franquia" type="file" multiple accept=".csv,.xlsx" className="sr-only" disabled={busy}
          onChange={(e) => { add(Array.from(e.target.files ?? [])); e.target.value = ""; }} />
      </div>
      {files.length > 0 && (
        <ul className="divide-y">{files.map((f, i) => (
          <li key={`${f.name}-${i}`} className="flex items-center gap-3 py-2">
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 break-all text-sm">{f.name}</span>
            <span className="text-xs text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</span>
            <Button aria-label={`Remover ${f.name}`} variant="ghost" size="icon" disabled={busy} onClick={() => setFiles((old) => old.filter((_, n) => n !== i))}><X className="h-4 w-4" /></Button>
          </li>))}</ul>)}
      {errors.map((e, i) => (
        <div key={i} role="alert" className="rounded-md border border-destructive/40 p-3 text-sm text-destructive"><span className="font-medium break-all">{e.original_filename}</span><p>{e.message}</p></div>))}
      <div className="flex justify-end">
        <Button disabled={!files.length || busy} onClick={submit}>{busy ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <UploadCloud className="mr-2 h-4 w-4" />}{busy ? "Importando…" : "Importar arquivos"}</Button>
      </div>
    </section>
  );
}
