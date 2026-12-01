import { useMemo, useState } from "react";
import { Search, Tv, Film, Clapperboard } from "lucide-react";
import { useLibrary } from "@/hooks/use-library";
import { groupBy, type Channel, type Kind } from "@/lib/iptv";
import { Player } from "./Player";
import { LiveView } from "./LiveView";
import { cn } from "@/lib/utils";

const icons = { live: Tv, movie: Film, series: Clapperboard };

export function Browser({ kind, title }: { kind: Kind; title: string }) {
  const { channels, loading, error, epg } = useLibrary();
  const [group, setGroup] = useState<string>("");
  const [q, setQ] = useState("");
  const [playing, setPlaying] = useState<Channel | null>(null);
  const Icon = icons[kind];

  const groups = useMemo(() => groupBy(channels.filter((c) => c.kind === kind)), [channels, kind]);
  const active = group || groups[0]?.[0] || "";
  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term) return groups.flatMap(([, l]) => l).filter((c) => c.name.toLowerCase().includes(term)).slice(0, 300);
    return groups.find(([g]) => g === active)?.[1] ?? [];
  }, [groups, active, q]);

  if (loading) return <Empty title="A carregar os canais…" text="Na primeira vez pode demorar alguns segundos." />;
  if (error) return <Empty title="Algo correu mal" text={error} />;
  if (groups.length === 0) return <Empty title={`Sem conteúdo em ${title}`} text="A lista atual não tem itens nesta secção." />;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 md:flex-row">
      <aside className={cn("md:shrink-0", kind === "live" ? "md:w-52" : "md:w-64")}>
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Pesquisar em ${title}`} className="w-full rounded-full border bg-card py-2.5 pl-9 pr-4 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring" />
        </div>
        <nav aria-label="Categorias" data-nav-col className="flex gap-2 overflow-x-auto pb-2 md:max-h-[calc(100vh-14rem)] md:flex-col md:overflow-y-auto">
          {groups.map(([g, list]) => (
            <button key={g} data-active={g === active && !q} onClick={() => { setGroup(g); setQ(""); }} onFocus={() => { if (g !== active) { setGroup(g); setQ(""); } }}
              className={cn("flex shrink-0 items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                g === active && !q ? "bg-gradient-brand font-semibold text-primary-foreground" : "bg-card hover:bg-secondary")}>
              <span className="truncate">{g}</span>
              <span className="text-xs opacity-70">{list.length}</span>
            </button>
          ))}
        </nav>
      </aside>

      <section className="min-w-0 flex-1">
        <h2 className="mb-3 font-display text-xl font-semibold">{q ? `Resultados para "${q}"` : active}</h2>
        {kind === "live" ? (
          <LiveView key={active + q} items={items} epg={epg} onFullscreen={setPlaying} />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {items.map((c) => (
              <li key={c.id}>
                <button onClick={() => setPlaying(c)} className="group w-full text-left outline-hidden">
                  <Thumb c={c} Icon={Icon} className="aspect-[2/3] w-full transition group-hover:scale-[1.03] group-hover:shadow-glow group-focus-visible:ring-3 group-focus-visible:ring-ring" cover />
                  <p className="mt-2 line-clamp-2 text-sm font-medium">{c.name}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {playing && <Player channel={playing} list={kind === "live" ? items : undefined} groups={kind === "live" && !q ? groups : undefined} group={active} onGroup={(g) => { setGroup(g); setQ(""); }} onChange={setPlaying} onClose={() => setPlaying(null)} />}
    </div>
  );
}

function Thumb({ c, Icon, className, cover }: { c: Channel; Icon: typeof Tv; className: string; cover?: boolean }) {
  const [bad, setBad] = useState(false);
  return (
    <div className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary", className)}>
      {c.logo && !bad ? (
        <img src={c.logo} alt="" loading="lazy" onError={() => setBad(true)} className={cn("h-full w-full", cover ? "object-cover" : "object-contain p-1")} />
      ) : (
        <Icon className="h-1/3 w-1/3 text-primary" />
      )}
    </div>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-24 text-center">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <p className="max-w-md text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}
