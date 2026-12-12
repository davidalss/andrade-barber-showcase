"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Calendar, Crown, MapPin, MessageCircle, Instagram } from "lucide-react";

export function HeroSection() {
  const shopPhone =
    process.env.NEXT_PUBLIC_SHOP_WHATSAPP || "5541999990000";
  const waUrl = `https://wa.me/${shopPhone}?text=${encodeURIComponent("/corte")}`;
  const [waQr, setWaQr] = useState("");

  useEffect(() => {
    QRCode.toDataURL(waUrl, {
      width: 240,
      margin: 1,
      color: { dark: "#050507", light: "#FFFFFF" },
    })
      .then(setWaQr)
      .catch(() => {});
  }, [waUrl]);

  return (
    <section className="relative overflow-hidden border-b border-ash bg-obsidian">
      <div className="absolute inset-0">
        <img
          src="/images/hero-barber.jpg"
          alt="Andrade Barber Studio"
          className="h-full w-full object-cover object-center opacity-35 grayscale contrast-125"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-obsidian via-obsidian/80 to-obsidian/40" />
        <div className="absolute inset-0 halftone-overlay" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8 space-y-6">
            <div className="inline-flex items-center gap-2 border border-ash bg-charcoal/90 px-3 py-1.5 font-mono text-xs uppercase tracking-widest text-silver">
              <span className="h-2 w-2 rounded-full bg-chalk" />
              Atendimento com Horário Marcado • Site &amp; WhatsApp
            </div>

            <h1 className="font-display text-5xl leading-[0.95] tracking-tight text-chalk uppercase sm:text-7xl lg:text-8xl">
              CORTE PRECISO.
              <span className="block text-silver">ALMA DE RUA.</span>
            </h1>

            <p className="max-w-2xl text-base text-silver sm:text-lg">
              Na <strong className="text-chalk">Andrade Barber</strong> (Renan
              Andrade), agende seu horário em segundos pelo site ou pelo
              WhatsApp digitando{" "}
              <code className="border border-ash bg-charcoal px-1.5 py-0.5 font-mono text-xs text-chalk">
                /corte
              </code>
              . Planos mensais com desconto e comprovante em PDF.
            </p>

            <div className="flex flex-wrap gap-4 pt-2">
              <a
                href="#agendar"
                className="inline-flex items-center gap-2 border-2 border-chalk bg-chalk px-6 py-3.5 font-mono text-sm font-bold uppercase tracking-wider text-obsidian transition hover:bg-obsidian hover:text-chalk"
              >
                <Calendar className="h-4 w-4" />
                Agendar Horário
              </a>
              <a
                href="#planos"
                className="inline-flex items-center gap-2 border-2 border-ash bg-charcoal/90 px-6 py-3.5 font-mono text-sm font-bold uppercase tracking-wider text-chalk transition hover:border-chalk"
              >
                <Crown className="h-4 w-4" />
                Planos Mensais (A partir de R$ 72,90)
              </a>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border-2 border-ash bg-obsidian/90 px-5 py-3.5 font-mono text-sm font-bold uppercase tracking-wider text-chalk transition hover:border-chalk"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp (/corte)
              </a>
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="manga-panel p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-ash pb-3">
                <span className="font-graffiti text-lg text-chalk">
                  RENAN ANDRADE
                </span>
                <span className="font-mono text-xs text-silver">
                  (41) 99999-0000
                </span>
              </div>

              {waQr && (
                <div className="flex flex-col items-center text-center gap-3 border border-ash bg-obsidian p-4">
                  <div className="border-2 border-chalk bg-white p-2">
                    <img
                      src={waQr}
                      alt="QR Code WhatsApp Andrade Barber"
                      className="h-44 w-44"
                    />
                  </div>
                  <div className="space-y-1 font-mono text-xs text-silver">
                    <span className="block font-bold uppercase text-chalk">
                      Escaneie para o WhatsApp
                    </span>
                    <span>
                      Abre direto com o comando <strong>/corte</strong> para
                      agendar na hora.
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-2 font-mono text-xs text-silver">
                <a
                  href={
                    process.env.NEXT_PUBLIC_SHOP_MAPS_URL ||
                    "https://maps.google.com/?q=Curitiba+PR"
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-2 hover:text-chalk transition"
                >
                  <MapPin className="h-4 w-4 text-chalk shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    <span className="block text-chalk">
                      Rua Desembargador James Portugal Macedo, 290
                    </span>
                    <span className="block">
                      Santo Antônio • São José dos Pinhais - PR
                    </span>
                    <span className="block text-silver/80">
                      CEP: 83020-275
                    </span>
                  </span>
                </a>
                <a
                  href="https://instagram.com/barberandrade13"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-chalk transition pt-1"
                >
                  <Instagram className="h-4 w-4 text-chalk shrink-0" />
                  <span>
                    {process.env.NEXT_PUBLIC_SHOP_INSTAGRAM || "@barberandrade13"}
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-ash bg-charcoal py-2.5 overflow-hidden">
        <div className="animate-marquee font-mono text-xs uppercase tracking-[0.25em] text-silver">
          <span className="mx-6">ANDRADE BARBER // RENAN ANDRADE</span>
          <span className="mx-6">•</span>
          <span className="mx-6">CORTE R$ 40 // CORTE+BARBA R$ 50 // INFANTIL R$ 30</span>
          <span className="mx-6">•</span>
          <span className="mx-6">PLANO MENSAL 4 CORTES R$ 129,90</span>
          <span className="mx-6">•</span>
          <span className="mx-6">VIP CORTE+BARBA+SOBRANCELHA GRÁTIS R$ 169,90</span>
          <span className="mx-6">•</span>
          <span className="mx-6">ANDRADE BARBER // RENAN ANDRADE</span>
        </div>
      </div>
    </section>
  );
}
