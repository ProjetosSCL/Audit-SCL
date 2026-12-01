import { ScanSearch } from "lucide-react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Entrar — SCL Audit" },
      {
        name: "description",
        content: "Acesso restrito aos sócios-gestores do SCL Audit.",
      },
      { property: "og:title", content: "Entrar — SCL Audit" },
      {
        property: "og:description",
        content: "Acesso restrito aos sócios-gestores do SCL Audit.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Login,
});

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSent, setForgotSent] = useState(false);

  // Usuários já logados vão direto para o Painel.
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate({ to: "/", replace: true });
    });
  }, [navigate]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (signInError) {
      setError("E-mail ou senha incorretos.");
      return;
    }
    navigate({ to: "/", replace: true });
  }

  async function handleForgot(event: FormEvent) {
    event.preventDefault();
    await supabase.auth.resetPasswordForEmail(forgotEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setForgotSent(true);
  }

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="hidden flex-col justify-between bg-sidebar p-12 text-sidebar-foreground lg:flex">
        <span className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
          <span className="grid h-[26px] w-[26px] place-items-center rounded-[7px] bg-sidebar-primary text-sidebar-primary-foreground"><ScanSearch aria-hidden className="h-4 w-4" /></span>
          SCL Audit
        </span>
        <div className="max-w-md space-y-3">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">Cada atendimento conferido contra o que a Stone pagou.</h2>
          <p className="text-sidebar-foreground/70">Workinfinity e apuração lado a lado, nas 8 franquias, com os valores que ficaram para trás e a lista do que contestar.</p>
        </div>
        <p className="text-xs text-sidebar-foreground/60">Acesso restrito aos sócios.</p>
      </aside>
      <main className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <span className="mb-8 flex items-center gap-2.5 text-[15px] font-semibold tracking-tight lg:hidden">
            <span className="grid h-[26px] w-[26px] place-items-center rounded-[7px] bg-primary text-primary-foreground"><ScanSearch aria-hidden className="h-4 w-4" /></span>
            SCL Audit
          </span>
          <h1 className="text-2xl font-semibold tracking-tight">{showForgot ? "Recuperar senha" : "Entrar"}</h1>
          <p className="mb-6 mt-1 text-sm text-muted-foreground">{showForgot ? "Informe seu e-mail para receber o link de redefinição." : "Use o e-mail e a senha cadastrados pelos sócios."}</p>
          {showForgot ? (
            forgotSent ? (
              <p role="status" className="rounded-lg border border-success/25 bg-success-soft px-4 py-3 text-sm text-success">Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha. Verifique sua caixa de entrada.</p>
            ) : (
              <form onSubmit={handleForgot} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="forgot-email">E-mail</Label>
                  <Input id="forgot-email" type="email" required autoComplete="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="seu@email.com" />
                </div>
                <Button type="submit" className="w-full">Enviar link de recuperação</Button>
              </form>
            )
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Senha</Label>
                <Input id="password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
              <Button type="submit" className="w-full" disabled={loading}>{loading ? "Entrando…" : "Entrar"}</Button>
            </form>
          )}
          <button type="button" className="mt-5 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => setShowForgot((v) => !v)}>
            {showForgot ? "Voltar ao login" : "Esqueci minha senha"}
          </button>
        </div>
      </main>
    </div>
  );
}
