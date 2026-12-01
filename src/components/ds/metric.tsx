import { cn } from "@/lib/utils";

export interface MetricItem { label: string; value: string; hint?: string; tone?: "danger"; lead?: boolean }

/** Faixa de indicadores: uma superfície só, divisórias de 1px, números alinhados por dígito e sem quebra de linha. */
export function MetricStrip({ items, className }: { items: MetricItem[]; className?: string }) {
  const lead = items.some((i) => i.lead);
  return (
    <div className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border", lead ? "lg:grid-cols-[1.35fr_1fr_1fr_1fr]" : "lg:grid-cols-4", className)}>
      {items.map((m) => (
        <div key={m.label} className={cn("bg-card px-5 py-4", m.lead && "col-span-2 lg:col-span-1")}>
          <p className="text-[13px] text-muted-foreground">{m.label}</p>
          <p className={cn("num mt-0.5 whitespace-nowrap font-semibold tracking-tight", m.lead ? "text-[28px] leading-9" : "text-xl leading-8", m.tone === "danger" && "text-danger")}>{m.value}</p>
          {m.hint && <p className="mt-0.5 text-xs text-muted-foreground">{m.hint}</p>}
        </div>
      ))}
    </div>
  );
}
