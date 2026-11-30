import { createFileRoute } from "@tanstack/react-router";
import { Browser } from "@/components/iptv/Browser";

export const Route = createFileRoute("/_authenticated/series")({
  head: () => ({
    meta: [
      { title: "Séries — Nexa Premium Play" },
      { name: "description", content: "Séries organizadas por categorias da sua lista." },
      { property: "og:title", content: "Séries — Nexa Premium Play" },
      { property: "og:description", content: "Séries organizadas por categorias da sua lista." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Browser kind="series" title="Séries" />,
});
