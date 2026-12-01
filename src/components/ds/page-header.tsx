import type { ReactNode } from "react";

/** Cabeçalho padrão das telas: caminho, título, descrição e ações (empilha no celular). */
export function PageHeader({ title, description, breadcrumb, actions }: { title: string; description?: ReactNode; breadcrumb?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {breadcrumb && <div className="mb-1 text-[13px] text-muted-foreground">{breadcrumb}</div>}
        <h1 className="text-2xl font-semibold leading-tight tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
