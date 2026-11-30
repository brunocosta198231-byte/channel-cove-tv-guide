import { describe, expect, it } from "vitest";
import { parseM3U, nowNext } from "@/lib/iptv";

const m3u = `#EXTM3U x-tvg-url="http://epg.xml"
#EXTINF:-1 tvg-id="rtp1" tvg-logo="l.png" group-title="Portugal",RTP 1
http://s/live/u/p/1.m3u8
#EXTINF:-1 group-title="Filmes Ação",Matrix
http://s/movie/u/p/2.mp4
#EXTINF:-1 group-title="Séries Drama",Lost S01E01
http://s/series/u/p/3.mkv`;

describe("parseM3U", () => {
  it("splits live, movies and series with categories and epg url", () => {
    const { channels, epgUrl } = parseM3U(m3u);
    expect(epgUrl).toBe("http://epg.xml");
    expect(channels.map((c) => [c.name, c.kind, c.group])).toEqual([
      ["RTP 1", "live", "Portugal"],
      ["Matrix", "movie", "Filmes Ação"],
      ["Lost S01E01", "series", "Séries Drama"],
    ]);
  });
  it("finds the current and next programme", () => {
    const r = nowNext([{ title: "A", start: 0, stop: 10 }, { title: "B", start: 10, stop: 20 }], 5);
    expect(r.now?.title).toBe("A");
    expect(r.next?.title).toBe("B");
  });
});
