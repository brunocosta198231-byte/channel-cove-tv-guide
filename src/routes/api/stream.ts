import { createFileRoute } from "@tanstack/react-router";

// Relays a stream so http:// providers play on the https site and CORS is not an issue.
// HLS playlists are rewritten so every segment also goes through this route.
function proxied(target: string) {
  return `/api/stream?u=${encodeURIComponent(target)}`;
}

export const Route = createFileRoute("/api/stream")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const target = new URL(request.url).searchParams.get("u") ?? "";
        if (!/^https?:\/\//i.test(target)) return new Response("Bad url", { status: 400 });
        const headers: Record<string, string> = { "User-Agent": "VLC/3.0.20 LibVLC/3.0.20" };
        const range = request.headers.get("range");
        if (range) headers["Range"] = range;
        let upstream: Response;
        try {
          upstream = await fetch(target, { headers, redirect: "follow" });
        } catch (e) {
          console.error(`[stream] fetch failed for ${new URL(target).host}`, e);
          return new Response("Upstream unreachable", { status: 502 });
        }
        if (!upstream.ok) console.error(`[stream] upstream ${upstream.status} for ${new URL(target).host}`);
        const type = upstream.headers.get("content-type") ?? "";
        const base = upstream.url || target;
        const isPlaylist = /mpegurl/i.test(type) || /\.m3u8(\?|$)/i.test(base);
        if (isPlaylist && upstream.ok) {
          const text = await upstream.text();
          const out = text
            .split(/\r?\n/)
            .map((line) => {
              const t = line.trim();
              if (!t) return line;
              if (t.startsWith("#")) {
                return line.replace(/URI="([^"]+)"/g, (_m, u: string) => `URI="${proxied(new URL(u, base).href)}"`);
              }
              return proxied(new URL(t, base).href);
            })
            .join("\n");
          return new Response(out, {
            headers: { "content-type": "application/vnd.apple.mpegurl", "cache-control": "no-store" },
          });
        }
        const h = new Headers();
        for (const k of ["content-type", "content-length", "content-range", "accept-ranges"]) {
          const v = upstream.headers.get(k);
          if (v) h.set(k, v);
        }
        h.set("cache-control", "no-store");
        return new Response(upstream.body, { status: upstream.status, headers: h });
      },
    },
  },
});
