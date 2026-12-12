import type { Metadata } from "next";
import {
  Anton,
  JetBrains_Mono,
  Permanent_Marker,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";

const anton = Anton({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-anton",
});

const marker = Permanent_Marker({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-marker",
});

const space = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "Andrade Barber | Corte, Skate & Cultura Urbana",
  description:
    "Agende seu horário, entre na fila ao vivo ou assine seu plano mensal na Andrade Barber. Estilo street, precisão na navalha.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Andrade Barber",
  },
  icons: {
    icon: "/images/andrade-logo.jpg",
    apple: "/images/andrade-logo.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${anton.variable} ${marker.variable} ${space.variable} ${mono.variable}`}
    >
      <body className="font-sans antialiased bg-obsidian text-chalk selection:bg-chalk selection:text-obsidian">
        {children}
      </body>
    </html>
  );
}
