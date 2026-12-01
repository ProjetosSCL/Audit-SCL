import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/period-status";

const STYLE: Record<Exclude<Tone, "neutral">, { box: string; icon: typeof Info }> = {
  success: { box: "border-success/25 bg-success-soft text-success", icon: CheckCircle2 },
  warning: { box: "border-warning/30 bg-warning-soft text-warning", icon: AlertTriangle },
  danger: { box: "border-danger/30 bg-danger-soft text-danger", icon: XCircle },
  info: { box: "border-info/25 bg-info-soft text-info", icon: Info },
};

/** Aviso em linha: título curto (o que aconteceu) + texto (o que fazer). Erros usam role="alert". */
export function Notice({ tone = "info", title, children, action, className }: { tone?: Exclude<Tone, "neutral">; title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  const { box, icon: Icon } = STYLE[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("flex items-start gap-3 rounded-lg border px-4 py-3 text-sm", box, className)}>
      <Icon aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1"><p className="font-semibold">{title}</p>{children && <div className="mt-0.5 text-foreground/80">{children}</div>}</div>
      {action}
    </div>
  );
}
