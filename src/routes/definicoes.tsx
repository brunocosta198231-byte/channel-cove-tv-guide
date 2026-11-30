import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PROVIDER_HOST } from "@/lib/provider";
import { useLibrary, xtreamUrls, type Settings as SettingsT } from "@/hooks/use-library";

export const Route = createFileRoute("/definicoes")({
  head: () => ({
    meta: [
      { title: "Definições — StreamBox" },
      { name: "description", content: "Ligue a sua lista M3U e o guia EPG." },
      { property: "og:title", content: "Definições — StreamBox" },
      { property: "og:description", content: "Ligue a sua lista M3U e o guia EPG." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Settings,
});

const field = "mt-1.5 w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring";

function Settings() {
  const { settings, save, channels } = useLibrary();
  const [form, setForm] = useState<SettingsT>(settings);
  const navigate = useNavigate();
  useEffect(() => setForm(settings), [settings]);
  const set = (k: keyof SettingsT) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const counts = { live: 0, movie: 0, series: 0 };
  for (const c of channels) counts[c.kind]++;

  return (
    <div className="mx-auto w-full max-w-xl py-6">
      <h1 className="font-display text-3xl font-bold">{settings.name || "Entrar"}</h1>
      <p className="mt-1 text-muted-foreground">Preencha os 4 campos. Os dados ficam guardados apenas neste dispositivo.</p>
      <form
        className="mt-6 space-y-5 rounded-2xl border bg-card p-6"
        onSubmit={(e) => {
          e.preventDefault();
          // The "Servidor" number is the Next+ provider code, not a port; the real host already includes everything.
          const u = xtreamUrls({ ...form, server: PROVIDER_HOST, port: "" });
          save({ ...form, mode: "xtream", server: "", ...u });
          void navigate({ to: "/" });
        }}
      >
        <label className="block"><span className="text-sm font-medium">Nome da lista</span>
          <input required value={form.name} onChange={set("name")} placeholder="TV" className={field} /></label>
        <label className="block"><span className="text-sm font-medium">Utilizador</span>
          <input required value={form.username} onChange={set("username")} autoCapitalize="none" autoComplete="off" inputMode="text" className={field} /></label>
        <label className="block"><span className="text-sm font-medium">Palavra-passe</span>
          <input required type="password" value={form.password} onChange={set("password")} autoComplete="off" className={field} /></label>
        <label className="block"><span className="text-sm font-medium">Servidor</span>
          <input required value={form.port} onChange={set("port")} inputMode="numeric" placeholder="8383" className={field} /></label>
        {!PROVIDER_HOST && <p className="text-sm text-destructive">O servidor ainda não foi configurado na aplicação.</p>}
        <button type="submit" className="w-full rounded-full bg-gradient-brand py-3 font-semibold text-primary-foreground shadow-glow">Guardar e carregar</button>
      </form>
      {channels.length > 0 && (
        <p className="mt-4 text-sm text-muted-foreground">
          Lista atual: {counts.live} canais, {counts.movie} filmes, {counts.series} episódios de séries.
        </p>
      )}
    </div>
  );
}
