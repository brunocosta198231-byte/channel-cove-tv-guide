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

async function xtream(action: string): Promise<unknown> {
  const user = encodeURIComponent(process.env["XTREAM_USERNAME"] ?? "");
  const pass = encodeURIComponent(process.env["XTREAM_PASSWORD"] ?? "");
  const res = await fetch(`${PROVIDER_HOST}/player_api.php?username=${user}&password=${pass}&action=${action}`, { headers: { "User-Agent": "VLC/3.0" } });
  if (!res.ok) throw new Error(`provider ${res.status}`);
  return res.json();
}
const str = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v) : "");

export type SeriesItem = { id: string; name: string; cover: string; plot: string; genre: string; rating: string; year: string; category: string };

/** Full series catalogue (player_api), grouped by provider category name. */
export async function seriesCatalog(): Promise<SeriesItem[]> {
  const [cats, list] = (await Promise.all([xtream("get_series_categories"), xtream("get_series")])) as [Record<string, unknown>[], Record<string, unknown>[]];
  const names = new Map((Array.isArray(cats) ? cats : []).map((c) => [str(c["category_id"]), str(c["category_name"])]));
  return (Array.isArray(list) ? list : []).map((s) => ({
    id: str(s["series_id"]), name: str(s["name"]), cover: str(s["cover"]), plot: str(s["plot"]), genre: str(s["genre"]),
    rating: str(s["rating"]), year: str(s["releaseDate"] ?? s["release_date"]).slice(0, 4) || str(s["year"]),
    category: names.get(str(s["category_id"])) || "Outras",
  }));
}

export type RawEpisode = { id: string; num: string; title: string; plot: string; image: string; duration: string; url: string };

/** Seasons and episodes of one series; episode urls carry the account and must be sealed before leaving the server. */
export async function seriesEpisodes(id: string): Promise<{ season: string; episodes: RawEpisode[] }[]> {
  const j = (await xtream(`get_series_info&series_id=${encodeURIComponent(id)}`)) as { episodes?: Record<string, Record<string, unknown>[]> };
  const user = encodeURIComponent(process.env["XTREAM_USERNAME"] ?? "");
  const pass = encodeURIComponent(process.env["XTREAM_PASSWORD"] ?? "");
  const eps = j?.episodes && !Array.isArray(j.episodes) ? j.episodes : {};
  return Object.keys(eps).sort((a, b) => Number(a) - Number(b)).map((season) => ({
    season,
    episodes: (eps[season] ?? []).map((e) => {
      const info = (e["info"] ?? {}) as Record<string, unknown>;
      return {
        id: str(e["id"]), num: str(e["episode_num"]), title: str(e["title"]), plot: str(info["plot"]), image: str(info["movie_image"]),
        duration: str(info["duration"]), url: `${PROVIDER_HOST}/series/${user}/${pass}/${str(e["id"])}.${str(e["container_extension"]) || "mp4"}`,
      };
    }),
  }));
}
