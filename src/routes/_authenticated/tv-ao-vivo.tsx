import { createFileRoute } from "@tanstack/react-router";
import { Browser } from "@/components/iptv/Browser";

export const Route = createFileRoute("/_authenticated/tv-ao-vivo")({
  head: () => ({
    meta: [
      { title: "TV Ao Vivo — Nexa Premium Play" },
      { name: "description", content: "Canais em direto por categorias com guia de programação." },
      { property: "og:title", content: "TV Ao Vivo — Nexa Premium Play" },
      { property: "og:description", content: "Canais em direto por categorias com guia de programação." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <Browser kind="live" title="TV Ao Vivo" />,
});
