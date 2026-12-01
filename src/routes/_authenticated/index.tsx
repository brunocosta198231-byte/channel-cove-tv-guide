import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Clapperboard, Film, LogOut, RefreshCw, ShieldCheck, Tv } from "lucide-react";
import { useLibrary } from "@/hooks/use-library";
import { useSignOut } from "@/hooks/use-sign-out";
import { getMe, listMembers } from "@/lib/members.functions";
import { nowNext, type Channel } from "@/lib/iptv";
import { readLastChannel, saveLastChannel } from "@/lib/last-channel";
import { Video } from "@/components/iptv/Video";
import { Player } from "@/components/iptv/Player";
import { useSeries } from "@/components/iptv/SeriesBrowser";
import logo from "@/assets/logo.png.asset.json";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Nexa Premium Play" },
      { name: "description", content: "TV ao vivo, filmes e séries numa só aplicação." },
      { property: "og:title", content: "Nexa Premium Play" },
      { property: "og:description", content: "TV ao vivo, filmes e séries numa só aplicação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

const tile =
  "group relative flex flex-col items-center justify-center gap-2 rounded-2xl border border-white/10 bg-tint p-3 text-center font-semibold text-primary-foreground no-underline outline-hidden transition-transform hover:scale-[1.03] focus-visible:scale-[1.05] focus-visible:ring-4 focus-visible:ring-[#e8c15a] cursor-pointer";

function HomePage() {
  const { channels, loading, epg } = useLibrary();
  const me = useQuery({ queryKey: ["me"], queryFn: useServerFn(getMe) });
  const signOut = useSignOut();
  const seriesQ = useSeries();
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const [lastId, setLastId] = useState("");
  const [playing, setPlaying] = useState<Channel | null>(null);
  useEffect(() => setLastId(readLastChannel()), []);

  const live = useMemo(() => channels.filter((c) => c.kind === "live"), [channels]);
  const count = (k: Channel["kind"]) => channels.filter((c) => c.kind === k).length;
  const last = live.find((c) => c.id === lastId) ?? live[0];
  const prog = last ? nowNext(epg[last.tvgId], Date.now()).now : undefined;

  const reload = async () => {
    setRefreshing(true);
    await Promise.all([qc.refetchQueries({ queryKey: ["playlist"] }), qc.refetchQueries({ queryKey: ["epg"] })]);
    setRefreshing(false);
  };

  const stat = (n: number, unit: string) => (loading ? "A carregar…" : `${n.toLocaleString("pt-PT")} ${unit}`);

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-3 overflow-hidden px-4 py-3 sm:gap-5 sm:py-6"
      style={{ background: "radial-gradient(ellipse at top, color-mix(in oklab, var(--primary) 35%, transparent), transparent 60%), radial-gradient(ellipse at bottom right, color-mix(in oklab, var(--brand-cyan) 25%, transparent), transparent 55%)" }}>
      <img src={logo.url} alt="Nexa Premium Play" className="h-10 w-10 rounded-xl shadow-glow sm:h-16 sm:w-16 [@media(max-height:500px)]:h-10 [@media(max-height:500px)]:w-10" />

      <div data-nav-col className="grid w-full max-w-5xl grid-cols-[1.2fr_1fr_1fr_1.6fr] h-[min(62dvh,20rem)] grid-rows-2 gap-2 sm:gap-4">
        <Link to="/tv-ao-vivo" style={{ "--tint": "var(--brand-cyan)" } as CSSProperties} className={`${tile} row-span-2`} autoFocus>
          <Tv className="h-10 w-10 sm:h-16 sm:w-16" strokeWidth={1.5} />
          <span className="text-lg sm:text-2xl">TV Ao Vivo</span>
          <span className="text-xs font-normal opacity-80">{stat(live.length, "canais")}</span>
        </Link>
        <Link to="/filmes" style={{ "--tint": "var(--accent)" } as CSSProperties} className={tile}>
          <Film className="h-8 w-8 sm:h-10 sm:w-10" strokeWidth={1.5} />
          <span className="sm:text-lg">Filmes</span>
          <span className="text-xs font-normal opacity-80">{stat(count("movie"), "filmes")}</span>
        </Link>
        <Link to="/series" style={{ "--tint": "var(--primary)" } as CSSProperties} className={tile}>
          <Clapperboard className="h-8 w-8 sm:h-10 sm:w-10" strokeWidth={1.5} />
          <span className="sm:text-lg">Séries</span>
          <span className="text-xs font-normal opacity-80">{seriesQ.isPending ? "A carregar…" : `${(seriesQ.data?.series.length ?? 0).toLocaleString("pt-PT")} séries`}</span>
        </Link>

        <div className="row-span-2 overflow-hidden rounded-2xl border-2 border-[#d4a73a] bg-black/60 shadow-glow">
          {last ? (
            <button type="button" onClick={() => { saveLastChannel(last.id); setPlaying(last); }} className="flex h-full w-full flex-col text-left outline-hidden focus-visible:ring-4 focus-visible:ring-ring" aria-label={`Ver ${last.name} em ecrã inteiro`}>
              <div className="relative min-h-0 flex-1">
                {!playing && <Video channel={last} muted controls={false} className="absolute inset-0 h-full w-full" />}
              </div>
              <div className="shrink-0 bg-black/70 px-3 py-2">
                <p className="truncate text-sm font-semibold">{last.name}</p>
                <p className="truncate text-xs text-muted-foreground">{prog?.title ?? "Último canal visto"}</p>
              </div>
            </button>
          ) : (
            <div className="flex h-full items-center justify-center p-4 text-center text-sm text-muted-foreground">
              {loading ? "A carregar…" : "O último canal que vires aparece aqui."}
            </div>
          )}
        </div>

        {me.data?.isAdmin ? <MembersTile /> : <div />}
        <button type="button" onClick={() => void reload()} disabled={refreshing} style={{ "--tint": "var(--brand-cyan)" } as CSSProperties} className={tile}>
          <RefreshCw className={`h-8 w-8 sm:h-10 sm:w-10 ${refreshing ? "animate-spin" : ""}`} strokeWidth={1.5} />
          <span className="sm:text-lg">{refreshing ? "A atualizar…" : "Recarregar"}</span>
        </button>
      </div>

      <div className="flex w-full max-w-5xl items-center justify-between gap-3">
        <p className="min-w-0 truncate text-sm text-muted-foreground">
          Sessão iniciada como: <span className="font-semibold text-foreground">{me.data?.email}</span>
        </p>
        <div className="flex shrink-0 gap-3">
          <IconBtn label="Recarregar lista" onClick={() => void reload()}><RefreshCw className="h-5 w-5" /></IconBtn>
          <IconBtn label="Sair" onClick={() => void signOut()}><LogOut className="h-5 w-5" /></IconBtn>
        </div>
      </div>

      {playing && (
        <Player channel={playing} list={live.filter((c) => c.group === playing.group)}
          onChange={(c) => { setPlaying(c); setLastId(c.id); saveLastChannel(c.id); }}
          onClose={() => setPlaying(null)} />
      )}
    </div>
  );
}

function MembersTile() {
  const members = useQuery({ queryKey: ["members"], queryFn: useServerFn(listMembers), refetchInterval: 60000 });
  const pending = members.data?.filter((m) => m.status === "pending").length ?? 0;
  return (
    <Link to="/admin" style={{ "--tint": "var(--primary)" } as CSSProperties} className={tile}>
      <ShieldCheck className="h-8 w-8 sm:h-10 sm:w-10" strokeWidth={1.5} />
      <span className="sm:text-lg">Membros</span>
      {pending > 0 && <span className="absolute right-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-accent px-1.5 text-xs font-bold text-accent-foreground">{pending}</span>}
    </Link>
  );
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick}
      className="flex h-11 w-14 items-center justify-center rounded-xl bg-primary/80 text-primary-foreground outline-hidden hover:bg-primary focus-visible:ring-4 focus-visible:ring-ring">
      {children}
    </button>
  );
}
