import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Maximize, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import type { Channel } from "@/lib/iptv";
import { Video } from "./Video";

const btn = "pointer-events-auto flex items-center gap-1.5 rounded-full bg-secondary/90 px-4 py-3 text-sm font-semibold outline-hidden hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring";

/** Full-screen player. VOD gets seek buttons; live gets previous/next channel within `list`. */
export function Player({ channel, list, groups, group, onGroup, onChange, onClose }: { channel: Channel; list?: Channel[] | undefined; groups?: [string, Channel[]][] | undefined; group?: string | undefined; onGroup?: ((g: string) => void) | undefined; onChange?: ((c: Channel) => void) | undefined; onClose: () => void }) {
  // Live overlay: 0 hidden, 1 channels, 2 categories + channels. focus: which column the arrows move in.
  const [panel, setPanel] = useState<0 | 1 | 2>(0);
  const [col, setCol] = useState<"ch" | "cat">("ch");
  const [chSel, setChSel] = useState(0);
  const [catSel, setCatSel] = useState(0);
  const [catList, setCatList] = useState<Channel[] | undefined>(list);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ref = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const live = channel.kind === "live";
  const [show, setShow] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wake = useCallback(() => {
    setShow(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShow(false), 3500);
  }, []);
  useEffect(() => { wake(); return () => clearTimeout(timer.current); }, [wake, channel.id]);
  const fullscreen = () => { if (!document.fullscreenElement) void ref.current?.requestFullscreen?.().catch(() => {}); };
  const idx = list ? list.findIndex((c) => c.id === channel.id) : -1;

  const seek = (s: number) => { const v = video.current; if (v) v.currentTime = Math.max(0, v.currentTime + s); };
  const toggle = () => { const v = video.current; if (v) void (v.paused ? v.play() : v.pause()); };
  const zap = (d: number) => { if (list && list.length && onChange) { const n = list[(idx + d + list.length) % list.length]; if (n) onChange(n); } };
  const close = () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); onClose(); };

  useEffect(() => {
    if (!document.fullscreenElement) ref.current?.requestFullscreen?.().catch(() => {});
    const onFs = () => { if (!document.fullscreenElement) onClose(); };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, [onClose]);

  const chList = catList ?? list ?? [];
  const keepPanel = () => { clearTimeout(panelTimer.current); panelTimer.current = setTimeout(() => setPanel(0), 8000); };
  useEffect(() => () => clearTimeout(panelTimer.current), []);
  useEffect(() => { panelRef.current?.querySelector(`[data-sel="true"]`)?.scrollIntoView({ block: "nearest" }); }, [chSel, catSel, panel, col]);
  const openPanel = (lvl: 1 | 2) => {
    if (lvl === 1 || panel === 0) { setCatList(list); setChSel(Math.max(0, idx)); setCol("ch"); }
    if (lvl === 2) { setCatSel(Math.max(0, groups?.findIndex(([g]) => g === group) ?? 0)); setCol("cat"); }
    setPanel(lvl); keepPanel();
  };
  const pickCat = (i: number) => { const g = groups?.[i]; if (!g) return; setCatSel(i); setCatList(g[1]); setChSel(0); };
  const pickChannel = (i: number) => {
    const c = chList[i]; if (!c) return;
    const g = groups?.[catSel];
    if (panel === 2 && g && g[0] !== group) onGroup?.(g[0]);
    onChange?.(c); setPanel(0);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      wake();
      if (live && list && onChange) {
        if (panel === 0 && k === "ArrowLeft") { e.preventDefault(); e.stopImmediatePropagation(); openPanel(1); return; }
        if (panel === 0 && (k === "ArrowUp" || k === "ArrowDown")) { e.preventDefault(); e.stopImmediatePropagation(); zap(k === "ArrowUp" ? -1 : 1); return; }
        if (panel > 0) {
          e.preventDefault(); e.stopImmediatePropagation(); keepPanel();
          if (k === "Escape" || k === "GoBack" || k === "BrowserBack") { setPanel(0); return; }
          if (k === "ArrowLeft") { if (panel === 1 && groups) openPanel(2); else if (panel === 2) setCol("cat"); return; }
          if (k === "ArrowRight") { if (panel === 2 && col === "cat") setCol("ch"); else setPanel(0); return; }
          const d = k === "ArrowDown" ? 1 : k === "ArrowUp" ? -1 : 0;
          if (d) {
            if (col === "cat" && groups) pickCat(Math.min(groups.length - 1, Math.max(0, catSel + d)));
            else setChSel((i) => Math.min(chList.length - 1, Math.max(0, i + d)));
            return;
          }
          if (k === "Enter" || k === " ") { if (col === "cat") setCol("ch"); else pickChannel(chSel); }
          return;
        }
      }
      if (k === "Escape" || k === "GoBack" || k === "BrowserBack") { e.preventDefault(); close(); }
      else if (k === "MediaRewind") seek(-10);
      else if (k === "MediaFastForward") seek(10);
      else if (k === "MediaPlayPause") toggle();
      else if (k === "ChannelUp" || k === "MediaTrackNext") zap(1);
      else if (k === "ChannelDown" || k === "MediaTrackPrevious") zap(-1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  return (
    <div ref={ref} onPointerMove={wake} onPointerDown={wake} className={"fixed inset-0 z-50 flex flex-col bg-black" + (show ? "" : " cursor-none")}>
      <Video key={channel.id} channel={channel} videoRef={video} controls={!live && show} className="absolute inset-0 h-full w-full" />
      <div className={"pointer-events-none relative flex items-center gap-3 bg-linear-to-b from-black/80 to-transparent p-4 transition-opacity duration-300 " + (show ? "opacity-100" : "opacity-0 [&_*]:pointer-events-none!")}>
        <button onClick={close} aria-label="Voltar" className={btn}><ArrowLeft className="h-5 w-5" /> Voltar</button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold">{channel.name}</p>
          <p className="truncate text-sm text-muted-foreground">{channel.group}</p>
        </div>
        <button onClick={fullscreen} aria-label="Ecrã inteiro" className={btn}><Maximize className="h-5 w-5" /></button>
      </div>
      <div className={"pointer-events-none relative mt-auto flex flex-wrap items-center justify-center gap-3 bg-linear-to-t from-black/80 to-transparent p-4 pb-16 transition-opacity duration-300 " + (show ? "opacity-100" : "opacity-0 [&_*]:pointer-events-none!")}>
        {live ? (
          list && list.length > 1 && (
            <>
              <button onClick={() => zap(-1)} className={btn}><ChevronLeft className="h-5 w-5" /> Canal anterior</button>
              <button onClick={() => zap(1)} className={btn}>Canal seguinte <ChevronRight className="h-5 w-5" /></button>
            </>
          )
        ) : (
          <>
            <button onClick={() => seek(-30)} className={btn}><RotateCcw className="h-5 w-5" /> 30s</button>
            <button onClick={() => seek(-10)} className={btn}><RotateCcw className="h-5 w-5" /> 10s</button>
            <button onClick={toggle} aria-label="Reproduzir ou pausar" className={btn}><Play className="h-5 w-5" /><Pause className="h-5 w-5" /></button>
            <button onClick={() => seek(10)} className={btn}>10s <RotateCw className="h-5 w-5" /></button>
            <button onClick={() => seek(30)} className={btn}>30s <RotateCw className="h-5 w-5" /></button>
          </>
        )}
      </div>
      {panel > 0 && (
        <div ref={panelRef} className="absolute inset-y-0 left-0 z-10 flex max-w-[90vw] bg-black/55 backdrop-blur-sm">
          {panel === 2 && groups && (
            <ul aria-label="Categorias" className="w-56 overflow-y-auto border-r border-white/10 py-4">
              {groups.map(([g], i) => (
                <li key={g}><button data-sel={i === catSel} onClick={() => { pickCat(i); setCol("ch"); keepPanel(); }}
                  className={"block w-full truncate px-4 py-2 text-left text-sm " + (i === catSel ? (col === "cat" ? "bg-white text-black font-semibold" : "bg-white/20 font-semibold") : "text-white/85 hover:bg-white/10")}>{g}</button></li>
              ))}
            </ul>
          )}
          <div className="flex w-80 flex-col">
            <p className="truncate px-4 pt-4 pb-2 text-sm font-semibold text-primary">{panel === 2 ? groups?.[catSel]?.[0] : group}</p>
            <ul aria-label="Canais da categoria" className="flex-1 overflow-y-auto pb-4">
              {chList.map((c, i) => (
                <li key={c.id}><button data-sel={i === chSel} onClick={() => pickChannel(i)}
                  className={"flex w-full items-center gap-3 px-4 py-2 text-left text-sm " + (i === chSel && col === "ch" ? "bg-white text-black" : c.id === channel.id ? "bg-white/15" : "text-white/90 hover:bg-white/10")}>
                  <span className="w-6 text-right text-xs opacity-70">{i + 1}</span>
                  {c.logo ? <img src={c.logo} alt="" loading="lazy" className="h-7 w-10 shrink-0 object-contain" /> : <span className="h-7 w-10 shrink-0" />}
                  <span className="min-w-0 truncate font-medium">{c.name}</span>
                </button></li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {live && list && list.length > 1 && panel === 0 && show && (
        <button onClick={() => openPanel(1)} className={btn + " absolute left-4 top-1/2 -translate-y-1/2"} aria-label="Lista de canais"><ChevronLeft className="h-5 w-5" /></button>
      )}
    </div>
  );
}
