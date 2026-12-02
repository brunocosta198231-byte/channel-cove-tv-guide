import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/logo.png.asset.json";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Nexa Premium Play" },
      { name: "description", content: "Entre ou crie a sua conta Nexa Premium Play." },
      { property: "og:title", content: "Entrar — Nexa Premium Play" },
      { property: "og:description", content: "Entre ou crie a sua conta Nexa Premium Play." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

const field = "mt-1.5 w-full rounded-lg border bg-background px-3 py-3 landscape:py-2 text-base outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

function AuthPage() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setMsg({ ok: false, text: "Email ou palavra-passe incorretos, ou email ainda não confirmado." });
      void navigate({ to: "/", replace: true });
    } else {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      setBusy(false);
      if (error) {
        const text = error.message.includes("registered")
          ? "Este email já tem conta. Entre em vez disso."
          : error.code === "weak_password"
            ? "Essa palavra-passe é demasiado comum. Escolha outra mais segura."
            : "Não foi possível criar a conta. Verifique o email e tente de novo.";
        return setMsg({ ok: false, text });
      }
      setMsg({ ok: true, text: "Conta criada! Confirme o email que lhe enviámos. Depois o administrador aprova o seu acesso." });
      setMode("in");
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-6 landscape:py-3">
      <div className="flex w-full max-w-sm flex-col landscape:max-w-3xl landscape:flex-row landscape:items-center landscape:gap-10">
        <div className="mb-6 flex flex-col items-center gap-3 text-center landscape:mb-0 landscape:flex-1">
          <img src={logo.url} alt="" className="h-24 w-24 rounded-2xl shadow-glow landscape:h-20 landscape:w-20" />
          <h1 className="font-display text-3xl font-bold text-gradient-brand">Nexa Premium Play</h1>
          <p className="text-muted-foreground">TV ao vivo, filmes e séries</p>
        </div>
        <form onSubmit={submit} className="space-y-4 rounded-2xl border bg-card p-6 landscape:w-full landscape:max-w-sm landscape:space-y-2.5 landscape:p-4">
          <div className="grid grid-cols-2 rounded-full bg-secondary p-1">
            {([["in", "Entrar"], ["up", "Criar conta"]] as const).map(([m, label]) => (
              <button key={m} type="button" onClick={() => { setMode(m); setMsg(null); }} aria-pressed={mode === m}
                className={mode === m ? "rounded-full bg-gradient-brand py-2 text-sm font-semibold text-primary-foreground" : "rounded-full py-2 text-sm text-muted-foreground"}>
                {label}
              </button>
            ))}
          </div>
          <label className="block"><span className="text-sm font-medium">Email</span>
            <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} /></label>
          <label className="block"><span className="text-sm font-medium">Palavra-passe</span>
            <input type="password" required minLength={6} autoComplete={mode === "in" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className={field} /></label>
          {msg && <p className={msg.ok ? "text-sm text-primary" : "text-sm text-destructive"}>{msg.text}</p>}
          <button type="submit" disabled={busy} className="w-full rounded-full bg-gradient-brand py-3 font-semibold text-primary-foreground shadow-glow disabled:opacity-60">
            {busy ? "Aguarde…" : mode === "in" ? "Entrar" : "Criar conta"}
          </button>
        </form>
      </div>
    </div>
  );
}
