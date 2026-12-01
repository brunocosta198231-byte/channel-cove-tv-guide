import { createFileRoute } from "@tanstack/react-router";

// Relays a stream so http:// providers play on the https site and CORS is not an issue.
// HLS playlists are rewritten so every segment also goes through this route.
async function proxied(target: string) {
  const { seal } = await import("@/lib/stream-token.server");
  return `/api/stream?t=${await seal(target, 6 * 3600000)}`;
}

export const Route = createFileRoute("/api/stream")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { open } = await import("@/lib/stream-token.server");
        const target = (await open(new URL(request.url).searchParams.get("t") ?? "")) ?? "";
        if (!/^https?:\/\//i.test(target)) return new Response("Link expirado", { status: 403 });
        const headers: Record<string, string> = { "User-Agent": "VLC/3.0.20 LibVLC/3.0.20" };
        // direct=1 (Android player, movies/episodes): many VOD hosts sit behind Cloudflare and block
        // datacenter IPs, so hand the device the provider's first redirect (a host without our account)
        // and let it download from its own connection.
        if (new URL(request.url).searchParams.get("direct") === "1") {
          try {
            const r = await fetch(target, { headers, redirect: "manual" });
            const loc = r.headers.get("location");
            if (r.status >= 300 && r.status < 400 && loc) {
              void r.body?.cancel();
              return new Response(null, { status: 302, headers: { location: new URL(loc, target).href, "cache-control": "no-store" } });
            }
            void r.body?.cancel();
          } catch (e) {
            console.error(`[stream] direct resolve failed for ${URL.parse(target)?.host ?? "?"}`, e);
          }
        }
        const range = request.headers.get("range");
        if (range) headers["Range"] = range;
        let upstream: Response;
        try {
          upstream = await fetch(target, { headers, redirect: "follow" });
        } catch (e) {
          console.error(`[stream] fetch failed for ${URL.parse(target)?.host ?? "?"}`, e);
          return new Response("Upstream unreachable", { status: 502 });
        }
        if (!upstream.ok) console.error(`[stream] upstream ${upstream.status} for ${URL.parse(target)?.host ?? "?"}`);
        const type = upstream.headers.get("content-type") ?? "";
        const base = upstream.url || target;
        const isPlaylist = /mpegurl/i.test(type) || /\.m3u8(\?|$)/i.test(base);
        if (isPlaylist && upstream.ok) {
          const text = await upstream.text();
          const lines = await Promise.all(
            text.split(/\r?\n/).map(async (line) => {
              const t = line.trim();
              if (!t) return line;
              if (t.startsWith("#")) {
                const m = /URI="([^"]+)"/.exec(line);
                if (!m?.[1]) return line;
                return line.replace(m[0], `URI="${await proxied(new URL(m[1], base).href)}"`);
              }
              return proxied(new URL(t, base).href);
            }),
          );
          const out = lines.join("\n");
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
