import { useEffect, useRef, useState, type RefObject } from "react";
import type { Channel } from "@/lib/iptv";
import { cn } from "@/lib/utils";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Channel urls are opaque server tokens; the relay resolves them. */
export function playableUrl(c: Channel) {
  return `/api/stream?t=${encodeURIComponent(c.url)}`;
}

export function Video({ channel, muted = false, controls = true, className, videoRef }: { channel: Channel; muted?: boolean; controls?: boolean; className?: string; videoRef?: RefObject<HTMLVideoElement | null> }) {
  const own = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? own;
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [blocked, setBlocked] = useState(false);
  const retry = useRef<() => void>(() => {});
  const [visibleId, setVisibleId] = useState("");

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    setFailed(false);
    setLoading(true);
    setBlocked(false);
    setVisibleId("");
    let destroy = () => {};
    let cancelled = false;
    const play = () => {
      if (cancelled) return;
      void video.play().catch((error: unknown) => {
        if (cancelled) return;
        // Autoplay policies need a real gesture; AbortError is normal during zapping.
        if (error instanceof DOMException && error.name === "NotAllowedError") setBlocked(true);
      });
    };
    retry.current = play;
    video.addEventListener("canplay", play, { once: true });
    const url = playableUrl(channel);
    const isHls = channel.kind === "live";
    if (isHls && !video.canPlayType("application/vnd.apple.mpegurl")) {
      void import("hls.js").then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) {
          video.src = url;
          return;
        }
        const hls = new Hls({
          lowLatencyMode: true,
          liveSyncDurationCount: 1,
          liveMaxLatencyDurationCount: 4,
          maxBufferLength: 6,
          maxMaxBufferLength: 12,
          backBufferLength: 0,
          startFragPrefetch: true,
        });
        let recovered = false;
        hls.on(Hls.Events.ERROR, (_e, d) => {
          if (cancelled || !d.fatal) return;
          if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
            recovered = true;
            hls.recoverMediaError();
          } else {
            setFailed(true);
            hls.destroy();
          }
        });
        hls.on(Hls.Events.MANIFEST_PARSED, play);
        hls.loadSource(url);
        hls.attachMedia(video);
        destroy = () => hls.destroy();
      }).catch(() => { if (!cancelled) setFailed(true); });
    } else {
      video.src = url;
    }
    return () => {
      cancelled = true;
      retry.current = () => {};
      video.removeEventListener("canplay", play);
      destroy();
      video.pause();
      video.removeAttribute("src");
      video.load();
    };
  }, [channel.id, channel.url, channel.kind, ref]);

  const ready = visibleId === channel.id && !failed;

  return (
    <div className={cn("relative overflow-hidden bg-player", className)}
      onClickCapture={(e) => { if (blocked && !videoRef) { e.preventDefault(); e.stopPropagation(); retry.current(); } }}>
      <video
        ref={ref}
        controls={controls}
        muted={muted}
        autoPlay
        playsInline
        preload="auto"
        onPlaying={() => { setLoading(false); setBlocked(false); setVisibleId(channel.id); }}
        onError={() => setFailed(true)}
        className={cn("iptv-video h-full w-full bg-player object-contain", !ready && "opacity-0")}
      />
      {loading && !failed && !blocked && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary/30 border-t-primary" />
        </div>
      )}
      {blocked && !failed && (
        <div className="absolute inset-0 flex items-center justify-center">
          {videoRef ? <Button size="icon" variant="secondary" aria-label="Iniciar reprodução" onClick={() => retry.current()}><Play /></Button> : <Play className="size-6 text-foreground" aria-label="Iniciar reprodução" />}
        </div>
      )}
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-sm text-muted-foreground">
          Este canal não respondeu. Pode estar offline ou o servidor bloqueia a reprodução.
        </div>
      )}
    </div>
  );
}
