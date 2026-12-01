import { useEffect, useState } from "react";
import { Maximize2, Tv } from "lucide-react";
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

export function LiveView({ items, epg, onFullscreen }: { items: Channel[]; epg: EpgMap; onFullscreen: (c: Channel) => void }) {
  const [selectedId, setSelectedId] = useState<string>("");
  const now = useNow();
  const selected = items.find((c) => c.id === selectedId) ?? items[0];

  return (
    <div className="flex min-h-0 flex-col-reverse gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <ul aria-label="Canais" data-nav-col className="flex flex-col gap-1 lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto lg:pr-1">
        {items.map((c, i) => {
          const p = nowNext(epg[c.tvgId], now);
          const pct = p.now ? Math.min(100, ((now - p.now.start) / (p.now.stop - p.now.start)) * 100) : 0;
          const active = c.id === selected?.id;
          return (
            <li key={c.id}>
              <button data-active={active} onClick={() => (active ? onFullscreen(c) : setSelectedId(c.id))} onFocus={() => setSelectedId(c.id)} onDoubleClick={() => onFullscreen(c)}
                className={cn("grid w-full grid-cols-[2rem_auto_minmax(0,1fr)] items-center gap-3 rounded-lg px-2 py-2 text-left transition outline-hidden hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring",
                  active ? "bg-gradient-brand text-primary-foreground" : "bg-card/60")}>
                <span className="text-right text-xs opacity-70">{i + 1}</span>
                <Logo c={c} className="h-9 w-12" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{c.name}</p>
                  {p.now ? (
                    <>
                      <p className="truncate text-xs opacity-80">{fmt(p.now.start)} {p.now.title}</p>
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
      <div className="lg:sticky lg:top-5 lg:self-start">
        {selected && <Preview channel={selected} epg={epg} now={now} onFullscreen={onFullscreen} />}
      </div>
    </div>
  );
}

function Preview({ channel, epg, now, onFullscreen }: { channel: Channel; epg: EpgMap; now: number; onFullscreen: (c: Channel) => void }) {
  const list = epg[channel.tvgId] ?? [];
  const p = nowNext(list, now);
  const upcoming = list.filter((e) => e.stop > now).slice(0, 6);
  const pct = p.now ? Math.min(100, ((now - p.now.start) / (p.now.stop - p.now.start)) * 100) : 0;
  return (
    <div className="grid gap-4 rounded-2xl border bg-card p-3">
      <div className="group relative">
        <button onClick={() => onFullscreen(channel)} aria-label="Ver em ecrã inteiro" tabIndex={-1} className="block w-full outline-hidden focus-visible:ring-3 focus-visible:ring-ring rounded-xl">
          <Video key={channel.id} channel={channel} muted controls={false} className="aspect-video w-full rounded-xl" />
        </button>
        <span className="absolute left-3 top-3 rounded-full bg-accent px-2.5 py-0.5 text-xs font-bold text-accent-foreground">AO VIVO</span>
        <button onClick={() => onFullscreen(channel)}
          className="absolute bottom-3 right-3 flex items-center gap-2 rounded-full bg-gradient-brand px-4 py-2 text-sm font-semibold text-primary-foreground shadow-glow outline-hidden focus-visible:ring-3 focus-visible:ring-ring">
          <Maximize2 className="h-4 w-4" /> Ver com som
        </button>
      </div>
      <div className="flex min-w-0 flex-col gap-3 p-1">
        <div className="flex items-center gap-3">
          <Logo c={channel} className="h-12 w-12" />
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold">{channel.name}</p>
            <p className="truncate text-sm text-muted-foreground">{channel.group}</p>
          </div>
        </div>
        {p.now ? (
          <div className="rounded-xl bg-secondary p-3">
            <p className="text-xs uppercase tracking-wide text-primary">Agora · {fmt(p.now.start)} – {fmt(p.now.stop)}</p>
            <p className="mt-1 font-semibold">{p.now.title}</p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background"><div className="h-full bg-gradient-brand" style={{ width: `${pct}%` }} /></div>
          </div>
        ) : (
          <p className="rounded-xl bg-secondary p-3 text-sm text-muted-foreground">Sem guia de programação para este canal.</p>
        )}
        {upcoming.length > 1 && (
          <ol className="space-y-1 overflow-y-auto text-sm lg:max-h-[calc(100vh-30rem)]">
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
