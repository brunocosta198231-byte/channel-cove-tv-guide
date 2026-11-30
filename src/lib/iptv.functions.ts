import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { parseM3U, parseXmltv } from "./iptv";

const urlInput = z.object({ url: z.string().url() });

export const loadPlaylist = createServerFn({ method: "POST" })
  .inputValidator((d) => urlInput.parse(d))
  .handler(async ({ data }) => {
    try {
      const res = await fetch(data.url, { headers: { "User-Agent": "VLC/3.0" } });
      if (!res.ok) return { channels: [], epgUrl: "", error: `A lista respondeu com erro ${res.status}` };
      return { ...parseM3U(await res.text()), error: "" };
    } catch {
      return { channels: [], epgUrl: "", error: "Não foi possível abrir a lista" };
    }
  });

export const loadEpg = createServerFn({ method: "POST" })
  .inputValidator((d) => urlInput.parse(d))
  .handler(async ({ data }) => {
    try {
      const res = await fetch(data.url, { headers: { "User-Agent": "VLC/3.0" } });
      if (!res.ok || !res.body) return { epg: {}, error: "Guia indisponível" };
      let stream: ReadableStream<Uint8Array> = res.body;
      if (data.url.endsWith(".gz")) stream = stream.pipeThrough(new DecompressionStream("gzip") as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
      const xml = await new Response(stream).text();
      return { epg: parseXmltv(xml, Date.now()), error: "" };
    } catch {
      return { epg: {}, error: "Guia indisponível" };
    }
  });
