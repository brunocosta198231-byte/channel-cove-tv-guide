import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
      <h1 className="font-display text-3xl font-bold">Definições</h1>
      <p className="mt-1 text-muted-foreground">Os dados ficam guardados apenas neste dispositivo.</p>
      <form
        className="mt-6 space-y-5 rounded-2xl border bg-card p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (form.mode === "xtream") {
            const u = xtreamUrls(form);
            save({ ...form, m3uUrl: u.m3uUrl, epgUrl: form.epgUrl && form.epgUrl !== settings.epgUrl ? form.epgUrl : u.epgUrl });
          } else save({ ...form, m3uUrl: form.m3uUrl.trim(), epgUrl: form.epgUrl.trim() });
          void navigate({ to: "/" });
        }}
      >
        <div className="grid grid-cols-2 rounded-full bg-secondary p-1" role="tablist">
          {([["xtream", "Utilizador e senha"], ["m3u", "Link M3U"]] as const).map(([m, label]) => (
            <button key={m} type="button" role="tab" aria-selected={form.mode === m} onClick={() => setForm({ ...form, mode: m })}
              className={form.mode === m ? "rounded-full bg-gradient-brand py-2 text-sm font-semibold text-primary-foreground" : "rounded-full py-2 text-sm text-muted-foreground"}>
              {label}
            </button>
          ))}
        </div>

        {form.mode === "xtream" ? (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
              <label className="block"><span className="text-sm font-medium">Servidor</span>
                <input required value={form.server} onChange={set("server")} placeholder="http://servidor.com" className={field} /></label>
              <label className="block"><span className="text-sm font-medium">Porta</span>
                <input value={form.port} onChange={set("port")} inputMode="numeric" placeholder="8080" className={field} /></label>
            </div>
            <label className="block"><span className="text-sm font-medium">Utilizador</span>
              <input required value={form.username} onChange={set("username")} autoCapitalize="none" autoComplete="off" className={field} /></label>
            <label className="block"><span className="text-sm font-medium">Palavra-passe</span>
              <input required type="password" value={form.password} onChange={set("password")} autoComplete="off" className={field} /></label>
            <p className="text-xs text-muted-foreground">O guia de programação é obtido automaticamente do mesmo servidor.</p>
          </>
        ) : (
          <>
            <label className="block"><span className="text-sm font-medium">Lista M3U (link ou código)</span>
              <input type="url" required value={form.m3uUrl} onChange={set("m3uUrl")} placeholder="http://servidor.com/get.php?username=...&type=m3u_plus" className={field} /></label>
            <label className="block"><span className="text-sm font-medium">Guia EPG (XMLTV, opcional)</span>
              <input type="url" value={form.epgUrl} onChange={set("epgUrl")} placeholder="Se vazio, usa o guia indicado na lista" className={field} /></label>
          </>
        )}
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
