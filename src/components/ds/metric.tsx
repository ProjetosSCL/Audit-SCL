import { cn } from "@/lib/utils";
import { AlertTriangle, CircleDollarSign, TrendingDown, Wallet, type LucideIcon } from "lucide-react";

export interface MetricItem { label: string; value: string; hint?: string; tone?: "danger" | "warning" | "success" | "orange"; lead?: boolean; icon?: LucideIcon }

const ICON_BY_LABEL: Record<string, LucideIcon> = {
  "Valor com divergências": AlertTriangle,
  "Valor base": Wallet,
  Retido: CircleDollarSign,
  "Receita não realizada": TrendingDown,
};

function valueTone(tone: MetricItem["tone"], lead = false) {
  return cn(tone === "danger" && (lead ? "text-brand" : "text-danger"), tone === "warning" && "text-warning", tone === "success" && "text-success", tone === "orange" && "text-[var(--metric-orange)]");
}

/** Indicadores do painel, em cartões ou na faixa horizontal do dashboard. */
export function MetricStrip({ items, className, heading, layout = "cards" }: { items: MetricItem[]; className?: string; heading?: string; layout?: "cards" | "inline" }) {
  const lead = items.some((i) => i.lead);
  if (layout === "inline") {
    return (
      <section aria-label={heading ?? "Indicadores"} className={cn("grid grid-cols-1 gap-x-7 gap-y-6 sm:grid-cols-2 xl:grid-cols-[minmax(280px,1.1fr)_repeat(4,minmax(0,1fr))] xl:items-center", className)}>
        {heading && <h1 className="max-w-[300px] font-display text-[36px] font-semibold leading-[1.04] tracking-[-.05em] text-foreground sm:text-[44px] xl:max-w-[300px]">{heading}</h1>}
        {items.map((m) => {
          const Icon = m.icon ?? ICON_BY_LABEL[m.label] ?? CircleDollarSign;
          return (
            <div key={m.label} className="flex min-w-0 items-center gap-3.5">
              <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-white/20 bg-card shadow-sm"><Icon className="h-[19px] w-[19px] text-foreground/70" /></span>
              <div className="min-w-0">
                <p className={cn("num whitespace-nowrap text-[21px] font-bold leading-7 tracking-[-.035em] sm:text-[22px]", valueTone(m.tone, m.lead))}>{m.value}</p>
                <p className="mt-0.5 text-[12px] font-semibold leading-4 text-foreground">{m.label}</p>
                {m.hint && <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{m.hint}</p>}
              </div>
            </div>
          );
        })}
      </section>
    );
  }
  return (
    <div className={cn("grid grid-cols-2 gap-3", lead ? "lg:grid-cols-[1.35fr_1fr_1fr_1fr]" : "lg:grid-cols-4", className)}>
      {items.map((m) => (
        <div key={m.label} data-st={m.lead ? "hero" : "card"} className={cn("relative overflow-hidden rounded-[20px] border border-white/10 bg-card px-5 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,.06)]", m.lead && "col-span-2 border-transparent lg:col-span-1")}>
          {m.lead && <span aria-hidden className="absolute -right-8 -top-9 h-28 w-28 rounded-full bg-brand/10 blur-2xl" />}
          <p className="relative text-[10px] font-semibold uppercase tracking-[.16em] text-muted-foreground">{m.label}</p>
          <p className={cn("num relative mt-1 whitespace-nowrap tracking-[-.04em]", m.lead ? "text-[25px] font-bold leading-9 sm:text-[28px]" : "text-xl font-semibold leading-8", valueTone(m.tone, m.lead))}>{m.value}</p>
          {m.hint && <p className="relative mt-1 text-xs leading-5 text-muted-foreground">{m.hint}</p>}
        </div>
      ))}
    </div>
  );
}
