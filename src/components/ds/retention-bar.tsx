import { pct } from "@/lib/audit-format";
import { cn } from "@/lib/utils";

/** Barra de retenção: a parte vermelha é a fração do valor base que a Stone reteve. */
export function RetentionBar({ retido, base, compact = false }: { retido: number; base: number; compact?: boolean }) {
  const share = base > 0 ? Math.min(100, Math.max(0, (100 * retido) / base)) : 0;
  return (
    <span className="inline-flex items-center justify-end gap-2.5" role="img" aria-label={`Retido: ${pct(retido, base)} do valor base`}>
      <span aria-hidden className={cn("flex h-1.5 flex-row-reverse overflow-hidden rounded-full bg-success-soft", compact ? "w-16 xl:w-24" : "w-24")}><b className="block h-full bg-danger" style={{ width: `${share}%` }} /></span>
      <span className={cn("num text-right", compact ? "w-10 xl:w-12" : "w-12")}>{pct(retido, base)}</span>
    </span>
  );
}
