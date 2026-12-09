import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BarChart3, BookOpenText, Building2, Camera, ChevronDown, FileCheck2, LayoutDashboard, LogOut, Menu, Moon, ScanSearch, Settings2, Sun, UploadCloud, X } from "lucide-react";
import { getDashboard } from "@/lib/dashboard.functions";
import { currentMonth } from "@/lib/months";
import { periodStatus } from "@/lib/period-status";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const NAV_ITEMS = [
  { to: "/", label: "Visão geral", icon: LayoutDashboard },
  { to: "/importar", label: "Importar mês", icon: UploadCloud },
  { to: "/tendencia", label: "Tendência", icon: BarChart3 },
  { to: "/contestacao", label: "Contestação", icon: FileCheck2 },
  { to: "/configuracoes", label: "Configurações", icon: Settings2 },
  { to: "/ajuda", label: "Ajuda", icon: BookOpenText },
] as const;

function UserAccount({ compact = false }: { compact?: boolean }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [fileInput, setFileInput] = useState<HTMLInputElement | null>(null);
  const userQuery = useQuery({
    queryKey: ["auth-user-account"],
    queryFn: async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      return data.user;
    },
    staleTime: 5 * 60 * 1000,
  });
  const user = userQuery.data;
  const avatarPath = typeof user?.user_metadata["avatar_path"] === "string" ? user.user_metadata["avatar_path"] : null;
  const avatarQuery = useQuery({
    queryKey: ["user-avatar", user?.id, avatarPath],
    queryFn: async () => {
      if (!avatarPath) return null;
      const { data, error } = await supabase.storage.from("source-files").createSignedUrl(avatarPath, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
    enabled: Boolean(user?.id && avatarPath),
    staleTime: 50 * 60 * 1000,
  });
  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!user) throw new Error("Sua sessão expirou. Entre novamente.");
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Use uma imagem JPG, PNG ou WebP.");
      if (file.size > 5 * 1024 * 1024) throw new Error("A imagem deve ter até 5 MB.");
      const path = `user-avatars/${user.id}/avatar`;
      const { error: storageError } = await supabase.storage.from("source-files").upload(path, file, { upsert: true, contentType: file.type, cacheControl: "3600" });
      if (storageError) {
        if (/row-level security|policy/i.test(storageError.message)) throw new Error("O Supabase ainda não aplicou a permissão de fotos. Aplique a migração 20261209000000_user_avatar_storage_policies.sql e tente novamente.");
        throw storageError;
      }
      const { error: metadataError } = await supabase.auth.updateUser({ data: { avatar_path: path } });
      if (metadataError) throw metadataError;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth-user-account"] });
      await queryClient.invalidateQueries({ queryKey: ["user-avatar", user?.id] });
      toast.success("Foto de perfil atualizada.");
      setOpen(false);
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Não foi possível atualizar a foto."),
  });
  const initials = user?.email?.slice(0, 2).toUpperCase() ?? "AD";

  return (
    <div className={cn("flex min-w-0 items-center", compact ? "gap-3" : "gap-2.5")}>
      {!compact && <div className="hidden min-w-0 pr-1 text-right 2xl:block"><div className="max-w-40 truncate text-xs font-semibold text-foreground">Administrador</div><div className="max-w-40 truncate text-[10px] text-muted-foreground">{user?.email}</div></div>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button type="button" aria-label="Alterar foto de perfil" title="Alterar foto de perfil" className="group relative shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <Avatar className={cn("border border-white/20 shadow-sm", compact ? "h-9 w-9" : "h-10 w-10")}>
              <AvatarImage src={avatarQuery.data ?? undefined} alt="Foto de perfil" />
              <AvatarFallback className="bg-[#00461e] text-xs font-semibold text-white">{initials}</AvatarFallback>
            </Avatar>
            <span className="absolute inset-0 grid place-items-center rounded-full bg-black/50 text-white opacity-0 transition group-hover:opacity-100"><Camera className="h-4 w-4" /></span>
          </button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Foto de perfil</DialogTitle>
            <DialogDescription>Adicione uma foto para identificar sua conta. Cada usuário pode atualizar a própria imagem.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-4 rounded-xl border bg-card p-4">
            <Avatar className="h-16 w-16 border border-white/20">
              <AvatarImage src={avatarQuery.data ?? undefined} alt="Foto de perfil atual" />
              <AvatarFallback className="bg-[#00461e] font-semibold text-white">{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{user?.email}</p><p className="mt-1 text-xs text-muted-foreground">JPG, PNG ou WebP · até 5 MB</p></div>
          </div>
          <input ref={setFileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; if (file) upload.mutate(file); event.target.value = ""; }} />
          <Button type="button" disabled={!user || upload.isPending} onClick={() => fileInput?.click()} className="w-full"><Camera aria-hidden className="mr-2 h-4 w-4" />{upload.isPending ? "Enviando foto…" : avatarPath ? "Trocar foto" : "Adicionar foto"}</Button>
        </DialogContent>
      </Dialog>
      {compact && <span className="min-w-0 flex-1"><span className="block text-xs font-semibold text-white/85">Administrador</span><span className="block truncate text-[10px] text-white/60">{user?.email}</span></span>}
    </div>
  );
}

