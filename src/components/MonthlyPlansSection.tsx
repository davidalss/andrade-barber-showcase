"use client";

import { useState } from "react";
import { Crown, Check, X } from "lucide-react";
import { formatCents } from "@/lib/format";

export interface PublicPlan {
  id: string;
  name: string;
  description: string | null;
  creditsPerMonth: number;
  priceCents: number;
  originalPriceCents?: number | null;
  discountPercent: number;
  badgeText?: string | null;
}

export function MonthlyPlansSection({ plans }: { plans: PublicPlan[] }) {
  const [selectedPlan, setSelectedPlan] = useState<PublicPlan | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<"PIX" | "CREDIT_CARD">("PIX");
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlan) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: name,
          clientPhone: phone,
          planId: selectedPlan.id,
          paymentMethod: method,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Erro ao assinar plano.");
        return;
      }
      setSuccessMsg(
        `Plano "${selectedPlan.name}" ativado! Você já pode agendar usando seus ${selectedPlan.creditsPerMonth} créditos pelo WhatsApp ou pelo site.`
      );
    } catch {
      setErrorMsg("Erro de conexão.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section id="planos" className="border-b border-ash bg-obsidian py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-10 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="font-mono text-xs uppercase tracking-[0.25em] text-silver">
              // Clube Andrade Barber
            </span>
            <h2 className="font-display text-4xl uppercase tracking-wide text-chalk sm:text-5xl">
              Planos Mensais com Desconto
            </h2>
          </div>
          <p className="font-mono text-xs text-silver">
            Garanta seus cortes do mês com economia real e agende sem pagar na
            hora.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {plans.map((plan, idx) => {
            const hasPromo =
              Boolean(plan.originalPriceCents) &&
              (plan.originalPriceCents ?? 0) > plan.priceCents;
            const savingsCents = hasPromo
              ? (plan.originalPriceCents ?? 0) - plan.priceCents
              : 0;

            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between p-6 ${
                  idx === 1 ? "manga-panel-white" : "manga-panel"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Crown className="h-5 w-5 text-chalk shrink-0" />
                    <div className="flex flex-wrap items-center gap-1.5 justify-end">
                      {plan.badgeText && (
                        <span className="border border-chalk bg-chalk px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-obsidian">
                          {plan.badgeText}
                        </span>
                      )}
                      {plan.discountPercent > 0 && (
                        <span className="border border-ash bg-charcoal px-2 py-0.5 font-mono text-[10px] font-bold text-chalk">
                          -{plan.discountPercent}% OFF
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-4 font-display text-2xl uppercase text-chalk">
                    {plan.name}
                  </h3>
                  {plan.description && (
                    <p className="mt-2 text-sm text-silver">
                      {plan.description}
                    </p>
                  )}

                  <div className="mt-6 border-y border-ash py-4">
                    {hasPromo && plan.originalPriceCents && (
                      <span className="block font-mono text-xs text-silver line-through">
                        De {formatCents(plan.originalPriceCents)}
                      </span>
                    )}
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-3xl font-bold text-chalk">
                        {formatCents(plan.priceCents)}
                      </span>
                      <span className="font-mono text-xs text-silver">
                        / mês
                      </span>
                    </div>
                    {savingsCents > 0 && (
                      <span className="mt-1 inline-block font-mono text-[11px] text-chalk">
                        Economize {formatCents(savingsCents)} por mês
                      </span>
                    )}
                  </div>

                  <ul className="mt-4 space-y-2 font-mono text-xs text-silver">
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-chalk shrink-0" />
                      {plan.creditsPerMonth} créditos válidos por 30 dias
                    </li>
                    <li className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-chalk shrink-0" />
                      Reserva rápida pelo site ou WhatsApp (/corte)
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlan(plan);
                    setSuccessMsg("");
                    setErrorMsg("");
                  }}
                  className="mt-6 w-full border-2 border-chalk bg-chalk py-3 font-mono text-xs font-bold uppercase tracking-wider text-obsidian transition hover:bg-obsidian hover:text-chalk"
                >
                  Assinar Plano
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {selectedPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/85 p-4 backdrop-blur-sm">
          <div className="manga-panel-white w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-ash pb-3">
              <h3 className="font-display text-2xl uppercase text-chalk">
                {selectedPlan.name}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="text-silver hover:text-chalk"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {successMsg ? (
              <div className="space-y-4">
                <p className="border border-chalk bg-obsidian p-4 font-mono text-xs text-chalk">
                  ✅ {successMsg}
                </p>
                <button
                  type="button"
                  onClick={() => setSelectedPlan(null)}
                  className="w-full border border-chalk bg-chalk py-2.5 font-mono text-xs font-bold uppercase text-obsidian"
                >
                  Fechar
                </button>
              </div>
            ) : (
              <form onSubmit={handleCheckout} className="space-y-4">
                <div>
                  <label className="mb-1 block font-mono text-xs uppercase text-silver">
                    Seu Nome
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border border-ash bg-obsidian px-3 py-2 font-mono text-sm text-chalk"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-xs uppercase text-silver">
                    WhatsApp
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="(41) 99999-9999"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full border border-ash bg-obsidian px-3 py-2 font-mono text-sm text-chalk"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMethod("PIX")}
                    className={`border py-2 font-mono text-xs uppercase ${
                      method === "PIX"
                        ? "border-chalk bg-chalk text-obsidian font-bold"
                        : "border-ash text-chalk"
                    }`}
                  >
                    Pix
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod("CREDIT_CARD")}
                    className={`border py-2 font-mono text-xs uppercase ${
                      method === "CREDIT_CARD"
                        ? "border-chalk bg-chalk text-obsidian font-bold"
                        : "border-ash text-chalk"
                    }`}
                  >
                    Cartão Crédito
                  </button>
                </div>

                {errorMsg && (
                  <p className="font-mono text-xs text-chalk">⚠️ {errorMsg}</p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full border-2 border-chalk bg-chalk py-3 font-mono text-xs font-bold uppercase text-obsidian"
                >
                  {loading
                    ? "Ativando..."
                    : `Confirmar (${formatCents(selectedPlan.priceCents)})`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
