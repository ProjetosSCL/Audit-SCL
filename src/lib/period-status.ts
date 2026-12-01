export type Tone = "neutral" | "success" | "warning" | "danger" | "info";
export interface PeriodLike { status: string; stone_file_id: string | null; workinfinity_file_id: string | null }

/** Situação de uma franquia no mês, com o texto e a próxima ação. Usada no Painel e no menu lateral. */
export function periodStatus(p: PeriodLike | null | undefined): { key: "none" | "missing_stone" | "missing_wi" | "ready" | "processed" | "error"; label: string; tone: Tone; action: string | null } {
  if (!p) return { key: "none", label: "Sem dados", tone: "neutral", action: "Importar o CSV do Workinfinity e a apuração" };
  if (p.status === "processed") return { key: "processed", label: "Processado", tone: "success", action: null };
  if (p.status === "error") return { key: "error", label: "Erro no processamento", tone: "danger", action: "Abrir e reprocessar" };
  if (p.stone_file_id && p.workinfinity_file_id) return { key: "ready", label: "Pronto para processar", tone: "warning", action: "Processar a auditoria" };
  if (p.workinfinity_file_id) return { key: "missing_stone", label: "Falta a apuração da Stone", tone: "warning", action: "Enviar a apuração da Stone desta franquia" };
  if (p.stone_file_id) return { key: "missing_wi", label: "Falta o Workinfinity", tone: "warning", action: "Enviar o CSV do Workinfinity desta franquia" };
  return { key: "none", label: "Sem dados", tone: "neutral", action: "Importar o CSV do Workinfinity e a apuração" };
}
