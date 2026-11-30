import { useEffect, useMemo, useState } from "react";
import { Maximize2, List, CalendarRange, Tv } from "lucide-react";
import { nowNext, type Channel, type EpgMap } from "@/lib/iptv";
import { Video } from "./Video";
import { cn } from "@/lib/utils";

const fmt = (t: number) => new Date(t).toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
const HOUR_PX = 280;
const HOURS = 4;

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
  const [view, setView] = useState<"list" | "grid">("list");
  const now = useNow();
  const selected = items.find((c) => c.id === selectedId) ?? items[0];

  return (
    <div className="flex flex-col gap-4">
      {selected && <Preview channel={selected} epg={epg} now={now} onFullscreen={onFullscreen} />}

      <div className="flex items-center gap-2">
        <h3 className="font-display text-lg font-semibold">Guia TV</h3>
        <div className="ml-auto flex rounded-full bg-card p-1">
          {([["list", "Lista", List], ["grid", "Grelha", CalendarRange]] as const).map(([v, label, Icon]) => (
            <button key={v} onClick={() => setView(v)} aria-pressed={view === v}
              className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                view === v ? "bg-gradient-brand font-semibold text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </div>
      </div>

      {view === "list" ? (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((c) => {
            const p = nowNext(epg[c.tvgId], now);
            const pct = p.now ? Math.min(100, ((now - p.now.start) / (p.now.stop - p.now.start)) * 100) : 0;
            const active = c.id === selected?.id;
            return (
              <li key={c.id}>
                <button onClick={() => setSelectedId(c.id)} onDoubleClick={() => onFullscreen(c)}
                  className={cn("grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border bg-card p-3 text-left transition outline-hidden hover:border-primary focus-visible:ring-3 focus-visible:ring-ring",
                    active && "border-primary shadow-glow")}>
                  <Logo c={c} className="h-12 w-12" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{c.name}</p>
                    {p.now ? (
                      <>
                        <p className="truncate text-xs text-foreground/80"><span className="text-primary">{fmt(p.now.start)}</span> {p.now.title}</p>
                        <div className="mt-1 h-1 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-gradient-brand" style={{ width: `${pct}%` }} /></div>
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground">Sem guia disponível</p>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <Grid items={items} epg={epg} now={now} selectedId={selected?.id ?? ""} onSelect={setSelectedId} />
      )}
    </div>
  );
}

function Preview({ channel, epg, now, onFullscreen }: { channel: Channel; epg: EpgMap; now: number; onFullscreen: (c: Channel) => void }) {
  const list = epg[channel.tvgId] ?? [];
  const p = nowNext(list, now);
  const upcoming = list.filter((e) => e.stop > now).slice(0, 6);
  const pct = p.now ? Math.min(100, ((now - p.now.start) / (p.now.stop - p.now.start)) * 100) : 0;
  return (
    <div className="grid gap-4 rounded-2xl border bg-card p-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="group relative">
        <button onClick={() => onFullscreen(channel)} aria-label="Ver em ecrã inteiro" className="block w-full outline-hidden focus-visible:ring-3 focus-visible:ring-ring rounded-xl">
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
          <ol className="space-y-1 overflow-y-auto text-sm lg:max-h-48">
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

function Grid({ items, epg, now, selectedId, onSelect }: { items: Channel[]; epg: EpgMap; now: number; selectedId: string; onSelect: (id: string) => void }) {
  const start = useMemo(() => Math.floor(now / 1800000) * 1800000, [now]);
  const end = start + HOURS * 3600000;
  const px = (t: number) => ((t - start) / 3600000) * HOUR_PX;
  const slots = Array.from({ length: HOURS * 2 }, (_, i) => start + i * 1800000);
  const width = HOURS * HOUR_PX;

  return (
    <div className="overflow-x-auto rounded-2xl border bg-card">
      <div className="relative" style={{ width: width + 176 }}>
        <div className="sticky top-0 z-10 flex border-b bg-card">
          <div className="sticky left-0 z-20 w-44 shrink-0 bg-card" />
          {slots.map((s) => (
            <div key={s} className="shrink-0 border-l px-2 py-2 text-xs text-muted-foreground" style={{ width: HOUR_PX / 2 }}>{fmt(s)}</div>
          ))}
        </div>
        <div className="pointer-events-none absolute bottom-0 top-0 z-10 w-0.5 bg-accent" style={{ left: 176 + px(now) }} />
        {items.map((c) => {
          const progs = (epg[c.tvgId] ?? []).filter((e) => e.stop > start && e.start < end);
          return (
            <div key={c.id} className={cn("flex border-b last:border-b-0", c.id === selectedId && "bg-secondary/50")}>
              <button onClick={() => onSelect(c.id)}
                className="sticky left-0 z-10 flex w-44 shrink-0 items-center gap-2 border-r bg-card px-2 py-2 text-left text-sm outline-hidden hover:text-primary focus-visible:ring-3 focus-visible:ring-ring">
                <Logo c={c} className="h-8 w-8" />
                <span className="truncate">{c.name}</span>
              </button>
              <div className="relative h-14" style={{ width }}>
                {progs.length === 0 && <span className="absolute inset-y-0 left-3 flex items-center text-xs text-muted-foreground">Sem guia</span>}
                {progs.map((e) => {
                  const live = e.start <= now && e.stop > now;
                  const left = Math.max(0, px(e.start));
                  const w = Math.min(width, px(e.stop)) - left;
                  return (
                    <button key={e.start} onClick={() => onSelect(c.id)} title={`${fmt(e.start)} ${e.title}`}
                      className={cn("absolute inset-y-1 overflow-hidden rounded-md px-2 text-left text-xs outline-hidden focus-visible:ring-3 focus-visible:ring-ring",
                        live ? "bg-gradient-brand font-semibold text-primary-foreground" : "bg-secondary hover:bg-muted")}
                      style={{ left: left + 2, width: Math.max(0, w - 4) }}>
                      <span className="block truncate">{e.title}</span>
                      <span className="block truncate opacity-70">{fmt(e.start)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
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
