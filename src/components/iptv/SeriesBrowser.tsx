import { useBackClose } from "@/hooks/use-back-close";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Clapperboard, Play, Search, Star } from "lucide-react";
import { loadSeries, loadSeriesInfo } from "@/lib/iptv.functions";
import type { Channel } from "@/lib/iptv";
import { CONTINUE_GROUP, useWatchProgress } from "@/lib/watch-progress";
import { cn } from "@/lib/utils";
import { Player } from "./Player";

type Series = { id: string; name: string; cover: string; plot: string; genre: string; rating: string; year: string; category: string };

export function useSeries() {
  const fetchSeries = useServerFn(loadSeries);
  return useQuery({ queryKey: ["series"], queryFn: () => fetchSeries(), staleTime: 3 * 3600000 });
}

export function SeriesBrowser() {
  const q = useSeries();
  const progress = useWatchProgress();
  const [group, setGroup] = useState("");
  const [term, setTerm] = useState("");
  const [detail, setDetail] = useState<Series | null>(null);

  const groups = useMemo(() => {
    const m = new Map<string, Series[]>();
    for (const s of q.data?.series ?? []) { const l = m.get(s.category) ?? []; l.push(s); m.set(s.category, l); }
    const ids = [...new Set(progress.filter((e) => e.kind === "series").map((e) => e.seriesId))];
    const byId = new Map((q.data?.series ?? []).map((s) => [s.id, s]));
    const continued = ids.flatMap((id) => { const s = byId.get(id); return s ? [s] : []; });
    return [[CONTINUE_GROUP, continued] as [string, Series[]], ...m.entries()];
  }, [q.data, progress]);
  const active = group || groups[0]?.[0] || "";
  const items = useMemo(() => {
    const t = term.trim().toLowerCase();
    if (t) return (q.data?.series ?? []).filter((s) => s.name.toLowerCase().includes(t)).slice(0, 300);
    return groups.find(([g]) => g === active)?.[1] ?? [];
  }, [groups, active, term, q.data]);

  if (q.isPending) return <Msg title="A carregar as séries…" />;
  if (q.data?.error || q.isError) return <Msg title="Algo correu mal" text={q.data?.error || "Não foi possível carregar as séries"} />;

  return (
    <div className="grid h-[calc(100dvh-1.5rem)] min-h-0 grid-cols-[minmax(8rem,14rem)_minmax(0,1fr)] gap-3 lg:h-[calc(100dvh-2.5rem)] lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-4">
      <aside className="flex min-h-0 flex-col">
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Pesquisar em Séries" className="w-full rounded-full border bg-card py-2.5 pl-9 pr-4 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring" />
        </div>
        <nav aria-label="Categorias" data-nav-col className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pb-2 pr-1">
          {groups.map(([g, list]) => (
            <button key={g} data-active={g === active && !term} onClick={() => { setGroup(g); setTerm(""); }} onFocus={() => { if (g !== active) { setGroup(g); setTerm(""); } }}
              className={cn("flex shrink-0 items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                g === active && !term ? "bg-gradient-brand font-semibold text-primary-foreground" : "bg-card hover:bg-secondary")}>
              <span className="truncate">{g}</span><span className="text-xs opacity-70">{list.length}</span>
            </button>
          ))}
        </nav>
      </aside>
      <section className="min-h-0 min-w-0 overflow-y-auto pr-1">
        <h2 className="mb-3 font-display text-xl font-semibold">{term ? `Resultados para "${term}"` : active}</h2>
        {active === CONTINUE_GROUP && !term && items.length === 0 && <p className="text-sm text-muted-foreground">Ainda não tem episódios por terminar.</p>}
        <ul data-nav-grid className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-12">
          {items.map((s) => (
            <li key={s.id}>
              <button onClick={() => setDetail(s)} className="group w-full text-left outline-hidden">
                <Poster src={s.cover} className="aspect-[2/3] w-full transition group-hover:scale-[1.03] group-focus-visible:ring-3 group-focus-visible:ring-ring" />
                <p className="mt-1 line-clamp-2 text-xs font-medium">{s.name}</p>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {detail && <SeriesDetail s={detail} onBack={() => setDetail(null)} />}
    </div>
  );
}

function SeriesDetail({ s, onBack }: { s: Series; onBack: () => void }) {
  const fetchInfo = useServerFn(loadSeriesInfo);
  const [view, setView] = useState<"info" | "episodes">("info");
  const progress = useWatchProgress();
  const last = progress.find((e) => e.seriesId === s.id);
  const [season, setSeason] = useState(0);
  const [playing, setPlaying] = useState<Channel | null>(null);
  const info = useQuery({ queryKey: ["series-info", s.id], queryFn: () => fetchInfo({ data: { id: s.id } }), staleTime: 3600000 });
  const seasons = info.data?.seasons ?? [];
  const cur = seasons[season];
  const toChannel = (e: NonNullable<typeof cur>["episodes"][number]): Channel => ({ id: e.id, name: e.title, logo: e.image || s.cover, group: `${s.name} · Temporada ${cur?.season}`, tvgId: "", url: e.token, kind: "series" });
  const rating = Number(s.rating);
  const back = () => (view === "episodes" ? setView("info") : onBack());
  useBackClose(onBack);

  return (
    <div data-nav-trap className="fixed inset-0 z-40 overflow-y-auto bg-background"
      onKeyDown={(e) => { if (!playing && (e.key === "Escape" || e.key === "GoBack" || e.key === "BrowserBack")) { e.preventDefault(); back(); } }}>
      {s.cover && <img src={s.cover} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25 blur-[3px]" />}
      <div className="absolute inset-0 bg-linear-to-r from-background via-background/90 to-background/40" />
      {view === "info" ? (
        <div className="relative flex min-h-full flex-col gap-4 p-4 sm:p-8">
          <button onClick={back} className="flex w-fit items-center gap-2 rounded-full bg-secondary/80 px-4 py-2 text-sm font-semibold outline-hidden focus-visible:ring-3 focus-visible:ring-ring"><ArrowLeft className="h-5 w-5" /> Voltar</button>
          <div className="flex flex-1 items-center gap-5 sm:gap-8">
            <Poster src={s.cover} className="hidden aspect-[2/3] w-32 shrink-0 rounded-xl shadow-glow sm:flex sm:w-48 lg:w-60" />
            <div className="flex min-w-0 max-w-3xl flex-col gap-3">
              <h1 className="font-display text-2xl font-bold sm:text-4xl">{s.name}</h1>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {s.year && <span>{s.year}</span>}{s.genre && <span>{s.genre}</span>}
                {seasons.length > 0 && <span>{seasons.length} {seasons.length === 1 ? "temporada" : "temporadas"}</span>}
                {rating > 0 && <span className="flex items-center gap-1 text-[#e8c15a]"><Star className="h-4 w-4 fill-current" /> {rating.toFixed(1)}</span>}
              </p>
              {s.plot && <p className="line-clamp-6 text-sm leading-relaxed sm:text-base">{s.plot}</p>}
              <div className="mt-2 flex gap-3">
                <button autoFocus onClick={() => { const i = seasons.findIndex((x) => x.episodes.some((e) => e.id === last?.id)); if (i >= 0) setSeason(i); setView("episodes"); }} className="flex items-center gap-2 rounded-full bg-gradient-brand px-6 py-3 font-semibold text-primary-foreground shadow-glow outline-hidden focus-visible:ring-4 focus-visible:ring-[#e8c15a]"><Play className="h-5 w-5 fill-current" /> Assistir</button>
                <button onClick={onBack} className="rounded-full bg-secondary/80 px-6 py-3 font-semibold outline-hidden focus-visible:ring-4 focus-visible:ring-[#e8c15a]">Voltar</button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="relative grid h-dvh grid-cols-[minmax(8rem,14rem)_minmax(0,1fr)] gap-3 p-3 sm:gap-5 sm:p-6">
          <div className="flex min-h-0 flex-col gap-2">
            <button onClick={() => setView("info")} className="flex w-fit items-center gap-2 rounded-full bg-secondary/80 px-4 py-2 text-sm font-semibold outline-hidden focus-visible:ring-3 focus-visible:ring-ring"><ArrowLeft className="h-5 w-5" /> Voltar</button>
            <nav aria-label="Temporadas" data-nav-col className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
              {seasons.map((x, i) => (
                <button key={x.season} autoFocus={i === season} data-active={i === season} onClick={() => setSeason(i)} onFocus={() => setSeason(i)}
                  className={cn("shrink-0 rounded-lg px-3 py-2.5 text-left text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-[#e8c15a]", i === season ? "bg-gradient-brand font-semibold text-primary-foreground" : "bg-card/70 hover:bg-secondary")}>
                  Temporada {x.season}
                </button>
              ))}
            </nav>
          </div>
          <div className="flex min-h-0 flex-col">
            <h2 className="mb-2 truncate font-display text-lg font-bold sm:text-2xl">{s.name}</h2>
            {info.isPending && <p className="text-sm text-muted-foreground">A carregar episódios…</p>}
            {info.data?.error && <p className="text-sm text-muted-foreground">{info.data.error}</p>}
            {!info.isPending && !info.data?.error && seasons.length === 0 && <p className="text-sm text-muted-foreground">Esta série ainda não tem episódios.</p>}
            <ul aria-label="Episódios" data-nav-col className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pr-1">
              {cur?.episodes.map((e) => (
                <li key={e.id}>
                  <button autoFocus={e.id === last?.id} onClick={() => setPlaying(toChannel(e))} className="grid w-full grid-cols-[6rem_minmax(0,1fr)] gap-3 rounded-xl bg-card/70 p-2 text-left outline-hidden hover:bg-secondary focus-visible:ring-3 focus-visible:ring-[#e8c15a] sm:grid-cols-[9rem_minmax(0,1fr)]">
                    <span className="relative flex aspect-video items-center justify-center overflow-hidden rounded-lg bg-secondary">
                      {e.image ? <img src={e.image} alt="" loading="lazy" className="h-full w-full object-cover" /> : null}
                      <Play className="absolute h-6 w-6 fill-current text-white drop-shadow" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{e.num}. {e.title}</span>
                      {e.id === last?.id && <span className="block text-xs text-primary">Continuar · {Math.floor(last.position / 60)}:{String(Math.floor(last.position % 60)).padStart(2, "0")}</span>}
                      {e.duration && <span className="block text-xs text-muted-foreground">{e.duration}</span>}
                      {e.plot && <span className="mt-1 line-clamp-2 block text-xs text-muted-foreground">{e.plot}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {view === "episodes" && <BackTo onBack={() => setView("info")} />}
      {playing && <Player channel={playing} seriesId={s.id} onClose={() => setPlaying(null)} />}
    </div>
  );
}

function Poster({ src, className }: { src: string; className: string }) {
  const [bad, setBad] = useState(false);
  return (
    <div className={cn("flex items-center justify-center overflow-hidden rounded-lg bg-secondary", className)}>
      {src && !bad ? <img src={src} alt="" loading="lazy" onError={() => setBad(true)} className="h-full w-full object-cover" /> : <Clapperboard className="h-1/3 w-1/3 text-primary" />}
    </div>
  );
}

function Msg({ title, text }: { title: string; text?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-24 text-center">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      {text && <p className="max-w-md text-muted-foreground">{text}</p>}
    </div>
  );
}

/** Gives the episodes list its own Back step, so Back returns to the series info before the list of series. */
function BackTo({ onBack }: { onBack: () => void }) {
  useBackClose(onBack);
  return null;
}