const DOT: Record<string, string> = { processed: "bg-emerald-500", error: "bg-red-500", none: "bg-slate-400", ready: "bg-amber-500", missing_stone: "bg-amber-500", missing_wi: "bg-amber-500" };
type ThemeMode = "noite" | "vidro";

function ThemeButton({ theme, onToggle }: { theme: ThemeMode; onToggle: () => void }) {
  const Icon = theme === "noite" ? Sun : Moon;
  const label = theme === "noite" ? "Ativar tema claro" : "Ativar tema escuro";
  return <button type="button" onClick={onToggle} aria-label={label} aria-pressed={theme === "vidro"} title={label} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-foreground/75 transition hover:bg-white/10 hover:text-foreground"><Icon aria-hidden className="h-4 w-4" /></button>;
}

function Brand({ month }: { month: string }) {
  return (
    <Link to="/" search={{ month }} data-st="brand" className="flex shrink-0 items-center gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-brand-dark">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand text-brand-foreground shadow-sm"><ScanSearch aria-hidden className="h-[19px] w-[19px]" /></span>
      <span className="leading-tight"><span className="block font-display text-base font-semibold tracking-tight text-foreground">SCL Audit</span><span className="mt-0.5 block text-[10px] uppercase tracking-[.15em] text-muted-foreground">Conferência Stone</span></span>
    </Link>
  );
}

