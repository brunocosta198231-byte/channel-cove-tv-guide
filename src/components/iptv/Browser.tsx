import { useEffect, useMemo, useState } from "react";
import { Search, Tv, Film, Clapperboard, Smartphone } from "lucide-react";
import { useLibrary } from "@/hooks/use-library";
import { groupBy, type Channel, type Kind } from "@/lib/iptv";
import { Player } from "./Player";
import { LiveView } from "./LiveView";
import { Detail } from "./Detail";
import { cn } from "@/lib/utils";
import { CONTINUE_GROUP, useWatchProgress, watchKey } from "@/lib/watch-progress";
import { saveLastChannel } from "@/lib/last-channel";

const icons = { live: Tv, movie: Film, series: Clapperboard };

export function Browser({ kind, title }: { kind: Kind; title: string }) {
  const { channels, loading, error, epg } = useLibrary();
  const [group, setGroup] = useState<string>("");
  const [q, setQ] = useState("");
  const [playing, setPlaying] = useState<Channel | null>(null);
  const [watched, setWatched] = useState("");
  const [detail, setDetail] = useState<Channel | null>(null);
  const Icon = icons[kind];
  const progress = useWatchProgress();

  const groups = useMemo(() => {
    const catalog = channels.filter((c) => c.kind === kind);
    const normal = groupBy(catalog);
    if (kind === "live") return normal;
    const byKey = new Map(catalog.map((c) => [watchKey(c), c]));
    const continued = progress.filter((e) => e.kind === kind).flatMap((e) => { const c = byKey.get(e.key); return c ? [c] : []; });
    return [[CONTINUE_GROUP, continued] as [string, Channel[]], ...normal];
  }, [channels, kind, progress]);
  const active = group || groups[0]?.[0] || "";
  const items = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term) return channels.filter((c) => c.kind === kind).filter((c) => c.name.toLowerCase().includes(term)).slice(0, 300);
    return groups.find(([g]) => g === active)?.[1] ?? [];
  }, [groups, active, q, channels, kind]);

  if (loading) return <Empty title="A carregar os canais…" text="Na primeira vez pode demorar alguns segundos." />;
  if (error) return <Empty title="Algo correu mal" text={error} />;
  if (groups.length === 0) return <Empty title={`Sem conteúdo em ${title}`} text="A lista atual não tem itens nesta secção." />;

  const open = (c: Channel) => { setPlaying(c); setWatched(c.id); if (c.kind === "live") saveLastChannel(c.id); };
  const player = playing && <Player channel={playing} list={kind === "live" ? items : undefined} groups={kind === "live" && !q ? groups : undefined} group={active} onGroup={(g) => { setGroup(g); setQ(""); }} onChange={(c) => { setPlaying(c); setWatched(c.id); if (c.kind === "live") saveLastChannel(c.id); }} onClose={() => setPlaying(null)} />;

  if (kind === "live")
    return (
      <div className="grid h-[calc(100dvh-1.5rem)] min-h-0 grid-cols-[minmax(7rem,0.55fr)_minmax(0,2.5fr)] gap-2 lg:h-[calc(100dvh-2.5rem)] lg:gap-3">
        <RotateHint />
        <aside className="flex min-h-0 flex-col gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar" className="w-full rounded-lg border bg-card py-1.5 pl-8 pr-2 text-xs outline-hidden focus-visible:ring-3 focus-visible:ring-ring lg:py-2 lg:text-sm" />
          </div>
          <nav aria-label="Categorias" data-nav-col className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-1">
            {groups.map(([g, list]) => (
              <button key={g} data-active={g === active && !q} onClick={() => { setGroup(g); setQ(""); }} onFocus={() => { if (g !== active) { setGroup(g); setQ(""); } }}
                className={cn("grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors outline-hidden focus-visible:ring-3 focus-visible:ring-ring lg:px-3 lg:py-2 lg:text-sm",
                  g === active && !q ? "bg-gradient-brand font-semibold text-primary-foreground" : "hover:bg-secondary")}>
                <span className="truncate">{g}</span>
                <span className="text-[10px] opacity-60 lg:text-xs">{list.length}</span>
              </button>
            ))}
          </nav>
        </aside>
        <LiveView key={active + q} items={items} epg={epg} title={q ? `Resultados para "${q}"` : active} focusId={watched} paused={!!playing} onFullscreen={open} />
        {player}
      </div>
    );

  return (
    <div className="grid h-[calc(100dvh-1.5rem)] min-h-0 grid-cols-[minmax(8rem,14rem)_minmax(0,1fr)] gap-3 lg:h-[calc(100dvh-2.5rem)] lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-4">
      <aside className="flex min-h-0 flex-col">
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Pesquisar em ${title}`} className="w-full rounded-full border bg-card py-2.5 pl-9 pr-4 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring" />
        </div>
        <nav aria-label="Categorias" data-nav-col className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pb-2 pr-1">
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

      <section className="min-h-0 min-w-0 overflow-y-auto pr-1">
        <h2 className="mb-3 font-display text-xl font-semibold">{q ? `Resultados para "${q}"` : active}</h2>
        {active === CONTINUE_GROUP && !q && items.length === 0 && <p className="text-sm text-muted-foreground">Ainda não tem filmes por terminar.</p>}
        {(
          <ul data-nav-grid className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-12">
            {items.map((c) => (
              <li key={c.id}>
                <button onClick={() => setDetail(c)} className="group w-full text-left outline-hidden">
                  <Thumb c={c} Icon={Icon} className="aspect-[2/3] w-full transition group-hover:scale-[1.03] group-hover:shadow-glow group-focus-visible:ring-3 group-focus-visible:ring-ring" cover />
                  <p className="mt-1 line-clamp-2 text-xs font-medium">{c.name}</p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
      {detail && <Detail item={detail} onWatch={() => setPlaying(detail)} onBack={() => setDetail(null)} />}
      {player}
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

function RotateHint() {
  useEffect(() => {
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    o.lock?.("landscape").catch(() => {});
  }, []);
  return (
    <div className="fixed inset-0 z-40 hidden flex-col items-center justify-center gap-4 bg-background px-8 text-center max-md:portrait:flex">
      <Smartphone className="h-14 w-14 rotate-90 text-primary" />
      <p className="font-display text-xl font-bold">Vira o telemóvel</p>
      <p className="text-sm text-muted-foreground">A TV Ao Vivo vê-se na horizontal, como na televisão.</p>
    </div>
  );
}
