import { createFileRoute } from "@tanstack/react-router";
import { Browser } from "@/components/iptv/Browser";

export const Route = createFileRoute("/_authenticated/filmes")({
  head: () => ({
    meta: [
      { title: "Filmes — Nexa Premium Play" },
      { name: "description", content: "Filmes organizados por categorias da sua lista." },
      { property: "og:title", content: "Filmes — Nexa Premium Play" },
      { property: "og:description", content: "Filmes organizados por categorias da sua lista." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Browser kind="movie" title="Filmes" />,
});