function FranchiseMenu({ month }: { month: string }) {
  const dashboardFn = useServerFn(getDashboard);
  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => dashboardFn() });
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2.5 text-[13px] font-medium text-foreground/80 outline-none transition hover:bg-secondary/80 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><Building2 className="h-4 w-4" />Franquias<ChevronDown className="h-3.5 w-3.5" /></DropdownMenuTrigger>
      <DropdownMenuContent align="center" sideOffset={10} className="min-w-64 rounded-2xl border border-white/15 bg-[#202524]/95 p-1.5 text-[#edf3ee] shadow-xl backdrop-blur-xl">
        {(data?.franchises ?? []).map((f) => { const period = data?.periods.find((p) => p.franchise_id === f.id && p.reference_month.slice(0, 7) === month); const status = periodStatus(period); return <DropdownMenuItem key={f.id} asChild className="min-h-10 rounded-xl px-3"><Link to="/franquia/$franchiseId/$month" params={{ franchiseId: f.id, month }} className="flex items-center gap-2.5"><span className={cn("h-2 w-2 shrink-0 rounded-full", DOT[status.key])} title={status.label} /><span>{f.display_name}</span></Link></DropdownMenuItem>; })}
        {!data?.franchises.length && <div className="px-3 py-2 text-xs text-[#b7bcb9]">Carregando franquias…</div>}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileNavigation({ month, onNavigate }: { month: string; onNavigate: () => void }) {
  const { location } = useRouterState();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const dashboardFn = useServerFn(getDashboard);
  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => dashboardFn() });
  async function signOut() { await queryClient.cancelQueries(); queryClient.clear(); await supabase.auth.signOut(); navigate({ to: "/login", replace: true }); onNavigate(); }

  return (
    <div className="mobile-nav flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5"><Brand month={month} /><span className="text-[10px] font-semibold uppercase tracking-[.16em] text-white/45">Navegação</span></div>
      <nav aria-label="Principal" className="flex-1 space-y-6 overflow-y-auto p-4">
        <div className="space-y-1.5"><p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[.16em] text-white/45">Auditoria</p>{NAV_ITEMS.map((item) => {
          const active = item.to === "/" ? location.pathname === "/" : location.pathname.startsWith(item.to);
          const className = cn("flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/70 transition hover:bg-white/10 hover:text-white", active && "bg-[#00461e] text-white hover:bg-[#00461e]");
          const content = <><item.icon aria-hidden className="h-4 w-4" />{item.label}</>;
          if (item.to === "/") return <Link key={item.to} to="/" search={{ month }} onClick={onNavigate} aria-current={active ? "page" : undefined} className={className}>{content}</Link>;
          if (item.to === "/importar") return <Link key={item.to} to="/importar" search={{ month }} onClick={onNavigate} aria-current={active ? "page" : undefined} className={className}>{content}</Link>;
          if (item.to === "/contestacao") return <Link key={item.to} to="/contestacao" search={{ month }} onClick={onNavigate} aria-current={active ? "page" : undefined} className={className}>{content}</Link>;
          return <Link key={item.to} to={item.to} onClick={onNavigate} aria-current={active ? "page" : undefined} className={className}>{content}</Link>;
        })}</div>
        <div className="space-y-1.5"><p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[.16em] text-white/45">Franquias</p>{(data?.franchises ?? []).map((f) => { const period = data?.periods.find((p) => p.franchise_id === f.id && p.reference_month.slice(0, 7) === month); const status = periodStatus(period); return <Link key={f.id} to="/franquia/$franchiseId/$month" params={{ franchiseId: f.id, month }} onClick={onNavigate} aria-current={location.pathname.includes(f.id) ? "page" : undefined} className={cn("flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] text-white/70 transition hover:bg-white/10 hover:text-white", location.pathname.includes(f.id) && "bg-[#00461e] font-semibold text-white")}><span>{f.display_name}</span><span className={cn("h-2 w-2 shrink-0 rounded-full", DOT[status.key])} title={status.label} /></Link>; })}</div>
      </nav>
      <div className="border-t border-white/10 p-4"><div className="mb-3 px-2"><UserAccount compact /></div><button type="button" onClick={signOut} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/70 transition hover:bg-white/10 hover:text-white"><LogOut className="h-4 w-4" />Sair</button></div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === "undefined") return "noite";
    return window.localStorage.getItem("scl-audit-theme") === "vidro" ? "vidro" : "noite";
  });
  const { location } = useRouterState();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathMonth = location.pathname.match(/\/franquia\/[^/]+\/(\d{4}-\d{2})$/)?.[1];
  const selectedMonth = typeof location.search.month === "string" ? location.search.month : pathMonth ?? currentMonth();
  const dashboardFn = useServerFn(getDashboard);
  const { data } = useQuery({ queryKey: ["dashboard"], queryFn: () => dashboardFn() });
  useEffect(() => { document.documentElement.dataset["mode"] = theme; document.documentElement.classList.toggle("dark", theme === "noite"); window.localStorage.setItem("scl-audit-theme", theme); }, [theme]);
  const isActive = (to: string) => to === "/" ? location.pathname === "/" : location.pathname.startsWith(to);
  const navClass = (to: string) => cn("flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2.5 text-[13px] font-medium transition-colors", isActive(to) ? "bg-[#00461e] text-white shadow-sm" : "text-foreground/80 hover:bg-secondary/80 hover:text-foreground");
  async function signOut() { await queryClient.cancelQueries(); queryClient.clear(); await supabase.auth.signOut(); navigate({ to: "/login", replace: true }); }

  return (
    <div data-st="app-shell" className="app-shell min-h-dvh w-full bg-transparent text-foreground">
      <header data-st="header" className="mx-auto hidden w-full max-w-[1840px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-5 px-7 pb-2 pt-5 xl:grid">
        <Brand month={selectedMonth} />
        <nav data-st="header-views" aria-label="Navegação principal" className="mx-auto flex min-w-0 max-w-full items-center gap-1 overflow-x-auto rounded-full border border-white/15 bg-[#191d1f]/80 p-1.5 shadow-lg backdrop-blur-xl">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.to); const classes = navClass(item.to); const content = <><item.icon className="h-4 w-4" /><span>{item.label}</span></>;
            if (item.to === "/") return <Link key={item.to} to="/" search={{ month: selectedMonth }} data-st="nav-link" aria-current={active ? "page" : undefined} className={classes}>{content}</Link>;
            if (item.to === "/importar") return <Link key={item.to} to="/importar" search={{ month: selectedMonth }} data-st="nav-link" aria-current={active ? "page" : undefined} className={classes}>{content}</Link>;
            if (item.to === "/contestacao") return <Link key={item.to} to="/contestacao" search={{ month: selectedMonth }} data-st="nav-link" aria-current={active ? "page" : undefined} className={classes}>{content}</Link>;
            return <Link key={item.to} to={item.to} data-st="nav-link" aria-current={active ? "page" : undefined} className={classes}>{content}</Link>;
          })}
          <FranchiseMenu month={selectedMonth} />
        </nav>
        <div data-st="header-user" className="flex min-w-0 items-center gap-2.5">
          <UserAccount />
          <ThemeButton theme={theme} onToggle={() => setTheme((current) => current === "noite" ? "vidro" : "noite")} />
          <button type="button" onClick={signOut} aria-label="Sair" title="Sair" className="grid h-10 w-10 place-items-center rounded-full text-foreground/75 transition hover:bg-white/10 hover:text-foreground"><LogOut aria-hidden className="h-4 w-4" /></button>
        </div>
      </header>

      <div className="mx-auto flex min-h-[calc(100dvh-88px)] w-full max-w-[1840px] min-w-0">
        <aside data-st="desktop-dock" aria-label="Atalhos rápidos" className="fixed left-5 top-1/2 z-30 hidden -translate-y-1/2 flex-col items-center gap-1 rounded-full border border-white/15 bg-[#191d1f]/80 p-2 shadow-lg backdrop-blur-xl xl:flex">
          <Link to="/" search={{ month: selectedMonth }} aria-label="Visão geral" title="Visão geral" aria-current={isActive("/") ? "page" : undefined} className={cn("grid h-10 w-10 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white", isActive("/") && "bg-[#00461e] text-white")}><LayoutDashboard className="h-[18px] w-[18px]" /></Link>
          <Link to="/importar" search={{ month: selectedMonth }} aria-label="Importar mês" title="Importar mês" aria-current={isActive("/importar") ? "page" : undefined} className={cn("grid h-10 w-10 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white", isActive("/importar") && "bg-[#00461e] text-white")}><UploadCloud className="h-[18px] w-[18px]" /></Link>
          <Link to="/tendencia" aria-label="Tendência" title="Tendência" aria-current={isActive("/tendencia") ? "page" : undefined} className={cn("grid h-10 w-10 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white", isActive("/tendencia") && "bg-[#00461e] text-white")}><BarChart3 className="h-[18px] w-[18px]" /></Link>
          <span className="my-1 h-px w-7 bg-white/15" />
          <Link to="/contestacao" search={{ month: selectedMonth }} aria-label="Contestação" title="Contestação" aria-current={isActive("/contestacao") ? "page" : undefined} className={cn("grid h-10 w-10 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white", isActive("/contestacao") && "bg-[#00461e] text-white")}><FileCheck2 className="h-[18px] w-[18px]" /></Link>
          <Link to="/configuracoes" aria-label="Configurações" title="Configurações" aria-current={isActive("/configuracoes") ? "page" : undefined} className={cn("grid h-10 w-10 place-items-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white", isActive("/configuracoes") && "bg-[#00461e] text-white")}><Settings2 className="h-[18px] w-[18px]" /></Link>
          <span className="my-1 h-px w-7 bg-white/15" />
          <button type="button" onClick={signOut} aria-label="Sair" title="Sair" className="grid h-10 w-10 place-items-center rounded-full text-white/65 transition hover:bg-white/10 hover:text-white"><LogOut className="h-4 w-4" /></button>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header data-st="mobile-header" className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-white/10 bg-[#2d352f]/90 px-4 backdrop-blur-xl xl:hidden">
            <Brand month={selectedMonth} />
            <div className="flex items-center gap-1"><Link to="/importar" search={{ month: selectedMonth }} aria-label="Importar mês" title="Importar mês" className="grid h-10 w-10 place-items-center rounded-full text-foreground/75 hover:bg-white/10"><UploadCloud className="h-4 w-4" /></Link><ThemeButton theme={theme} onToggle={() => setTheme((current) => current === "noite" ? "vidro" : "noite")} /><button type="button" onClick={() => setMobileOpen(true)} aria-label="Abrir menu" className="grid h-10 w-10 place-items-center rounded-full text-foreground/75 hover:bg-white/10"><Menu className="h-5 w-5" /></button></div>
          </header>
          <main data-st="workspace" className="mx-auto w-full max-w-[1840px] min-w-0 px-4 pb-14 pt-6 sm:px-6 lg:px-8 xl:pl-28 xl:pr-8 xl:pt-8">{children}</main>
        </div>
      </div>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}><SheetContent side="left" className="w-[310px] border-0 bg-transparent p-0 sm:w-[350px]"><SheetTitle className="sr-only">Navegação</SheetTitle><MobileNavigation month={selectedMonth} onNavigate={() => setMobileOpen(false)} /><button type="button" onClick={() => setMobileOpen(false)} aria-label="Fechar menu" className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/70 text-[#1e281e]"><X className="h-4 w-4" /></button></SheetContent></Sheet>
    </div>
  );
}
