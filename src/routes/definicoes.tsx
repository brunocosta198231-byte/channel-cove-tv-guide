import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useLibrary } from "@/hooks/use-library";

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

function Settings() {
  const { settings, save, channels } = useLibrary();
  const [m3u, setM3u] = useState("");
  const [epg, setEpg] = useState("");
  const navigate = useNavigate();
  useEffect(() => {
    setM3u(settings.m3uUrl);
    setEpg(settings.epgUrl);
  }, [settings]);

  const counts = { live: 0, movie: 0, series: 0 };
  for (const c of channels) counts[c.kind]++;

  return (
    <div className="mx-auto w-full max-w-xl py-6">
      <h1 className="font-display text-3xl font-bold">Definições</h1>
      <p className="mt-1 text-muted-foreground">Cole o endereço da sua lista. Fica guardado neste dispositivo.</p>
      <form
        className="mt-6 space-y-5 rounded-2xl border bg-card p-6"
        onSubmit={(e) => {
          e.preventDefault();
          save({ m3uUrl: m3u.trim(), epgUrl: epg.trim() });
          void navigate({ to: "/" });
        }}
      >
        <label className="block">
          <span className="text-sm font-medium">Lista M3U (link ou código)</span>
          <input type="url" required value={m3u} onChange={(e) => setM3u(e.target.value)} placeholder="http://servidor.com/get.php?username=...&type=m3u_plus" className="mt-1.5 w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring" />
        </label>
        <label className="block">
          <span className="text-sm font-medium">Guia EPG (XMLTV, opcional)</span>
          <input type="url" value={epg} onChange={(e) => setEpg(e.target.value)} placeholder="Se vazio, usa o guia indicado na lista" className="mt-1.5 w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring" />
        </label>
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
