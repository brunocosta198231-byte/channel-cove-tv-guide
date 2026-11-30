import { useMemo, type CSSProperties } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Clapperboard, Film, Tv } from "lucide-react";
import { useLibrary } from "@/hooks/use-library";
import { groupBy, type Kind } from "@/lib/iptv";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Nexa Premium Play" },
      { name: "description", content: "Escolhe entre TV ao vivo, filmes e séries." },
      { property: "og:title", content: "Nexa Premium Play" },
      { property: "og:description", content: "TV ao vivo, filmes e séries numa só aplicação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const sections = [
  {
    to: "/tv-ao-vivo",
    label: "TV Ao Vivo",
    desc: "Canais em direto com categorias e guia de programação.",
    unit: "canais",
    kind: "live" as Kind,
    Icon: Tv,
    tint: "var(--brand-cyan)",
  },
  {
    to: "/filmes",
    label: "Filmes",
    desc: "Filmes organizados pelas categorias da tua lista.",
    unit: "filmes",
    kind: "movie" as Kind,
    Icon: Film,
    tint: "var(--accent)",
  },
  {
    to: "/series",
    label: "Séries",
    desc: "Séries e episódios separados por categorias.",
    unit: "séries",
    kind: "series" as Kind,
    Icon: Clapperboard,
    tint: "var(--primary)",
  },
];

function HomePage() {
  const { channels, loading, error } = useLibrary();

  const stats = useMemo(() => {
    const out = {} as Record<Kind, { items: number; groups: number }>;
    for (const kind of ["live", "movie", "series"] as Kind[]) {
      const groups = groupBy(channels.filter((c) => c.kind === kind));
      out[kind] = { items: groups.reduce((n, [, list]) => n + list.length, 0), groups: groups.length };
    }
    return out;
  }, [channels]);

  return (
    <div className="flex flex-1 flex-col gap-6 py-2">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold text-gradient-brand sm:text-4xl">O que queres ver?</h1>
        <p className="text-muted-foreground">Escolhe uma secção para começar.</p>
      </header>

      {error && (
        <p className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive-foreground">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map(({ to, label, desc, unit, kind, Icon, tint }) => (
          <Link
            key={to}
            to={to}
            style={{ "--tint": tint } as CSSProperties}
            className="group flex min-h-56 flex-col gap-4 rounded-2xl border bg-card p-5 no-underline outline-hidden transition-shadow hover:shadow-tint focus-visible:ring-3 focus-visible:ring-ring sm:p-6"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-tint text-primary-foreground shadow-tint">
              <Icon className="h-7 w-7" />
            </span>
            <span>
              <span className="block font-display text-2xl font-bold">{label}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{desc}</span>
            </span>
            <span className="mt-auto flex items-center justify-between gap-2 pt-2 text-sm">
              <span className="font-semibold text-tint">
                {loading
                  ? "A carregar…"
                  : `${stats[kind].items.toLocaleString("pt-PT")} ${unit} · ${stats[kind].groups.toLocaleString("pt-PT")} categorias`}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
