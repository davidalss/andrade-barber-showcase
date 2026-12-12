import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Andrade Barber — Renan Andrade",
    short_name: "Andrade Barber",
    description:
      "Agende seu horário, entre na fila ao vivo ou assine seu plano mensal na Andrade Barber.",
    start_url: "/",
    display: "standalone",
    background_color: "#050507",
    theme_color: "#050507",
    orientation: "portrait",
    icons: [
      {
        src: "/images/andrade-logo.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "any",
      },
      {
        src: "/images/andrade-logo.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "maskable",
      },
    ],
  };
}
