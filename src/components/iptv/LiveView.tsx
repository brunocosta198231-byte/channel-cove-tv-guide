import { useEffect, useState } from "react";
import { Tv } from "lucide-react";
import { nowNext, type Channel, type EpgMap } from "@/lib/iptv";
import { Video } from "./Video";
import { cn } from "@/lib/utils";

const fmt = (t: number) => new Date(t).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function LiveView({ items, epg, title, focusId, paused, onFullscreen }: { items: Channel[]; epg: EpgMap; title: string; focusId?: string | undefined; paused?: boolean | undefined; onFullscreen: (c: Channel) => void }) {
  const [selectedId, setSelectedId] = useState<string>("");
  const now = useNow();
  const [previewId, setPreviewId] = useState<string>("");
  useEffect(() => { if (focusId) { setSelectedId(focusId); setPreviewId(focusId); } }, [focusId]);
  const selected = items.find((c) => c.id === selectedId) ?? items.find((c) => c.id === focusId) ?? items[0];
  const previewed = items.find((c) => c.id === previewId);

  return (
    <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-2 lg:gap-3">
      <div className="flex min-h-0 flex-col">
      <h2 className="mb-1 truncate px-1 text-xs font-semibold text-muted-foreground lg:text-sm">{title}</h2>
      <ul aria-label="Canais" data-nav-col className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-1">
        {items.map((c, i) => {
          const p = nowNext(epg[c.tvgId], now);
          const pct = p.now ? Math.min(100, ((now - p.now.start) / (p.now.stop - p.now.start)) * 100) : 0;
          const active = c.id === selected?.id;
          const live = c.id === previewed?.id;
          return (
            <li key={c.id}>
              <button data-active={active} onClick={() => { setSelectedId(c.id); if (live) onFullscreen(c); else setPreviewId(c.id); }} onFocus={() => setSelectedId(c.id)}
                className={cn("grid w-full grid-cols-[1.5rem_auto_minmax(0,1fr)] items-center gap-2 rounded-md px-1.5 py-1 lg:grid-cols-[2rem_auto_minmax(0,1fr)] lg:gap-3 lg:px-2 lg:py-1.5 text-left transition outline-hidden hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring",
                  live ? "bg-gradient-brand text-primary-foreground" : active ? "bg-secondary ring-2 ring-[#e8c15a]" : "hover:bg-card/60")}>
                <span className="text-right text-xs opacity-70">{i + 1}</span>
                <Logo c={c} className="h-7 w-9 lg:h-9 lg:w-12" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold lg:text-sm">{c.name}</p>
                  {p.now ? (
                    <>
                      <p className="truncate text-[10px] opacity-80 lg:text-xs">{fmt(p.now.start)} {p.now.title}</p>
                      <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-background/40"><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>
                    </>
                  ) : (
                    <p className="truncate text-xs opacity-60">Sem informação</p>
                  )}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      </div>
      <div className="min-h-0 overflow-y-auto">
        {previewed ? <Preview channel={previewed} epg={epg} now={now} paused={paused} onFullscreen={onFullscreen} /> : (
          <div className="grid gap-2 rounded-xl border bg-card p-2 lg:p-3">
            <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-black/60 text-center text-xs text-muted-foreground lg:text-sm">Carrega num canal para ver aqui</div>
            <p className="px-1 font-display text-sm font-bold lg:text-xl">Nome do Canal</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Preview({ channel, epg, now, paused, onFullscreen }: { channel: Channel; epg: EpgMap; now: number; paused?: boolean | undefined; onFullscreen: (c: Channel) => void }) {
  const list = epg[channel.tvgId] ?? [];
  const p = nowNext(list, now);
  const upcoming = list.filter((e) => e.stop > now).slice(0, 6);
  const pct = p.now ? Math.min(100, ((now - p.now.start) / (p.now.stop - p.now.start)) * 100) : 0;
  return (
    <div className="grid gap-2 rounded-xl border bg-card p-2 lg:gap-4 lg:p-3">
      <div className="group relative">
        {paused ? (
          <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-secondary/40">
            <Logo c={channel} className="h-16 w-24" />
          </div>
        ) : (
          <button onClick={() => onFullscreen(channel)} aria-label="Ver em ecrã inteiro" className="block w-full outline-hidden focus-visible:ring-3 focus-visible:ring-ring rounded-xl">
            <Video key={channel.id} channel={channel} controls={false} className="aspect-video w-full rounded-xl" />
          </button>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">AO VIVO</span>
      </div>
      <div className="flex min-w-0 flex-col gap-2 p-0.5 lg:gap-3 lg:p-1">
        <div className="flex items-center gap-3">
          <Logo c={channel} className="h-9 w-9 lg:h-12 lg:w-12" />
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold lg:text-xl">{channel.name}</p>
            <p className="truncate text-sm text-muted-foreground">{channel.group}</p>
          </div>
        </div>
        {p.now ? (
          <div className="rounded-lg bg-secondary p-2 text-xs lg:p-3 lg:text-base">
            <p className="text-xs uppercase tracking-wide text-primary">Agora · {fmt(p.now.start)} – {fmt(p.now.stop)}</p>
            <p className="mt-1 font-semibold">{p.now.title}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background"><div className="h-full bg-gradient-brand" style={{ width: `${pct}%` }} /></div>
          </div>
        ) : (
          <p className="rounded-xl bg-secondary p-3 text-sm text-muted-foreground">Sem guia de programação para este canal.</p>
        )}
        {upcoming.length > 1 && (
          <ol className="space-y-0.5 text-xs lg:text-sm">
            {upcoming.slice(1).map((e) => (
              <li key={e.start} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-2 rounded-lg px-2 py-1.5 hover:bg-secondary">
                <span className="text-muted-foreground">{fmt(e.start)}</span>
                <span className="truncate">{e.title}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function Logo({ c, className }: { c: Channel; className: string }) {
  const [bad, setBad] = useState(false);
  return (
    <div className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary", className)}>
      {c.logo && !bad ? <img src={c.logo} alt="" loading="lazy" onError={() => setBad(true)} className="h-full w-full object-contain p-1" /> : <Tv className="h-1/2 w-1/2 text-primary" />}
    </div>
  );
}
