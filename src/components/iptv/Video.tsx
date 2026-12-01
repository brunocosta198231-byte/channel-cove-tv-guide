import { useEffect, useRef, useState, type RefObject } from "react";
import type { Channel } from "@/lib/iptv";
import { cn } from "@/lib/utils";

/** Channel urls are opaque server tokens; the relay resolves them. */
export function playableUrl(c: Channel) {
  return `/api/stream?t=${encodeURIComponent(c.url)}`;
}

export function Video({ channel, muted = false, controls = true, className, videoRef }: { channel: Channel; muted?: boolean; controls?: boolean; className?: string; videoRef?: RefObject<HTMLVideoElement | null> }) {
  const own = useRef<HTMLVideoElement>(null);
  const ref = videoRef ?? own;
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    setFailed(false);
    setLoading(true);
    let destroy = () => {};
    let cancelled = false;
    const url = playableUrl(channel);
    const isHls = channel.kind === "live";
    if (isHls && !video.canPlayType("application/vnd.apple.mpegurl")) {
      void import("hls.js").then(({ default: Hls }) => {
        if (cancelled) return;
        if (!Hls.isSupported()) {
          video.src = url;
          return;
        }
        const hls = new Hls({ lowLatencyMode: false });
        hls.on(Hls.Events.ERROR, (_e, d) => d.fatal && setFailed(true));
        hls.loadSource(url);
        hls.attachMedia(video);
        destroy = () => hls.destroy();
      });
    } else {
      video.src = url;
    }
    return () => {
      cancelled = true;
      destroy();
      video.pause();
      video.removeAttribute("src");
    };
  }, [channel]);

  return (
    <div className={cn("relative overflow-hidden bg-black", className)}>
      <video
        ref={ref}
        controls={controls}
        muted={muted}
        autoPlay
        playsInline
        onPlaying={() => setLoading(false)}
        onError={() => setFailed(true)}
        className="h-full w-full object-contain"
      />
      {loading && !failed && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary/30 border-t-primary" />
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
