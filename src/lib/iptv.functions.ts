import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseM3U, parseXmltv } from "./iptv";
import { playable, providerUrls } from "./provider.server";
import { seal } from "./stream-token.server";

type Ctx = { supabase: { from: (t: "members") => any }; userId: string };

async function assertApproved(context: Ctx) {
  const { data } = await context.supabase.from("members").select("status").eq("user_id", context.userId).maybeSingle();
  if (data?.status !== "approved") throw new Error("Conta ainda não aprovada");
}

export const loadPlaylist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertApproved(context as unknown as Ctx);
    try {
      const res = await fetch(providerUrls().m3u, { headers: { "User-Agent": "VLC/3.0" } });
      if (!res.ok) return { channels: [], error: `O servidor respondeu com erro ${res.status}` };
      const { channels } = parseM3U(await res.text());
      const sealed = await Promise.all(
        channels.map(async (c) => ({ ...c, url: await seal(playable(c.url, c.kind === "live")) })),
      );
      return { channels: sealed, error: "" };
    } catch {
      return { channels: [], error: "Não foi possível ligar ao servidor" };
    }
  });

export const loadEpg = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertApproved(context as unknown as Ctx);
    try {
      const res = await fetch(providerUrls().epg, { headers: { "User-Agent": "VLC/3.0" } });
      if (!res.ok) return { epg: {}, error: "Guia indisponível" };
      return { epg: parseXmltv(await res.text(), Date.now()), error: "" };
    } catch {
      return { epg: {}, error: "Guia indisponível" };
    }
  });

export const loadMovieInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { token: string }) => {
    if (typeof d?.token !== "string" || d.token.length > 4000) throw new Error("Pedido inválido");
    return d;
  })
  .handler(async ({ context, data }) => {
    await assertApproved(context as unknown as Ctx);
    const { open } = await import("./stream-token.server");
    const { vodInfo } = await import("./provider.server");
    const url = await open(data.token);
    if (!url) return { info: null };
    try { return { info: await vodInfo(url) }; } catch { return { info: null }; }
  });

export const loadSeries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertApproved(context as unknown as Ctx);
    const { seriesCatalog } = await import("./provider.server");
    try { return { series: await seriesCatalog(), error: "" }; } catch { return { series: [], error: "Não foi possível carregar as séries" }; }
  });

export const loadSeriesInfo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => {
    if (typeof d?.id !== "string" || !/^\d{1,12}$/.test(d.id)) throw new Error("Pedido inválido");
    return d;
  })
  .handler(async ({ context, data }) => {
    await assertApproved(context as unknown as Ctx);
    const { seriesEpisodes } = await import("./provider.server");
    try {
      const seasons = await seriesEpisodes(data.id);
      return {
        seasons: await Promise.all(seasons.map(async (s) => ({
          season: s.season,
          episodes: await Promise.all(s.episodes.map(async ({ url, ...e }) => ({ ...e, token: await seal(url) }))),
        }))),
        error: "",
      };
    } catch { return { seasons: [], error: "Não foi possível carregar os episódios" }; }
  });
