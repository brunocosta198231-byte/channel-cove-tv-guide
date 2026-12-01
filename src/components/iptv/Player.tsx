import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Maximize, ChevronLeft, ChevronRight, Pause, Play, Rewind, FastForward, AudioLines, Subtitles, Check, X, RotateCcw, RotateCw } from "lucide-react";
import type { Channel } from "@/lib/iptv";
import { playableUrl, Video } from "./Video";
import { ResumeChoice } from "./ResumeChoice";
import { registerNativeWatch, saveWatch, useWatchProgress, watchKey } from "@/lib/watch-progress";
import { useBackClose } from "@/hooks/use-back-close";
import { setActivity } from "@/lib/presence";

const activityOf = (c: Channel, seriesId?: string) => c.kind === "live" ? "live" as const : seriesId || c.kind === "series" ? "series" as const : "movie" as const;

const fmtTime = (s: number) => { const n = Math.max(0, Math.floor(s)); const h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), x = n % 60; return (h ? `${h}:${String(m).padStart(2, "0")}` : String(m)) + ":" + String(x).padStart(2, "0"); };
/** Portuguese first: language code pt/por (pt-PT, pt-BR) or a label naming Portuguese. */
export const isPortuguese = (t: { language?: string; label?: string }) =>
  /^(pt|por)(\b|-|_)/i.test(t.language ?? "") || /portugu|^pt(\b|-)|\bpt-(pt|br)\b/i.test(t.label ?? "");
const btn = "pointer-events-auto flex items-center gap-1.5 rounded-full bg-secondary/90 px-4 py-3 text-sm font-semibold outline-hidden hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring";
const pill = "pointer-events-auto flex items-center gap-2 rounded-full bg-secondary/90 px-5 py-2.5 text-base font-semibold outline-hidden hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:scale-105 transition-transform";
const round = "pointer-events-auto relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full outline-hidden hover:bg-white/10 focus-visible:bg-white/20 focus-visible:ring-3 focus-visible:ring-ring";

/** Full-screen player. VOD gets seek buttons; live gets previous/next channel within `list`. */
type PlayerProps = { seriesId?: string; startPosition?: number; channel: Channel; list?: Channel[] | undefined; groups?: [string, Channel[]][] | undefined; group?: string | undefined; onGroup?: ((g: string) => void) | undefined; onChange?: ((c: Channel) => void) | undefined; onClose: () => void };

type AndroidWindow = Window & { NexaNativePlayer?: { postMessage: (message: string) => void } };
const nativeBridge = () => (typeof window === "undefined" ? undefined : (window as AndroidWindow).NexaNativePlayer);

/** Live always uses the in-app player (zapping + channel panel). Movies/episodes use the Android ExoPlayer when the app has it:
 *  browsers cannot decode AC3/EAC3 audio or MKV embedded subtitles. */
export function Player(props: PlayerProps) {
  const progress = useWatchProgress();
  const saved = progress.find((e) => e.key === watchKey(props.channel));
  const [start, setStart] = useState<number | null>(() => props.channel.kind !== "live" && saved ? null : 0);
  if (start === null && saved) return <ResumeChoice name={props.channel.name} position={saved.position} onClose={props.onClose} onChoose={(position) => { if (position === 0) saveWatch(props.channel, 0, 0, props.seriesId); setStart(position); }} />;
  return <Playback {...props} startPosition={start ?? 0} />;
}

function Playback(props: PlayerProps) {
  const { channel, onClose } = props;
  const native = channel.kind !== "live" && !!nativeBridge();
  useEffect(() => {
    if (!native) return;
    registerNativeWatch(channel, props.seriesId ?? "");
    setActivity(activityOf(channel, props.seriesId), channel.name);
    nativeBridge()?.postMessage(JSON.stringify({ progressKey: watchKey(channel), startPosition: props.startPosition ?? 0, url: new URL(playableUrl(channel) + "&direct=1", window.location.origin).href, live: false, title: channel.name }));
    onClose();
  }, [native, channel, onClose, props.seriesId, props.startPosition]);
  return native ? null : <WebPlayer {...props} />;
}

