import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { loadEpg, loadPlaylist } from "@/lib/iptv.functions";
import type { Channel, EpgMap } from "@/lib/iptv";

export interface Settings {
  mode: "xtream" | "m3u";
  name: string;
  m3uUrl: string;
  epgUrl: string;
  server: string;
  port: string;
  username: string;
  password: string;
}

/** Xtream Codes login -> playlist and guide links (output=m3u8 so live channels come as HLS). */
export function xtreamUrls(s: Pick<Settings, "server" | "port" | "username" | "password">) {
  let host = s.server.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(host)) host = `http://${host}`;
  const port = s.port.trim();
  if (port && !/:\d+$/.test(host)) host = `${host}:${port}`;
  const q = `username=${encodeURIComponent(s.username.trim())}&password=${encodeURIComponent(s.password.trim())}`;
  return { m3uUrl: `${host}/get.php?${q}&type=m3u_plus&output=m3u8`, epgUrl: `${host}/xmltv.php?${q}` };
}

const KEY = "iptv-settings";
const empty: Settings = { mode: "xtream", name: "", m3uUrl: "", epgUrl: "", server: "", port: "", username: "", password: "" };

interface Ctx {
  settings: Settings;
  ready: boolean;
  save: (s: Settings) => void;
  channels: Channel[];
  loading: boolean;
  error: string;
  epg: EpgMap;
}

const LibraryContext = createContext<Ctx | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(empty);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setSettings({ ...empty, ...(JSON.parse(raw) as Partial<Settings>) });
    } catch {
      /* ignore */
    }
    setReady(true);
  }, []);

  const save = (s: Settings) => {
    localStorage.setItem(KEY, JSON.stringify(s));
    setSettings(s);
  };

  const fetchList = useServerFn(loadPlaylist);
  const fetchEpg = useServerFn(loadEpg);

  const playlist = useQuery({
    queryKey: ["playlist", settings.m3uUrl],
    queryFn: () => fetchList({ data: { url: settings.m3uUrl } }),
    enabled: ready && !!settings.m3uUrl,
    staleTime: 30 * 60000,
  });

  const epgUrl = settings.epgUrl || playlist.data?.epgUrl || "";
  const epg = useQuery({
    queryKey: ["epg", epgUrl],
    queryFn: () => fetchEpg({ data: { url: epgUrl } }),
    enabled: !!epgUrl,
    staleTime: 60 * 60000,
  });

  return (
    <LibraryContext.Provider
      value={{
        settings,
        ready,
        save,
        channels: playlist.data?.channels ?? [],
        loading: playlist.isFetching,
        error: playlist.data?.error || (playlist.error ? "Não foi possível abrir a lista" : ""),
        epg: epg.data?.epg ?? {},
      }}
    >
      {children}
    </LibraryContext.Provider>
  );
}

export function useLibrary() {
  const ctx = useContext(LibraryContext);
  if (!ctx) throw new Error("useLibrary outside LibraryProvider");
  return ctx;
}
