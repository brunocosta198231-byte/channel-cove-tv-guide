import { PROVIDER_HOST } from "./provider";

/** Account details live only in server secrets. */
export function providerUrls() {
  const user = encodeURIComponent(process.env["XTREAM_USERNAME"] ?? "");
  const pass = encodeURIComponent(process.env["XTREAM_PASSWORD"] ?? "");
  const q = `username=${user}&password=${pass}`;
  return {
    m3u: `${PROVIDER_HOST}/get.php?${q}&type=m3u_plus&output=m3u8`,
    epg: `${PROVIDER_HOST}/xmltv.php?${q}`,
  };
}

/** Xtream live links ending in .ts or a bare id play as HLS when switched to .m3u8. */
export function playable(url: string, live: boolean) {
  if (live && /\/\d+(\.ts)?$/i.test(url)) return url.replace(/(\.ts)?$/i, ".m3u8");
  return url;
}

export type VodInfo = { name: string; plot: string; genre: string; year: string; rating: string; duration: string; cast: string; director: string; cover: string; backdrop: string };

/** Xtream movie metadata (player_api get_vod_info) for a /movie/u/p/ID.ext url. */
export async function vodInfo(url: string): Promise<VodInfo | null> {
  const id = /\/movie\/[^/]+\/[^/]+\/(\d+)/.exec(url)?.[1];
  if (!id) return null;
  const user = encodeURIComponent(process.env["XTREAM_USERNAME"] ?? "");
  const pass = encodeURIComponent(process.env["XTREAM_PASSWORD"] ?? "");
  const res = await fetch(`${PROVIDER_HOST}/player_api.php?username=${user}&password=${pass}&action=get_vod_info&vod_id=${id}`, { headers: { "User-Agent": "VLC/3.0" } });
  if (!res.ok) return null;
  const j = (await res.json().catch(() => null)) as { info?: Record<string, unknown>; movie_data?: Record<string, unknown> } | null;
  const i = j?.info; if (!i || Array.isArray(i)) return null;
  const s = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");
  const bd = Array.isArray(i["backdrop_path"]) ? s((i["backdrop_path"] as unknown[])[0]) : s(i["backdrop_path"]);
  return {
    name: s(i["name"]) || s(j?.movie_data?.["name"]), plot: s(i["plot"]) || s(i["description"]), genre: s(i["genre"]),
    year: s(i["releasedate"]).slice(0, 4) || s(i["year"]), rating: s(i["rating"]), duration: s(i["duration"]),
    cast: s(i["cast"]) || s(i["actors"]), director: s(i["director"]), cover: s(i["movie_image"]) || s(i["cover_big"]), backdrop: bd,
  };
}