function WebPlayer({ channel, list, groups, group, onGroup, onChange, onClose, startPosition = 0, seriesId = "" }: PlayerProps) {
  // Live overlay: 0 hidden, 1 channels, 2 categories + channels. focus: which column the arrows move in.
  useBackClose(onClose);
  useEffect(() => { setActivity(activityOf(channel, seriesId), channel.name); }, [channel, seriesId]);
  useEffect(() => () => setActivity("app"), []);
  const [panel, setPanel] = useState<0 | 1 | 2>(0);
  const [col, setCol] = useState<"ch" | "cat">("ch");
  const [chSel, setChSel] = useState(0);
  const [catSel, setCatSel] = useState(0);
  const [catList, setCatList] = useState<Channel[] | undefined>(list);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const video = useRef<HTMLVideoElement | null>(null);
  const live = channel.kind === "live";
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [paused, setPaused] = useState(false);
  const [menu, setMenu] = useState<"" | "audio" | "subs">("");
  const [tracks, setTracks] = useState<{ audio: { label: string; on: boolean }[]; subs: { label: string; on: boolean }[] }>({ audio: [], subs: [] });
  const playBtn = useRef<HTMLButtonElement>(null);
  const autoSub = useRef(false);
  const [show, setShow] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const holdTick = useRef<ReturnType<typeof setInterval>>(undefined);
  const heldRef = useRef(false);
  const wake = useCallback(() => {
    setShow(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setShow(false), 3500);
  }, []);
  useEffect(() => { wake(); return () => clearTimeout(timer.current); }, [wake, channel.id]);
  const fullscreen = () => { if (!document.fullscreenElement) void ref.current?.requestFullscreen?.().catch(() => {}); };
  const idx = list ? list.findIndex((c) => c.id === channel.id) : -1;

  const seek = (s: number) => { const v = video.current; if (v) v.currentTime = Math.max(0, v.currentTime + s); };
  // Tap = one 2-minute jump; holding the button scrolls continuously, one second at a time.
  const stopHold = () => {
    clearTimeout(holdTimer.current); clearInterval(holdTick.current);
    holdTimer.current = undefined; holdTick.current = undefined;
  };
  const startHold = (dir: 1 | -1) => {
    stopHold();
    holdTimer.current = setTimeout(() => {
      heldRef.current = true;
      holdTick.current = setInterval(() => seek(dir), 60);
    }, 450);
  };
  const tapSeek = (s: number) => { if (heldRef.current) { heldRef.current = false; return; } seek(s); };
  const holdProps = (dir: 1 | -1) => ({
    onPointerDown: () => startHold(dir),
    onPointerUp: stopHold,
    onPointerLeave: stopHold,
    onPointerCancel: stopHold,
    onBlur: stopHold,
    onKeyDown: (e: { key: string; repeat: boolean }) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) startHold(dir); },
    onKeyUp: (e: { key: string }) => { if (e.key === "Enter" || e.key === " ") stopHold(); },
  });
  useEffect(() => stopHold, []);
  const readTracks = () => {
    const v = video.current as (HTMLVideoElement & { audioTracks?: ArrayLike<{ label: string; language: string; enabled: boolean }> }) | null;
    if (!v) return;
    const audio = v.audioTracks ? Array.from(v.audioTracks).map((a, i) => ({ label: a.label || a.language || `Faixa ${i + 1}`, on: a.enabled })) : [];
    const subs = v.textTracks ? Array.from(v.textTracks).filter((x) => x.kind === "subtitles" || x.kind === "captions").map((x, i) => ({ label: x.label || x.language || `Legenda ${i + 1}`, on: x.mode === "showing" })) : [];
    // Turn subtitles on by default (first track) when the file has them and none is showing.
    const tt = v.textTracks ? Array.from(v.textTracks).filter((x) => x.kind === "subtitles" || x.kind === "captions") : [];
    if (!autoSub.current && tt.length && !tt.some((x) => x.mode === "showing")) {
      autoSub.current = true;
      const pick = Math.max(0, tt.findIndex(isPortuguese));
      const selected = tt[pick]; if (selected) selected.mode = "showing"; const sub = subs[pick]; if (sub) sub.on = true;
    }
    setTracks({ audio, subs });
  };
  const pickAudio = (i: number) => {
    const v = video.current as (HTMLVideoElement & { audioTracks?: ArrayLike<{ enabled: boolean }> }) | null;
    if (v?.audioTracks) Array.from(v.audioTracks).forEach((a, j) => { a.enabled = j === i; });
    readTracks(); setMenu("");
  };
  const pickSub = (i: number) => {
    const v = video.current; if (!v) return;
    Array.from(v.textTracks ?? []).filter((x) => x.kind === "subtitles" || x.kind === "captions").forEach((x, j) => { x.mode = j === i ? "showing" : "disabled"; });
    readTracks(); setMenu("");
  };
  useEffect(() => {
    const v = video.current; if (!v || live) return;
    let position = startPosition, duration = 0, lastSave = 0;
    const persist = () => saveWatch(channel, position, duration, seriesId);
    const restore = () => { if (startPosition > 0) v.currentTime = Number.isFinite(v.duration) ? Math.min(startPosition, v.duration) : startPosition; };
    const upd = () => {
      position = v.currentTime; duration = Number.isFinite(v.duration) ? v.duration : 0;
      setT(position); setDur(duration); setPaused(v.paused);
      if (Date.now() - lastSave >= 5000) { persist(); lastSave = Date.now(); }
    };
    v.addEventListener("loadedmetadata", restore);
    v.addEventListener("pause", persist);
    const ended = () => { position = 0; persist(); };
    v.addEventListener("ended", ended);
    const ev = ["timeupdate", "durationchange", "play", "pause", "loadedmetadata"];
    ev.forEach((e) => v.addEventListener(e, upd));
    v.addEventListener("loadedmetadata", readTracks);
    const off: (() => void)[] = [() => { ev.forEach((e) => v.removeEventListener(e, upd)); v.removeEventListener("loadedmetadata", readTracks); }];
    const tl = v.textTracks as unknown as EventTarget | null;
    if (tl && typeof tl.addEventListener === "function") {
      tl.addEventListener("addtrack", readTracks);
      off.push(() => tl.removeEventListener("addtrack", readTracks));
    }
    return () => { persist(); v.removeEventListener("loadedmetadata", restore); v.removeEventListener("pause", persist); v.removeEventListener("ended", ended); off.forEach((f) => f()); };
  }, [channel, live, startPosition, seriesId]);
  const toggle = () => { const v = video.current; if (v) void (v.paused ? v.play() : v.pause()); };
  const zap = (d: number) => { if (list && list.length && onChange) { const n = list[(idx + d + list.length) % list.length]; if (n) onChange(n); } };
  const close = () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); onClose(); };

  useEffect(() => {
    if (!document.fullscreenElement) ref.current?.requestFullscreen?.().catch(() => {});
    const onFs = () => { if (!document.fullscreenElement) closeRef.current(); };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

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
      const wasHidden = !show;
      wake();
      if (!live && !menu && (k === "ArrowLeft" || k === "ArrowRight")) {
        e.preventDefault(); e.stopImmediatePropagation(); seek(k === "ArrowLeft" ? -15 : 15); return;
      }
      if (!live && wasHidden && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", " "].includes(k)) {
        e.preventDefault(); e.stopImmediatePropagation(); setTimeout(() => playBtn.current?.focus(), 0); return;
      }
      if (!live && menu && (k === "Escape" || k === "GoBack" || k === "BrowserBack")) { e.preventDefault(); e.stopImmediatePropagation(); setMenu(""); return; }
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
      else if (k === "MediaRewind") seek(e.repeat ? -1 : -120);
      else if (k === "MediaFastForward") seek(e.repeat ? 1 : 120);
      else if (k === "MediaPlayPause") toggle();
      else if (k === "ChannelUp" || k === "MediaTrackNext") zap(1);
      else if (k === "ChannelDown" || k === "MediaTrackPrevious") zap(-1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  });

  return (
    <div ref={ref} data-nav-trap onPointerMove={wake} onPointerDown={wake} className={"fixed inset-0 z-50 flex flex-col bg-player" + (show ? "" : " cursor-none")}>
      <Video channel={channel} videoRef={video} controls={false} className="absolute inset-0 h-full w-full" />
      <div className={(live ? "" : "hidden ") + "pointer-events-none relative flex items-center gap-3 bg-linear-to-b from-black/80 to-transparent p-4 transition-opacity duration-300 " + (show ? "opacity-100" : "opacity-0 [&_*]:pointer-events-none!")}>
        <button onClick={close} aria-label="Voltar" className={btn}><ArrowLeft className="h-5 w-5" /> Voltar</button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold">{channel.name}</p>
          <p className="truncate text-sm text-muted-foreground">{channel.group}</p>
        </div>
        <button onClick={fullscreen} aria-label="Ecrã inteiro" className={btn}><Maximize className="h-5 w-5" /></button>
      </div>
      <div className={"pointer-events-none relative mt-auto flex flex-wrap items-center justify-center gap-3 bg-linear-to-t from-black/90 via-black/60 to-transparent p-4 " + (live ? "pb-16" : "pb-6 pt-24") + " transition-opacity duration-300 " + (show ? "opacity-100" : "opacity-0 [&_*]:pointer-events-none!")}>
        {live ? (
          list && list.length > 1 && (
            <>
              <button onClick={() => zap(-1)} className={btn}><ChevronLeft className="h-5 w-5" /> Canal anterior</button>
              <button onClick={() => zap(1)} className={btn}>Canal seguinte <ChevronRight className="h-5 w-5" /></button>
            </>
          )
        ) : (
          <div className="pointer-events-auto flex w-full flex-col gap-4 px-2 sm:px-6">
            <p className="truncate font-display text-xl font-semibold sm:text-2xl">{channel.name}</p>
            <div className="relative flex flex-wrap items-center gap-3">
              <button ref={playBtn} onClick={toggle} aria-label={paused ? "Reproduzir" : "Pausar"} className={pill + " bg-primary text-primary-foreground"}>{paused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4 fill-current" />}{paused ? "Reproduzir" : "Pausar"}</button>
              {tracks.audio.length > 1 && <button onClick={() => setMenu(menu === "audio" ? "" : "audio")} aria-label="Áudio" className={pill}><AudioLines className="h-4 w-4" />Áudio</button>}
              <button onClick={() => setMenu(menu === "subs" ? "" : "subs")} aria-label="Legendas" className={pill}><Subtitles className="h-4 w-4" />Legendas<span className="max-w-32 truncate text-xs font-normal opacity-75">{tracks.subs.find((x) => x.on)?.label ?? "Desligadas"}</span></button>
              <button onClick={close} aria-label="Fechar" className={pill}><X className="h-4 w-4" />Fechar</button>
              {menu && (
                <ul aria-label={menu === "audio" ? "Áudio" : "Legendas"} className="absolute bottom-full left-0 mb-3 w-64 overflow-hidden rounded-xl bg-black/90 py-2">
                  {menu === "subs" && <li><button autoFocus onClick={() => pickSub(-1)} className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-white/10 focus-visible:bg-white focus-visible:text-black outline-hidden">Desligadas {!tracks.subs.some((x) => x.on) && <Check className="h-4 w-4" />}</button></li>}
                  {(menu === "audio" ? tracks.audio : tracks.subs).map((x, i) => (
                    <li key={i}><button autoFocus={menu === "audio" && x.on} onClick={() => (menu === "audio" ? pickAudio(i) : pickSub(i))} className="flex w-full items-center justify-between px-4 py-2 text-left text-sm hover:bg-white/10 focus-visible:bg-white focus-visible:text-black outline-hidden">{x.label} {x.on && <Check className="h-4 w-4" />}</button></li>
                  ))}
                  {menu === "subs" && tracks.subs.length === 0 && <li className="px-4 py-2 text-sm text-white/60">Este conteúdo não tem legendas</li>}
                </ul>
              )}
            </div>
            <div className="flex items-center gap-3 text-sm tabular-nums sm:gap-5 sm:text-base">
              <button {...holdProps(-1)} onClick={() => tapSeek(-120)} aria-label="Recuar 2 minutos" className={round}><RotateCcw className="h-7 w-7" /><span className="absolute pt-1 text-[10px] font-bold">2m</span></button>
              <span>{fmtTime(t)}</span>
              <input type="range" aria-label="Linha de tempo" min={0} max={dur || 0} step={10} value={Math.min(t, dur || 0)}
                onChange={(e) => { const v = video.current; if (v) v.currentTime = Number(e.target.value); wake(); }}
                className="h-1.5 flex-1 cursor-pointer rounded-full accent-primary outline-hidden focus-visible:ring-3 focus-visible:ring-ring" />
              <span>{fmtTime(dur)}</span>
              <button {...holdProps(1)} onClick={() => tapSeek(120)} aria-label="Avançar 2 minutos" className={round}><RotateCw className="h-7 w-7" /><span className="absolute pt-1 text-[10px] font-bold">2m</span></button>
            </div>
          </div>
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
