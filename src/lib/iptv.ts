export type Kind = "live" | "movie" | "series";

export interface Channel {
  id: string;
  name: string;
  logo: string;
  group: string;
  tvgId: string;
  url: string;
  kind: Kind;
}

export interface EpgEntry {
  title: string;
  start: number;
  stop: number;
}

export type EpgMap = Record<string, EpgEntry[]>;

function attr(line: string, key: string): string {
  const m = new RegExp(`${key}="([^"]*)"`, "i").exec(line);
  return m?.[1]?.trim() ?? "";
}

export function classify(url: string, group: string): Kind {
  const u = url.toLowerCase();
  const g = group.toLowerCase();
  if (u.includes("/series/") || /s[eé]rie|series|temporada|season/.test(g)) return "series";
  if (u.includes("/movie/") || /filme|movie|cinema|vod/.test(g)) return "movie";
  if (/\.(mp4|mkv|avi)(\?|$)/.test(u)) return "movie";
  return "live";
}

export function parseM3U(text: string): { channels: Channel[]; epgUrl: string } {
  const lines = text.split(/\r?\n/);
  const channels: Channel[] = [];
  let epgUrl = "";
  let pending: { name: string; logo: string; group: string; tvgId: string } | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("#EXTM3U")) {
      epgUrl = attr(line, "x-tvg-url") || attr(line, "url-tvg");
    } else if (line.startsWith("#EXTINF")) {
      const comma = line.lastIndexOf(",");
      pending = {
        name: (comma >= 0 ? line.slice(comma + 1) : "").trim() || attr(line, "tvg-name") || "Sem nome",
        logo: attr(line, "tvg-logo"),
        group: attr(line, "group-title") || "Outros",
        tvgId: attr(line, "tvg-id"),
      };
    } else if (!line.startsWith("#") && pending) {
      channels.push({ ...pending, id: String(channels.length), url: line, kind: classify(line, pending.group) });
      pending = null;
    }
  }
  return { channels, epgUrl };
}

export function groupBy(channels: Channel[]): [string, Channel[]][] {
  const map = new Map<string, Channel[]>();
  for (const c of channels) {
    const list = map.get(c.group) ?? [];
    list.push(c);
    map.set(c.group, list);
  }
  return [...map.entries()];
}

export function nowNext(entries: EpgEntry[] | undefined, now: number) {
  if (!entries) return { now: undefined, next: undefined };
  const i = entries.findIndex((e) => e.start <= now && e.stop > now);
  if (i < 0) return { now: undefined, next: entries.find((e) => e.start > now) };
  return { now: entries[i], next: entries[i + 1] };
}

/** XMLTV "20261130103000 +0000" -> ms */
export function parseXmltvDate(s: string): number {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})\s*([+-]\d{4})?/.exec(s.trim());
  if (!m) return NaN;
  const [, y, mo, d, h, mi, se, tz] = m;
  let t = Date.UTC(+y!, +mo! - 1, +d!, +h!, +mi!, +se!);
  if (tz) {
    const sign = tz[0] === "-" ? -1 : 1;
    t -= sign * (+tz.slice(1, 3) * 60 + +tz.slice(3, 5)) * 60000;
  }
  return t;
}

export function parseXmltv(xml: string, now: number, windowMs = 12 * 3600000): EpgMap {
  const out: EpgMap = {};
  const re = /<programme\b([^>]*)>([\s\S]*?)<\/programme>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const head = m[1] ?? "";
    const start = parseXmltvDate(attr(head, "start"));
    const stop = parseXmltvDate(attr(head, "stop"));
    if (!(stop > now) || start > now + windowMs) continue;
    const ch = attr(head, "channel");
    const title = /<title[^>]*>([\s\S]*?)<\/title>/.exec(m[2] ?? "")?.[1] ?? "";
    (out[ch] ??= []).push({ title: decode(title), start, stop });
  }
  for (const k of Object.keys(out)) out[k]!.sort((a, b) => a.start - b.start);
  return out;
}

function decode(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").trim();
}
