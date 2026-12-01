import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileOutput, LayoutDashboard, LogOut, Menu, ScanSearch, Settings, TrendingUp, UploadCloud } from "lucide-react";
import { getDashboard } from "@/lib/dashboard.functions";
import { currentMonth } from "@/lib/months";
import { periodStatus } from "@/lib/period-status";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

const GROUPS = [
  { label: "Operação", items: [{ to: "/", label: "Painel geral", icon: LayoutDashboard }, { to: "/importar", label: "Importar mês", icon: UploadCloud }] },
  { label: "Análise", items: [{ to: "/tendencia", label: "Tendência", icon: TrendingUp }, { to: "/contestacao", label: "Contestação", icon: FileOutput }] },
] as const;

const DOT: Record<string, string> = { processed: "bg-sidebar-primary", error: "bg-chart-4", none: "bg-sidebar-foreground/40", ready: "bg-chart-3", missing_stone: "bg-chart-3", missing_wi: "bg-chart-3" };

function Brand() {
  return (
    <span className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
      <span className="grid h-[26px] w-[26px] place-items-center rounded-[7px] bg-sidebar-primary text-sidebar-primary-foreground"><ScanSearch aria-hidden className="h-4 w-4" /></span>
      SCL Audit
    </span>
  );
}

function NavContent({ onNavigate }: { onNavigate?: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { location } = useRouterState();
  const [email, setEmail] = useState<string | null>(null);
  const dashboardFn = useServerFn(getDashboard);
  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => dashboardFn() });
  const searchMonth = location.search.month;
  const month = typeof searchMonth === "string" ? searchMonth : currentMonth();
  const periodOf = useMemo(() => new Map((data?.periods ?? []).filter((p) => p.reference_month.slice(0, 7) === month).map((p) => [p.franchise_id, p])), [data, month]);

  useEffect(() => { supabase.auth.getUser().then(({ data: u }) => setEmail(u.user?.email ?? null)); }, []);
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  }
  const link = (active: boolean) => cn("flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring", active ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground shadow-[inset_2px_0_0_var(--sidebar-primary)]" : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground");
  const heading = "px-2.5 pb-1.5 pt-4 text-xs text-sidebar-foreground/60";

  return (
    <div className="flex h-full flex-col px-3 py-4">
      <div className="px-2.5 pb-2"><Brand /></div>
      <nav aria-label="Principal" className="flex-1 overflow-y-auto">
        {GROUPS.map((g) => (
          <div key={g.label}>
            <p className={heading}>{g.label}</p>
            {g.items.map((item) => {
              const active = item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to);
              return <Link key={item.to} to={item.to} onClick={onNavigate} aria-current={active ? "page" : undefined} className={link(active)}><item.icon aria-hidden className="h-4 w-4" />{item.label}</Link>;
            })}
          </div>
        ))}
        <p className={heading}>Franquias</p>
        {(data?.franchises ?? []).map((f) => {
          const st = periodStatus(periodOf.get(f.id));
          const active = location.pathname.includes(f.id);
          return (
            <Link key={f.id} to="/franquia/$franchiseId/$month" params={{ franchiseId: f.id, month }} onClick={onNavigate} aria-current={active ? "page" : undefined} className={cn(link(active), "justify-between text-[13px]")}>
              {f.display_name}
              <span className={cn("h-[7px] w-[7px] shrink-0 rounded-full", DOT[st.key])}><span className="sr-only">{st.label}</span></span>
            </Link>
          );
        })}
        <p className={heading}>Sistema</p>
        <Link to="/configuracoes" onClick={onNavigate} aria-current={location.pathname.startsWith("/configuracoes") ? "page" : undefined} className={link(location.pathname.startsWith("/configuracoes"))}><Settings aria-hidden className="h-4 w-4" />Configurações</Link>
      </nav>
      <div className="border-t border-sidebar-border pt-3">
        <p className="truncate px-2.5 pb-2 text-xs text-sidebar-foreground/60">{email}</p>
        <button type="button" onClick={signOut} className={cn(link(false), "w-full")}><LogOut aria-hidden className="h-4 w-4" />Sair</button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen bg-background lg:flex">
      <aside className="hidden w-[248px] shrink-0 bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:block lg:h-screen"><NavContent /></aside>
      <div className="flex h-14 items-center justify-between border-b bg-card px-4 lg:hidden">
        <span className="text-foreground"><Brand /></span>
        <button type="button" aria-label="Abrir menu" onClick={() => setOpen(true)} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm"><Menu aria-hidden className="h-4 w-4" />Menu</button>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[280px] border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <NavContent onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
      <main className="min-w-0 flex-1 overflow-x-hidden">
        <div className="mx-auto w-full max-w-[1240px] px-4 py-6 sm:px-8 sm:py-8">{children}</div>
      </main>
    </div>
  );
}
