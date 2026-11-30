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
