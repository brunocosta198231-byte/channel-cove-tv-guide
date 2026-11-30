import { useEffect } from "react";
import { X } from "lucide-react";
import type { Channel } from "@/lib/iptv";
import { Video } from "./Video";

export function Player({ channel, onClose }: { channel: Channel; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "GoBack" || e.key === "BrowserBack") { e.preventDefault(); onClose(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur-md">
      <div className="flex items-center gap-3 p-4">
        {channel.logo && <img src={channel.logo} alt="" className="h-10 w-10 rounded-md bg-card object-contain" />}
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold">{channel.name}</p>
          <p className="truncate text-sm text-muted-foreground">{channel.group}</p>
        </div>
        <button onClick={onClose} aria-label="Fechar" className="rounded-full bg-secondary p-3 outline-hidden hover:bg-primary hover:text-primary-foreground focus-visible:ring-3 focus-visible:ring-ring">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center px-4 pb-4">
        <Video channel={channel} className="aspect-video max-h-full w-full max-w-6xl rounded-xl shadow-glow" />
      </div>
    </div>
  );
}
