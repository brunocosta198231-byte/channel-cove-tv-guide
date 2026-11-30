import { createContext, useContext, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { loadEpg, loadPlaylist } from "@/lib/iptv.functions";
import type { Channel, EpgMap } from "@/lib/iptv";

interface Ctx {
  channels: Channel[];
  loading: boolean;
  error: string;
  epg: EpgMap;
}

const LibraryContext = createContext<Ctx | null>(null);

export function LibraryProvider({ children }: { children: ReactNode }) {
  const fetchList = useServerFn(loadPlaylist);
  const fetchEpg = useServerFn(loadEpg);
  const playlist = useQuery({ queryKey: ["playlist"], queryFn: () => fetchList(), staleTime: 3 * 3600000 });
  const epg = useQuery({ queryKey: ["epg"], queryFn: () => fetchEpg(), staleTime: 3600000 });
  return (
    <LibraryContext.Provider
      value={{
        channels: playlist.data?.channels ?? [],
        loading: playlist.isPending,
        error: playlist.data?.error || (playlist.error ? "Não foi possível carregar os canais" : ""),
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
