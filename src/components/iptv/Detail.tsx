import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Play, Star } from "lucide-react";
import { loadMovieInfo } from "@/lib/iptv.functions";
import type { Channel } from "@/lib/iptv";
import { useBackClose } from "@/hooks/use-back-close";

/** Movie/series info screen with "Assistir" and "Voltar". Movie data comes from the provider. */
export function Detail({ item, onWatch, onBack }: { item: Channel; onWatch: () => void; onBack: () => void }) {
  useBackClose(onBack);
  const fetchInfo = useServerFn(loadMovieInfo);
  const q = useQuery({
    queryKey: ["vod-info", item.id],
    queryFn: () => fetchInfo({ data: { token: item.url } }),
    enabled: item.kind === "movie",
    staleTime: 24 * 3600000,
  });
  const info = q.data?.info;
  const poster = info?.cover || item.logo;
  const backdrop = info?.backdrop || poster;
  const rating = Number(info?.rating);

  return (
    <div data-nav-trap className="fixed inset-0 z-40 overflow-y-auto bg-background"
      onKeyDown={(e) => { if (e.key === "Escape" || e.key === "GoBack" || e.key === "BrowserBack") { e.preventDefault(); onBack(); } }}>
      {backdrop && <img src={backdrop} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35 blur-[2px]" />}
      <div className="absolute inset-0 bg-linear-to-r from-background via-background/85 to-background/30" />
      <div className="relative flex min-h-full flex-col gap-4 p-4 sm:p-8">
        <button onClick={onBack} aria-label="Voltar" className="flex w-fit items-center gap-2 rounded-full bg-secondary/80 px-4 py-2 text-sm font-semibold outline-hidden hover:bg-secondary focus-visible:ring-3 focus-visible:ring-ring">
          <ArrowLeft className="h-5 w-5" /> Voltar
        </button>
        <div className="flex flex-1 items-center gap-5 sm:gap-8">
          {poster && <img src={poster} alt="" className="hidden aspect-[2/3] w-32 shrink-0 rounded-xl object-cover shadow-glow sm:block sm:w-48 lg:w-60" />}
          <div className="flex min-w-0 max-w-3xl flex-col gap-3">
            <h1 className="font-display text-2xl font-bold sm:text-4xl">{info?.name || item.name}</h1>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {info?.year && <span>{info.year}</span>}
              {info?.genre && <span>{info.genre}</span>}
              {info?.duration && <span>{info.duration}</span>}
              {rating > 0 && <span className="flex items-center gap-1 text-[#e8c15a]"><Star className="h-4 w-4 fill-current" /> {rating.toFixed(1)}</span>}
              {!info && <span>{item.group}</span>}
            </p>
            {q.isFetching && <p className="text-sm text-muted-foreground">A carregar informações…</p>}
            {info?.plot && <p className="line-clamp-6 text-sm leading-relaxed sm:text-base">{info.plot}</p>}
            {info?.director && <p className="text-sm"><span className="text-muted-foreground">Realização: </span>{info.director}</p>}
            {info?.cast && <p className="line-clamp-2 text-sm"><span className="text-muted-foreground">Elenco: </span>{info.cast}</p>}
            <div className="mt-2 flex gap-3">
              <button autoFocus onClick={onWatch} className="flex items-center gap-2 rounded-full bg-gradient-brand px-6 py-3 font-semibold text-primary-foreground shadow-glow outline-hidden focus-visible:ring-4 focus-visible:ring-[#e8c15a]">
                <Play className="h-5 w-5 fill-current" /> Assistir
              </button>
              <button onClick={onBack} className="rounded-full bg-secondary/80 px-6 py-3 font-semibold outline-hidden hover:bg-secondary focus-visible:ring-4 focus-visible:ring-[#e8c15a]">Voltar</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
