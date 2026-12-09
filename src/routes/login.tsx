import { ArrowRight, LockKeyhole, Moon, ScanSearch, ShieldCheck, Sun } from "lucide-react";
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

function LedgerArtwork() {
  return (
    <svg
      className="login-ledger-art"
      viewBox="0 0 620 242"
      fill="none"
      role="presentation"
      aria-hidden="true"
    >
      <path d="M.5 33.5h619M.5 89.5h619M.5 145.5h619M.5 201.5h619" stroke="currentColor" strokeOpacity=".13" />
      <path d="M47 1v240M133 1v240M219 1v240M305 1v240M391 1v240M477 1v240M563 1v240" stroke="currentColor" strokeOpacity=".1" />
      <path d="M5 170.5h42l42-34 43 13 43-48 44 31 43-60 43 18 43-33 43 46 43-22 43 19 43-39 44 17 43-27" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 170.5h42l42-34 43 13 43-48 44 31 43-60 43 18 43-33 43 46 43-22 43 19 43-39 44 17 43-27v108H5z" fill="url(#ledgerFill)" />
      <circle cx="304" cy="82.5" r="5.5" fill="currentColor" />
      <circle cx="304" cy="82.5" r="11.5" stroke="currentColor" strokeOpacity=".32" />
      <defs>
        <linearGradient id="ledgerFill" x1="310" y1="33" x2="310" y2="242" gradientUnits="userSpaceOnUse">
          <stop stopColor="currentColor" stopOpacity=".2" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSent, setForgotSent] = useState(false);
  const [theme, setTheme] = useState<"noite" | "vidro">("noite");
  const [themeReady, setThemeReady] = useState(false);

  useEffect(() => {
    const initialTheme = window.localStorage.getItem("scl-audit-theme") === "vidro" ? "vidro" : "noite";
    setTheme(initialTheme);
    setThemeReady(true);
    document.documentElement.dataset["mode"] = initialTheme;
    document.documentElement.classList.toggle("dark", initialTheme === "noite");
  }, []);

  useEffect(() => {
    if (!themeReady) return;
    document.documentElement.dataset["mode"] = theme;
    document.documentElement.classList.toggle("dark", theme === "noite");
    window.localStorage.setItem("scl-audit-theme", theme);
  }, [theme, themeReady]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate({ to: "/", replace: true });
    });
  }, [navigate]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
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
    <main className="login-experience">
      <section className="login-visual" aria-label="Sobre o SCL Audit">
        <header className="login-brand">
          <span className="login-brand-mark"><ScanSearch aria-hidden="true" /></span>
          <span className="login-brand-name">SCL<span>Audit</span></span>
          <span className="login-brand-divider" aria-hidden="true" />
          <span className="login-brand-caption">CONFERÊNCIA STONE</span>
        </header>

        <div className="login-visual-copy">
          <p className="login-eyebrow"><span className="login-live-dot" /> CONTROLE MENSAL · 08 FRANQUIAS</p>
          <h2>Veja o que<br /><span>não bate.</span></h2>
          <p className="login-visual-description">
            Compare os arquivos do mês, encontre diferenças e acompanhe o que precisa de atenção.
          </p>
        </div>

        <div className="login-art-wrap"><LedgerArtwork /></div>
        <footer className="login-visual-footer">
          <span>STONE <i>×</i> WORKINFINITY</span>
          <span>CONCILIAÇÃO EM UM SÓ LUGAR</span>
        </footer>
        <span className="login-index-mark" aria-hidden="true">SCL / 01</span>
      </section>

      <section className="login-access" aria-label="Acesso à conta">
        <button
          type="button"
          onClick={() => setTheme((current) => current === "noite" ? "vidro" : "noite")}
          aria-label={themeReady && theme === "vidro" ? "Ativar tema escuro" : "Ativar tema claro"}
          aria-pressed={themeReady && theme === "vidro"}
          title={themeReady && theme === "vidro" ? "Tema escuro" : "Tema claro"}
          className="login-theme-toggle"
        >
          {themeReady && theme === "vidro" ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
        </button>

        <div className="login-form-shell">
          <div className="login-form-kicker"><span><LockKeyhole aria-hidden="true" /></span> ÁREA RESTRITA</div>
          <h1>{showForgot ? "Recuperar acesso." : "Seu painel começa aqui."}</h1>
          <p className="login-form-description">
            {showForgot
              ? "Informe o e-mail vinculado à sua conta para receber as instruções."
              : "Entre com seu acesso de sócio-gestor para abrir a auditoria mensal."}
          </p>

          {showForgot ? (
            forgotSent ? (
              <p role="status" className="login-success-message">
                Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha. Verifique sua caixa de entrada.
              </p>
            ) : (
              <form onSubmit={handleForgot} className="login-form">
                <div className="login-field">
                  <Label htmlFor="forgot-email">E-mail</Label>
                  <Input id="forgot-email" className="login-input" type="email" required autoComplete="email" value={forgotEmail} onChange={(event) => setForgotEmail(event.target.value)} placeholder="nome@empresa.com" />
                </div>
                <Button type="submit" className="login-submit">Enviar instruções <ArrowRight aria-hidden="true" /></Button>
              </form>
            )
          ) : (
            <form onSubmit={handleSubmit} className="login-form">
              <div className="login-field">
                <Label htmlFor="email">E-mail</Label>
                <Input id="email" className="login-input" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nome@empresa.com" />
              </div>
              <div className="login-field">
                <Label htmlFor="password">Senha</Label>
                <Input id="password" className="login-input" type="password" required autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
              </div>
              {error ? <p role="alert" className="login-error-message">{error}</p> : null}
              <Button type="submit" className="login-submit" disabled={loading}>
                {loading ? "Entrando…" : "Entrar no painel"}<ArrowRight aria-hidden="true" />
              </Button>
            </form>
          )}

          <button type="button" className="login-forgot-link" onClick={() => { setShowForgot((value) => !value); setForgotSent(false); }}>
            {showForgot ? "Voltar para entrar" : "Esqueci minha senha"}
          </button>

          <div className="login-security-note"><ShieldCheck aria-hidden="true" /><span>Acesso protegido e exclusivo aos sócios-gestores.</span></div>
        </div>
        <footer className="login-access-footer"><span>© SCL AUDIT</span><span>APURAÇÃO CLARA. DECISÕES SEGURAS.</span></footer>
      </section>
    </main>
  );
}
