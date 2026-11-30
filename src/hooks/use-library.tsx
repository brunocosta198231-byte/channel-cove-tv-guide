import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { loadEpg, loadPlaylist } from "@/lib/iptv.functions";
import type { Channel, EpgMap } from "@/lib/iptv";

export interface Settings {
  m3uUrl: string;
  epgUrl: string;
}

const KEY = "iptv-settings";
const empty: Settings = { m3uUrl: "", epgUrl: "" };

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
