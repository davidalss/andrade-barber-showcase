"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Calendar,
  Check,
  Clock,
  Copy,
  CreditCard,
  QrCode,
  Sparkles,
} from "lucide-react";
import { formatCents } from "@/lib/format";
import { toggleSmartServiceSelection } from "@/lib/service-selection";
import type { PublicService } from "./ServicesSection";

interface Barber {
  id: string;
  displayName: string;
  specialty: string | null;
}

interface Slot {
  time: string;
}

export function BookingWizard({
  services,
  barbers,
}: {
  services: PublicService[];
  barbers: Barber[];
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(
    services[0] ? [services[0].id] : []
  );
  const [comboNotice, setComboNotice] = useState<string | null>(null);
  const [barberId, setBarberId] = useState<string>(barbers[0]?.id || "");
  const [dateStr, setDateStr] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  });
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [chosenTime, setChosenTime] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<
    "PIX" | "CREDIT_CARD" | "DEBIT_CARD" | "CASH" | "SUBSCRIPTION_CREDIT"
  >("PIX");
  const [activeCredits, setActiveCredits] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<{
    appointmentId: string;
    status: string;
    pixCopyPaste?: string | null;
    checkoutUrl?: string | null;
    receiptUrl: string;
    qrDataUrl?: string;
    usedSubscription?: boolean;
    time: string;
    date: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const selectedServices = services.filter((s) => selectedIds.includes(s.id));
  const totalMinutes = selectedServices.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );
  const totalPriceCents = selectedServices.reduce(
    (sum, s) => sum + s.priceCents,
    0
  );

  useEffect(() => {
    if (!dateStr || totalMinutes <= 0) return;
    setLoadingSlots(true);
    setChosenTime("");
    fetch(
      `/api/availability?date=${dateStr}&duration=${totalMinutes}&barberId=${barberId}`
    )
      .then((r) => r.json())
      .then((data) => {
        setSlots(data.slots || []);
      })
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [dateStr, totalMinutes, barberId]);

  // Verifica se o telefone ja tem Plano Mensal ativo
  async function checkClientPlan(phoneValue: string) {
    const digits = phoneValue.replace(/\D/g, "");
    if (digits.length < 10) {
      setActiveCredits(0);
      return;
    }
    try {
      const res = await fetch("/api/client/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneValue }),
      });
      const data = await res.json();
      if (data.found) {
        if (!clientName && data.client?.name) setClientName(data.client.name);
        const creds = data.activeSubscription?.remainingCredits || 0;
        setActiveCredits(creds);
        if (creds > 0) setPaymentMethod("SUBSCRIPTION_CREDIT");
      } else {
        setActiveCredits(0);
      }
    } catch {
      // ignore
    }
  }

  function toggleService(id: string) {
    const result = toggleSmartServiceSelection(selectedIds, id, services);
    setSelectedIds(result.ids);
    setComboNotice(result.notice);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!chosenTime) {
      setError("Escolha um horário disponível.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName,
          clientPhone,
          barberId: barberId || undefined,
          serviceIds: selectedIds,
          dateStr,
          timeStr: chosenTime,
          paymentMethod,
          useSubscription: paymentMethod === "SUBSCRIPTION_CREDIT",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível agendar.");
        return;
      }

      let qrDataUrl = "";
      if (data.payment?.pixCopyPaste) {
        qrDataUrl = await QRCode.toDataURL(data.payment.pixCopyPaste, {
          width: 220,
          margin: 1,
        });
      }

      setConfirmation({
        appointmentId: data.appointment.id,
        status: data.appointment.status,
        pixCopyPaste: data.payment?.pixCopyPaste,
        checkoutUrl: data.checkoutUrl,
        receiptUrl: data.receiptUrl || `/api/receipts/${data.appointment.id}`,
        qrDataUrl,
        usedSubscription: data.usedSubscription,
        time: chosenTime,
        date: dateStr,
      });
    } catch {
      setError("Erro de conexão ao agendar.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="agendar"
      className="relative border-b border-ash bg-obsidian py-16"
    >
      <div
        className="absolute inset-0 opacity-10 bg-cover bg-center"
        style={{ backgroundImage: "url('/images/skate-wall.jpg')" }}
      />
      <div className="relative mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mb-10">
          <span className="font-mono text-xs uppercase tracking-[0.25em] text-silver">
            // Horário Marcado
          </span>
          <h2 className="font-display text-4xl uppercase tracking-wide text-chalk sm:text-5xl">
            Agende seu Corte
          </h2>
        </div>

        {confirmation ? (
          <div className="manga-panel-white p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center bg-chalk text-obsidian">
                <Check className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-display text-2xl uppercase text-chalk">
                  {confirmation.status === "PENDING_APPROVAL"
                    ? "Solicitação Enviada ao Barbeiro!"
                    : "Horário Garantido!"}
                </h3>
                <p className="font-mono text-xs text-silver">
                  {confirmation.date.split("-").reverse().join("/")} às{" "}
                  {confirmation.time} •{" "}
                  {confirmation.status === "PENDING_APPROVAL"
                    ? "Aguardando confirmação do Renan Andrade no WhatsApp"
                    : "Confirmação enviada no seu WhatsApp"}
                </p>
              </div>
            </div>

            {confirmation.usedSubscription ? (
              <div className="border border-ash bg-charcoal p-4 font-mono text-sm text-chalk">
                <Sparkles className="inline h-4 w-4 mr-2" />1 crédito do seu
                Plano Mensal foi reservado automaticamente.
              </div>
            ) : confirmation.pixCopyPaste ? (
              <div className="grid gap-6 sm:grid-cols-2 items-center border border-ash bg-charcoal p-5">
                {confirmation.qrDataUrl && (
                  <div className="flex justify-center bg-chalk p-3 w-fit mx-auto">
                    <img
                      src={confirmation.qrDataUrl}
                      alt="QR Code Pix"
                      className="h-44 w-44"
                    />
                  </div>
                )}
                <div className="space-y-3">
                  <p className="font-mono text-xs uppercase text-silver">
                    Pix Copia e Cola ({formatCents(totalPriceCents)})
                  </p>
                  <div className="break-all border border-ash bg-obsidian p-3 font-mono text-[11px] text-silver">
                    {confirmation.pixCopyPaste}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        confirmation.pixCopyPaste || ""
                      );
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                    className="inline-flex items-center gap-2 border border-chalk bg-chalk px-4 py-2 font-mono text-xs font-bold uppercase text-obsidian"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {copied ? "Copiado!" : "Copiar Código Pix"}
                  </button>
                </div>
              </div>
            ) : confirmation.checkoutUrl ? (
              <div className="border border-ash bg-charcoal p-4 space-y-3">
                <p className="font-mono text-xs text-silver">
                  Para sua segurança, nenhum dado de cartão é salvo aqui. Conclua
                  o pagamento diretamente na API segura:
                </p>
                <a
                  href={confirmation.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block border-2 border-chalk bg-chalk px-5 py-2.5 font-mono text-xs font-bold uppercase text-obsidian"
                >
                  Pagar com Cartão (Checkout Seguro)
                </a>
              </div>
            ) : (
              <div className="border border-ash bg-charcoal p-4 font-mono text-xs text-silver space-y-1">
                <p className="text-chalk font-bold">
                  Pagamento presencial (Débito / Dinheiro na barbearia)
                </p>
                <p>
                  Uma mensagem foi enviada para o WhatsApp da barbearia. Assim
                  que o Renan Andrade aceitar, você receberá a confirmação no
                  seu WhatsApp!
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <a
                href={confirmation.receiptUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="border-2 border-chalk bg-chalk px-5 py-2.5 font-mono text-xs font-bold uppercase text-obsidian"
              >
                Baixar Comprovante PDF
              </a>
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setChosenTime("");
                }}
                className="border border-ash px-5 py-2.5 font-mono text-xs uppercase text-chalk hover:border-chalk"
              >
                Fazer outro agendamento
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="manga-panel p-6 sm:p-8 space-y-8">
            {/* 1. Servicos */}
            <div className="space-y-3">
              <label className="block font-mono text-xs uppercase tracking-widest text-silver">
                1. Escolha o(s) serviço(s)
              </label>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {services.map((s) => {
                  const active = selectedIds.includes(s.id);
                  return (
                    <button
                      type="button"
                      key={s.id}
                      onClick={() => toggleService(s.id)}
                      className={`flex items-center justify-between border p-3 text-left transition ${
                        active
                          ? "border-chalk bg-chalk text-obsidian"
                          : "border-ash bg-obsidian text-chalk hover:border-silver"
                      }`}
                    >
                      <div>
                        <span className="block font-mono text-xs font-bold uppercase">
                          {s.name}
                        </span>
                        <span
                          className={`font-mono text-[11px] ${
                            active ? "text-obsidian/80" : "text-silver"
                          }`}
                        >
                          {s.durationMinutes} min
                        </span>
                      </div>
                      <div className="text-right">
                        {s.originalPriceCents &&
                          s.originalPriceCents > s.priceCents && (
                            <span
                              className={`block font-mono text-[10px] line-through ${
                                active ? "text-obsidian/60" : "text-silver"
                              }`}
                            >
                              {formatCents(s.originalPriceCents)}
                            </span>
                          )}
                        <span className="font-mono text-xs font-bold">
                          {formatCents(s.priceCents)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between border-t border-ash pt-3 font-mono text-xs text-silver">
                <span>Duração total: {totalMinutes} min</span>
                <span className="text-sm font-bold text-chalk">
                  Total: {formatCents(totalPriceCents)}
                </span>
              </div>
              {comboNotice && (
                <p className="border border-ash bg-obsidian px-3 py-2 font-mono text-[11px] text-chalk">
                  ⚡ {comboNotice}
                </p>
              )}
            </div>

            {/* 2. Barbeiro + Data */}
            <div className="grid gap-4 sm:grid-cols-2">
              {barbers.length > 0 && (
                <div>
                  <label className="mb-2 block font-mono text-xs uppercase tracking-widest text-silver">
                    2. Profissional
                  </label>
                  <select
                    value={barberId}
                    onChange={(e) => setBarberId(e.target.value)}
                    className="w-full border border-ash bg-obsidian px-3 py-2.5 font-mono text-sm text-chalk focus:border-chalk focus:outline-none"
                  >
                    {barbers.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-2 block font-mono text-xs uppercase tracking-widest text-silver">
                  <Calendar className="inline h-3.5 w-3.5 mr-1" />
                  Data
                </label>
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="w-full border border-ash bg-obsidian px-3 py-2.5 font-mono text-sm text-chalk focus:border-chalk focus:outline-none"
                />
              </div>
            </div>

            {/* 3. Horarios Livres */}
            <div className="space-y-3">
              <label className="block font-mono text-xs uppercase tracking-widest text-silver">
                <Clock className="inline h-3.5 w-3.5 mr-1" />
                3. Horários disponíveis
              </label>
              {loadingSlots ? (
                <p className="font-mono text-xs text-silver">
                  Calculando horários livres...
                </p>
              ) : slots.length === 0 ? (
                <p className="border border-ash bg-obsidian p-4 font-mono text-xs text-silver">
                  Sem horários disponíveis nesta data. Tente outro dia ou entre na
                  fila presencial!
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 md:grid-cols-8">
                  {slots.map((slot) => (
                    <button
                      type="button"
                      key={slot.time}
                      onClick={() => setChosenTime(slot.time)}
                      className={`border py-2 font-mono text-xs font-bold transition ${
                        chosenTime === slot.time
                          ? "border-chalk bg-chalk text-obsidian"
                          : "border-ash bg-obsidian text-chalk hover:border-silver"
                      }`}
                    >
                      {slot.time}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Seus Dados + Pagamento */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block font-mono text-xs uppercase tracking-widest text-silver">
                  Seu WhatsApp
                </label>
                <input
                  type="tel"
                  required
                  placeholder="(11) 99999-9999"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  onBlur={(e) => checkClientPlan(e.target.value)}
                  className="w-full border border-ash bg-obsidian px-3 py-2.5 font-mono text-sm text-chalk placeholder:text-silver/40 focus:border-chalk focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-2 block font-mono text-xs uppercase tracking-widest text-silver">
                  Seu Nome
                </label>
                <input
                  type="text"
                  required
                  placeholder="Como quer ser chamado"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full border border-ash bg-obsidian px-3 py-2.5 font-mono text-sm text-chalk placeholder:text-silver/40 focus:border-chalk focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="block font-mono text-xs uppercase tracking-widest text-silver">
                4. Forma de Pagamento
              </label>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {activeCredits > 0 && (
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("SUBSCRIPTION_CREDIT")}
                    className={`border p-3 text-left font-mono text-xs transition ${
                      paymentMethod === "SUBSCRIPTION_CREDIT"
                        ? "border-chalk bg-chalk text-obsidian font-bold"
                        : "border-ash bg-obsidian text-chalk"
                    }`}
                  >
                    <Sparkles className="h-4 w-4 mb-1" />
                    Plano Mensal ({activeCredits} créd.)
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPaymentMethod("PIX")}
                  className={`border p-3 text-left font-mono text-xs transition ${
                    paymentMethod === "PIX"
                      ? "border-chalk bg-chalk text-obsidian font-bold"
                      : "border-ash bg-obsidian text-chalk"
                  }`}
                >
                  <QrCode className="h-4 w-4 mb-1" />
                  Pix (QR Code)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("CREDIT_CARD")}
                  className={`border p-3 text-left font-mono text-xs transition ${
                    paymentMethod === "CREDIT_CARD"
                      ? "border-chalk bg-chalk text-obsidian font-bold"
                      : "border-ash bg-obsidian text-chalk"
                  }`}
                >
                  <CreditCard className="h-4 w-4 mb-1" />
                  Crédito (Online API)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("DEBIT_CARD")}
                  className={`border p-3 text-left font-mono text-xs transition ${
                    paymentMethod === "DEBIT_CARD"
                      ? "border-chalk bg-chalk text-obsidian font-bold"
                      : "border-ash bg-obsidian text-chalk"
                  }`}
                >
                  <CreditCard className="h-4 w-4 mb-1" />
                  Débito (Online API)
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("CASH")}
                  className={`border p-3 text-left font-mono text-xs transition ${
                    paymentMethod === "CASH"
                      ? "border-chalk bg-chalk text-obsidian font-bold"
                      : "border-ash bg-obsidian text-chalk"
                  }`}
                >
                  <CreditCard className="h-4 w-4 mb-1" />
                  Dinheiro / Pessoalmente
                </button>
              </div>
            </div>

            {error && (
              <div className="border border-chalk bg-obsidian p-3 font-mono text-xs text-chalk">
                ⚠️ {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full border-2 border-chalk bg-chalk py-4 font-mono text-sm font-bold uppercase tracking-widest text-obsidian transition hover:bg-obsidian hover:text-chalk disabled:opacity-50"
            >
              {submitting ? "Confirmando..." : "Confirmar Agendamento"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
