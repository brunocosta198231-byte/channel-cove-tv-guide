import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Channel } from "@/lib/iptv";

export function Player({ channel, onClose }: { channel: Channel; onClose: () => void }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    setFailed(false);
    let destroy = () => {};
    const url = channel.url;
    const isHls = /\.m3u8(\?|$)/i.test(url) || channel.kind === "live";
    if (isHls && !video.canPlayType("application/vnd.apple.mpegurl")) {
      void import("hls.js").then(({ default: Hls }) => {
        if (!Hls.isSupported()) {
          video.src = url;
          return;
        }
        const hls = new Hls();
        hls.on(Hls.Events.ERROR, (_e, d) => d.fatal && setFailed(true));
        hls.loadSource(url);
        hls.attachMedia(video);
        void video.play().catch(() => {});
        destroy = () => hls.destroy();
      });
    } else {
      video.src = url;
      void video.play().catch(() => {});
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      destroy();
      window.removeEventListener("keydown", onKey);
    };
  }, [channel, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur-md">
      <div className="flex items-center gap-3 p-4">
        {channel.logo && <img src={channel.logo} alt="" className="h-10 w-10 rounded-md object-contain bg-card" />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold">{channel.name}</p>
          <p className="truncate text-sm text-muted-foreground">{channel.group}</p>
        </div>
        <button onClick={onClose} aria-label="Fechar" className="rounded-full bg-secondary p-3 hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring outline-hidden">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="relative flex flex-1 items-center justify-center px-4 pb-4">
        <video ref={ref} controls autoPlay playsInline onError={() => setFailed(true)} className="max-h-full w-full max-w-6xl rounded-xl bg-card shadow-glow" />
        {failed && (
          <div className="absolute inset-x-4 bottom-8 mx-auto max-w-lg rounded-lg bg-card p-4 text-center text-sm">
            Não foi possível reproduzir este conteúdo no navegador. Alguns servidores só funcionam em players dedicados ou bloqueiam ligações de sites seguros (https).
          </div>
        )}
      </div>
    </div>
  );
}
