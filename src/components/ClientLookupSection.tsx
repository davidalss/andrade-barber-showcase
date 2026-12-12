"use client";

import { useState } from "react";
import { Search, Calendar, Sparkles, RefreshCw, X } from "lucide-react";

interface LookupAppointment {
  id: string;
  startTime: string;
  status: string;
  rescheduleCount: number;
  totalDurationMin: number;
  usedSubscriptionId: string | null;
  services: Array<{ service: { name: string } }>;
  payments: Array<{ status: string; method: string }>;
}

interface LookupResult {
  found: boolean;
  client?: { name: string; phone: string };
  activeSubscription?: {
    remainingCredits: number;
    totalCredits: number;
    expiresAt: string;
    plan: { name: string };
  } | null;
  appointments?: LookupAppointment[];
}

export function ClientLookupSection() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<LookupResult | null>(null);

  // Reschedule modal state
  const [rescheduling, setRescheduling] = useState<LookupAppointment | null>(
    null
  );
  const [newDate, setNewDate] = useState("");
  const [slots, setSlots] = useState<Array<{ time: string }>>([]);
  const [chosenTime, setChosenTime] = useState("");
  const [rescheduleMsg, setRescheduleMsg] = useState("");
  const [rescheduleErr, setRescheduleErr] = useState("");

  async function fetchLookup() {
    setLoading(true);
    try {
      const res = await fetch("/api/client/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      setResult(data);
    } finally {
      setLoading(false);
    }
  }

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    await fetchLookup();
  }

  async function loadSlotsForReschedule(dateStr: string, duration: number) {
    setNewDate(dateStr);
    setChosenTime("");
    if (!dateStr) return;
    const res = await fetch(
      `/api/availability?date=${dateStr}&duration=${duration}`
    );
    const data = await res.json();
    setSlots(data.slots || []);
  }

  async function handleRescheduleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rescheduling || !newDate || !chosenTime) return;
    setRescheduleErr("");
    setRescheduleMsg("");
    const res = await fetch(`/api/bookings/${rescheduling.id}/reschedule`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone,
        dateStr: newDate,
        timeStr: chosenTime,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setRescheduleErr(data.error || "Não foi possível remarcar.");
      return;
    }
    setRescheduleMsg("Corte remarcado com sucesso (1/1)!");
    setRescheduling(null);
    await fetchLookup();
  }

  return (
    <section id="meus-cortes" className="bg-charcoal py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="manga-panel p-6 sm:p-8 space-y-6">
          <div>
            <span className="font-mono text-xs uppercase tracking-[0.25em] text-silver">
              // Área do Cliente (Sem Senha)
            </span>
            <h2 className="font-display text-3xl uppercase text-chalk sm:text-4xl">
              Consultar Meus Cortes, Plano &amp; Remarcar
            </h2>
          </div>

          <form onSubmit={handleLookup} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Digite seu WhatsApp (ex: 41 99999-0000)"
              className="flex-1 border border-ash bg-obsidian px-4 py-3 font-mono text-sm text-chalk focus:border-chalk focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 border-2 border-chalk bg-chalk px-6 py-3 font-mono text-xs font-bold uppercase text-obsidian"
            >
              <Search className="h-4 w-4" />
              {loading ? "Buscando..." : "Consultar"}
            </button>
          </form>

          {rescheduleMsg && (
            <p className="border border-chalk bg-obsidian p-3 font-mono text-xs text-chalk">
              ✅ {rescheduleMsg}
            </p>
          )}

          {result && !result.found && (
            <p className="font-mono text-xs text-silver">
              Nenhum cadastro encontrado com este número ainda. Faça seu primeiro
              agendamento acima!
            </p>
          )}

          {result?.found && result.client && (
            <div className="space-y-4 border-t border-ash pt-5">
              <p className="font-mono text-sm text-chalk">
                Salve, <strong>{result.client.name}</strong>!
              </p>

              {result.activeSubscription && (
                <div className="border border-chalk bg-obsidian p-4 font-mono text-xs text-chalk">
                  <Sparkles className="inline h-4 w-4 mr-2" />
                  <strong>{result.activeSubscription.plan.name}:</strong>{" "}
                  {result.activeSubscription.remainingCredits} de{" "}
                  {result.activeSubscription.totalCredits} créditos disponíveis
                  (válido até{" "}
                  {new Date(
                    result.activeSubscription.expiresAt
                  ).toLocaleDateString("pt-BR")}
                  )
                </div>
              )}

              <div className="space-y-2">
                <span className="font-mono text-xs uppercase text-silver">
                  <Calendar className="inline h-3.5 w-3.5 mr-1" />
                  Seus Agendamentos
                </span>
                {!result.appointments?.length ? (
                  <p className="font-mono text-xs text-silver">
                    Nenhum horário recente ou futuro marcado.
                  </p>
                ) : (
                  result.appointments.map((a) => {
                    const isPaidOnline =
                      Boolean(a.usedSubscriptionId) ||
                      a.payments.some(
                        (p) =>
                          p.status === "PAID" &&
                          ["PIX", "CREDIT_CARD", "SUBSCRIPTION_CREDIT"].includes(
                            p.method
                          )
                      );
                    const canReschedule =
                      a.status === "NO_SHOW" &&
                      isPaidOnline &&
                      a.rescheduleCount === 0;
                    const lostCut =
                      a.status === "NO_SHOW" && a.rescheduleCount >= 1;

                    return (
                      <div
                        key={a.id}
                        className="flex flex-wrap items-center justify-between gap-2 border border-ash bg-obsidian px-3 py-2.5 font-mono text-xs"
                      >
                        <span className="text-chalk">
                          {new Date(a.startTime).toLocaleString("pt-BR", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}{" "}
                          • {a.services.map((s) => s.service.name).join(" + ")}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          {canReschedule && (
                            <button
                              type="button"
                              onClick={() => {
                                setRescheduling(a);
                                setRescheduleErr("");
                                setNewDate("");
                                setSlots([]);
                              }}
                              className="inline-flex items-center gap-1 border border-chalk bg-chalk px-2.5 py-0.5 text-[10px] font-bold uppercase text-obsidian"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Remarcar (1x)
                            </button>
                          )}
                          {lostCut && (
                            <span className="border border-ash px-2 py-0.5 text-[10px] uppercase text-silver">
                              Corte perdido (2ª falta)
                            </span>
                          )}
                          <a
                            href={`/api/receipts/${a.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="border border-chalk bg-chalk px-2 py-0.5 text-[10px] font-bold uppercase text-obsidian"
                          >
                            PDF
                          </a>
                          <span className="border border-ash px-2 py-0.5 text-[10px] uppercase text-silver">
                            {a.status === "PENDING_APPROVAL"
                              ? "Aguardando Barbeiro"
                              : a.status === "NO_SHOW"
                              ? "Não Compareceu"
                              : a.status}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {rescheduling && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/85 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleRescheduleSubmit}
            className="manga-panel-white w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-ash pb-3">
              <h3 className="font-display text-xl uppercase text-chalk">
                Remarcar Corte (1ª e única vez)
              </h3>
              <button
                type="button"
                onClick={() => setRescheduling(null)}
                className="text-silver hover:text-chalk"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="font-mono text-[11px] text-silver">
              Você pode remarcar este corte pago 1 vez. Se faltar novamente, o
              corte é perdido.
            </p>
            <div>
              <label className="mb-1 block font-mono text-xs uppercase text-silver">
                Nova Data
              </label>
              <input
                type="date"
                required
                value={newDate}
                onChange={(e) =>
                  loadSlotsForReschedule(
                    e.target.value,
                    rescheduling.totalDurationMin
                  )
                }
                className="w-full border border-ash bg-obsidian px-3 py-2 font-mono text-xs text-chalk"
              />
            </div>
            {slots.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {slots.map((s) => (
                  <button
                    type="button"
                    key={s.time}
                    onClick={() => setChosenTime(s.time)}
                    className={`border py-1.5 font-mono text-xs ${
                      chosenTime === s.time
                        ? "border-chalk bg-chalk text-obsidian font-bold"
                        : "border-ash text-chalk"
                    }`}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            )}
            {rescheduleErr && (
              <p className="font-mono text-xs text-chalk">⚠️ {rescheduleErr}</p>
            )}
            <button
              type="submit"
              disabled={!chosenTime}
              className="w-full border border-chalk bg-chalk py-2.5 font-mono text-xs font-bold uppercase text-obsidian disabled:opacity-50"
            >
              Confirmar Remarcação
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
