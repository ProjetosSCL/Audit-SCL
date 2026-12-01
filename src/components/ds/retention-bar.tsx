import { pct } from "@/lib/audit-format";

/** Barra de retenção: a parte vermelha é a fração do valor base que a Stone reteve. */
export function RetentionBar({ retido, base }: { retido: number; base: number }) {
  const share = base > 0 ? Math.min(100, Math.max(0, (100 * retido) / base)) : 0;
  return (
    <span className="inline-flex items-center justify-end gap-2.5" role="img" aria-label={`Retido: ${pct(retido, base)} do valor base`}>
      <span aria-hidden className="flex h-1.5 w-24 flex-row-reverse overflow-hidden rounded-full bg-success-soft"><b className="block h-full bg-danger" style={{ width: `${share}%` }} /></span>
      <span className="num w-12 text-right">{pct(retido, base)}</span>
    </span>
  );
}
