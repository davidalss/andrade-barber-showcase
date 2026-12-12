"use client";

import { Clock, Scissors } from "lucide-react";
import { formatCents } from "@/lib/format";

export interface PublicService {
  id: string;
  slug?: string;
  name: string;
  description: string | null;
  category: string;
  durationMinutes: number;
  priceCents: number;
  originalPriceCents?: number | null;
}

export function ServicesSection({ services }: { services: PublicService[] }) {
  return (
    <section id="servicos" className="border-b border-ash bg-charcoal py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-10 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="font-mono text-xs uppercase tracking-[0.25em] text-silver">
              // Catálogo de Rua • Preços Promocionais
            </span>
            <h2 className="font-display text-4xl uppercase tracking-wide text-chalk sm:text-5xl">
              Serviços &amp; Combos
            </h2>
          </div>
          <p className="font-mono text-xs text-silver">
            Combine serviços e o combo aplica desconto automático.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((svc, idx) => {
            const hasPromo =
              Boolean(svc.originalPriceCents) &&
              (svc.originalPriceCents ?? 0) > svc.priceCents;

            return (
              <div
                key={svc.id}
                className="manga-panel flex flex-col justify-between p-5 transition hover:-translate-y-0.5 hover:border-chalk"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="border border-ash bg-obsidian px-2 py-0.5 font-mono text-[10px] uppercase tracking-widest text-silver">
                        #{String(idx + 1).padStart(2, "0")} • {svc.category}
                      </span>
                      {hasPromo && (
                        <span className="border border-chalk bg-chalk px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-obsidian">
                          PROMO
                        </span>
                      )}
                    </div>
                    <span className="flex items-center gap-1 font-mono text-xs text-silver">
                      <Clock className="h-3.5 w-3.5" />
                      {svc.durationMinutes} min
                    </span>
                  </div>
                  <h3 className="font-display text-2xl uppercase tracking-wide text-chalk">
                    {svc.name}
                  </h3>
                  {svc.description && (
                    <p className="mt-2 text-sm text-silver">{svc.description}</p>
                  )}
                </div>

                <div className="mt-6 flex items-end justify-between border-t border-ash pt-4">
                  <div>
                    {hasPromo && svc.originalPriceCents && (
                      <span className="block font-mono text-xs text-silver line-through">
                        {formatCents(svc.originalPriceCents)}
                      </span>
                    )}
                    <span className="font-mono text-2xl font-bold text-chalk">
                      {formatCents(svc.priceCents)}
                    </span>
                  </div>
                  <a
                    href="#agendar"
                    className="inline-flex items-center gap-1.5 border border-ash px-3 py-1.5 font-mono text-xs uppercase text-chalk transition hover:border-chalk hover:bg-chalk hover:text-obsidian"
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    Selecionar
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
