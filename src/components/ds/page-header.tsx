import type { ReactNode } from "react";

/** Cabeçalho padrão das telas: caminho, título, descrição e ações (empilha no celular). */
export function PageHeader({ title, description, breadcrumb, actions }: { title: string; description?: ReactNode; breadcrumb?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {breadcrumb && <div className="mb-2 text-[11px] font-semibold uppercase tracking-[.16em] text-brand/75">{breadcrumb}</div>}
        <h1 className="text-[30px] font-semibold leading-[1.08] tracking-[-.045em] sm:text-[36px]">{title}</h1>
        {description && <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
