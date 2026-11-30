import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Maximize, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import type { Channel } from "@/lib/iptv";
import { Video } from "./Video";

const btn = "pointer-events-auto flex items-center gap-1.5 rounded-full bg-secondary/90 px-4 py-3 text-sm font-semibold outline-hidden hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring";

/** Full-screen player. VOD gets seek buttons; live gets previous/next channel within `list`. */
export function Player({ channel, list, onChange, onClose }: { channel: Channel; list?: Channel[] | undefined; onChange?: ((c: Channel) => void) | undefined; onClose: () => void }) {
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      wake();
      if (k === "Escape" || k === "GoBack" || k === "BrowserBack") { e.preventDefault(); close(); }
      else if (k === "MediaRewind") seek(-10);
      else if (k === "MediaFastForward") seek(10);
      else if (k === "MediaPlayPause") toggle();
      else if (k === "ChannelUp" || k === "MediaTrackNext") zap(1);
      else if (k === "ChannelDown" || k === "MediaTrackPrevious") zap(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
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
    </div>
  );
}
