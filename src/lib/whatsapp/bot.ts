import { PaymentMethod } from "@prisma/client";
import { prisma } from "../prisma";
import { formatCents, normalizePhone } from "../format";
import {
  createBooking,
  getAvailableSlotsForDate,
  upsertClientByPhone,
} from "../booking-service";
import { sendWhatsAppText } from "./provider";

interface BotContext {
  serviceId?: string;
  serviceName?: string;
  dateStr?: string;
  slots?: string[];
  chosenTime?: string;
}

function getMainMenuText(clientName: string, credits: number): string {
  const clubInfo =
    credits > 0
      ? `\n🔥 *Seu Plano Mensal:* ${credits} crédito(s) disponível(is)!\n`
      : "";

  return [
    `✂️ *ANDRADE BARBER (Renan Andrade)* — Salve, ${clientName}!`,
    clubInfo,
    `Comandos rápidos ou digite o número:`,
    `*1* ou */corte* — Agendar Horário`,
    `*2* ou */plano* — Plano Mensal (4 cortes por R$ 100)`,
    `*3* ou */status* — Meus Agendamentos + Comprovante PDF`,
    `*4* — Serviços, Preços e Endereço`,
    `*0* — Falar direto com o Renan Andrade`,
  ].join("\n");
}

function formatDateBr(dateStr: string): string {
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

function nextDaysList(count = 4): string[] {
  const list: string[] = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const dt = new Date(now);
    dt.setDate(now.getDate() + i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, "0");
    const d = String(dt.getDate()).padStart(2, "0");
    list.push(`${y}-${m}-${d}`);
  }
  return list;
}

export async function processWhatsAppIncoming(params: {
  rawPhone: string;
  pushName?: string;
  text: string;
}): Promise<string> {
  const phone = normalizePhone(params.rawPhone);
  const input = params.text.trim();
  const lower = input.toLowerCase();
  const shopPhone = normalizePhone(
    process.env.NEXT_PUBLIC_SHOP_WHATSAPP || "5541999990000"
  );

  // Comandos exclusivos do barbeiro para aprovar/recusar pagamento presencial
  if (
    phone === shopPhone &&
    (lower.startsWith("/aprovar ") || lower.startsWith("/recusar "))
  ) {
    const isApprove = lower.startsWith("/aprovar ");
    const code = input.split(/\s+/)[1]?.trim().toLowerCase();
    if (!code) return "";

    const pendingList = await prisma.appointment.findMany({
      where: { status: "PENDING_APPROVAL" },
      include: { client: true },
    });
    const target = pendingList.find((a) => a.id.toLowerCase().endsWith(code));

    if (!target) {
      const msg = `⚠️ Pedido *${code.toUpperCase()}* não encontrado ou já respondido.`;
      await sendWhatsAppText(phone, msg);
      return msg;
    }

    await prisma.appointment.update({
      where: { id: target.id },
      data: { status: isApprove ? "CONFIRMED" : "CANCELLED" },
    });

    const dt = target.startTime.toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    });

    if (isApprove) {
      await sendWhatsAppText(
        target.client.phone,
        `✅ *ANDRADE BARBER — Agendamento Aceito!*\nSalve *${target.client.name}*, seu horário em *${dt}* foi confirmado pelo Renan Andrade!`
      );
      const reply = `✅ Agendamento de *${target.client.name}* (${dt}) CONFIRMADO.`;
      await sendWhatsAppText(phone, reply);
      return reply;
    } else {
      await sendWhatsAppText(
        target.client.phone,
        `❌ *ANDRADE BARBER:* Olá *${target.client.name}*, seu horário em *${dt}* não pôde ser aceito. Escolha outro horário pelo site ou digite */corte*.`
      );
      const reply = `❌ Agendamento de *${target.client.name}* (${dt}) RECUSADO.`;
      await sendWhatsAppText(phone, reply);
      return reply;
    }
  }

  const client = await upsertClientByPhone(
    params.pushName || "Cliente",
    phone
  );

  let session = await prisma.whatsAppSession.findUnique({ where: { phone } });
  if (!session) {
    session = await prisma.whatsAppSession.create({
      data: { phone, step: "MENU", contextJson: "{}" },
    });
  }

  if (session.pausedUntil && session.pausedUntil > new Date()) {
    if (["menu", "voltar", "/menu", "\\menu"].includes(lower)) {
      await prisma.whatsAppSession.update({
        where: { phone },
        data: { pausedUntil: null, step: "MENU", contextJson: "{}" },
      });
    } else {
      return "";
    }
  }

  const activeSub = await prisma.clientSubscription.findFirst({
    where: {
      clientId: client.id,
      status: "ACTIVE",
      remainingCredits: { gt: 0 },
      expiresAt: { gt: new Date() },
    },
  });

  let effectiveInput = input;
  let effectiveStep = session.step;

  if (["/corte", "\\corte", "/agendar", "\\agendar"].includes(lower)) {
    effectiveStep = "MENU";
    effectiveInput = "1";
  } else if (["/plano", "\\plano", "/mensal", "\\mensal"].includes(lower)) {
    effectiveStep = "MENU";
    effectiveInput = "2";
  } else if (["/status", "\\status", "/comprovante"].includes(lower)) {
    effectiveStep = "MENU";
    effectiveInput = "3";
  } else if (
    ["menu", "oi", "ola", "olá", "inicio", "voltar", "/menu", "/ajuda"].includes(
      lower
    )
  ) {
    await prisma.whatsAppSession.update({
      where: { phone },
      data: { step: "MENU", contextJson: "{}" },
    });
    const reply = getMainMenuText(client.name, activeSub?.remainingCredits ?? 0);
    await sendWhatsAppText(phone, reply);
    return reply;
  }

  const ctx: BotContext = JSON.parse(session.contextJson || "{}");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  let reply = "";

  if (effectiveStep === "MENU") {
    if (effectiveInput === "1") {
      const services = await prisma.service.findMany({
        where: { active: true },
        orderBy: { sortOrder: "asc" },
      });
      const lines = services.map(
        (s, idx) =>
          `*${idx + 1}* — ${s.name} (${s.durationMinutes}min) • *${formatCents(s.priceCents)}*`
      );
      reply = `💈 *AGENDAR — ANDRADE BARBER*\nEscolha o serviço digitando o número:\n\n${lines.join("\n")}\n\nDigite o número ou *menu* para voltar.`;
      await prisma.whatsAppSession.update({
        where: { phone },
        data: { step: "BOOK_SERVICE", contextJson: "{}" },
      });
    } else if (effectiveInput === "2") {
      const plans = await prisma.subscriptionPlan.findMany({
        where: { active: true },
        orderBy: { sortOrder: "asc" },
      });
      const planLines = plans.map(
        (p) =>
          `• *${p.name}*: ${formatCents(p.priceCents)} (${p.discountPercent}% OFF)`
      );
      reply = [
        `🎟️ *PLANOS MENSAIS ANDRADE BARBER*`,
        activeSub
          ? `✅ Você já tem um plano ativo com *${activeSub.remainingCredits}* crédito(s)!`
          : `Pague uma vez por mês com desconto e agende sem gastar na hora:`,
        ``,
        ...planLines,
        ``,
        `Assine rápido no site: ${appUrl}/#planos`,
        `Digite *menu* para voltar.`,
      ].join("\n");
    } else if (effectiveInput === "3") {
      const upcoming = await prisma.appointment.findMany({
        where: {
          clientId: client.id,
          startTime: { gte: new Date(Date.now() - 24 * 60 * 60_000) },
        },
        include: { services: { include: { service: true } } },
        orderBy: { startTime: "asc" },
        take: 3,
      });
      if (upcoming.length === 0) {
        reply = `Você não tem horários recentes ou futuros.\nDigite */corte* para agendar!`;
      } else {
        const lines = upcoming.map((a) => {
          const dt = a.startTime.toLocaleString("pt-BR", {
            dateStyle: "short",
            timeStyle: "short",
          });
          const svcs = a.services.map((s) => s.service.name).join(" + ");
          return `• *${dt}* — ${svcs} (${a.status})\n  📄 Comprovante PDF: ${appUrl}/api/receipts/${a.id}`;
        });
        reply = `📅 *Seus Agendamentos & Comprovantes:*\n\n${lines.join("\n\n")}\n\nDigite *menu* para voltar.`;
      }
    } else if (effectiveInput === "4") {
      const services = await prisma.service.findMany({
        where: { active: true },
        orderBy: { sortOrder: "asc" },
      });
      const addr = process.env.NEXT_PUBLIC_SHOP_ADDRESS || "Andrade Barber";
      const list = services.map(
        (s) =>
          `• ${s.name}: *${formatCents(s.priceCents)}* (${s.durationMinutes}min)`
      );
      reply = [
        `📍 *ANDRADE BARBER (Renan Andrade)*`,
        `Endereço: ${addr}`,
        ``,
        `*Serviços:*`,
        ...list,
        ``,
        `Digite */corte* para agendar ou *menu* para voltar.`,
      ].join("\n");
    } else if (effectiveInput === "0") {
      const pausedUntil = new Date(Date.now() + 30 * 60_000);
      await prisma.whatsAppSession.update({
        where: { phone },
        data: { pausedUntil },
      });
      reply = `👊 Pode mandar sua mensagem ou áudio! O Renan Andrade já vai te responder por aqui. (Para reativar o robô depois, digite *menu*).`;
    } else {
      reply = getMainMenuText(client.name, activeSub?.remainingCredits ?? 0);
    }
  } else if (effectiveStep === "BOOK_SERVICE") {
    const services = await prisma.service.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
    });
    const idx = Number(effectiveInput) - 1;
    const chosen = services[idx];
    if (!chosen) {
      reply = `Opção inválida. Digite o número do serviço ou *menu*.`;
    } else {
      const days = nextDaysList(4);
      const dayLines = days.map((d, i) => `*${i + 1}* — ${formatDateBr(d)}`);
      await prisma.whatsAppSession.update({
        where: { phone },
        data: {
          step: "BOOK_DATE",
          contextJson: JSON.stringify({
            serviceId: chosen.id,
            serviceName: chosen.name,
          }),
        },
      });
      reply = `Boa escolha: *${chosen.name}* (${formatCents(chosen.priceCents)}).\n\n📅 *Escolha a data:*\n${dayLines.join("\n")}`;
    }
  } else if (effectiveStep === "BOOK_DATE") {
    const days = nextDaysList(4);
    const idx = Number(effectiveInput) - 1;
    const dateStr = days[idx];
    if (!dateStr || !ctx.serviceId) {
      reply = `Data inválida. Digite 1 a 4 ou *menu*.`;
    } else {
      const svc = await prisma.service.findUnique({ where: { id: ctx.serviceId } });
      const avail = await getAvailableSlotsForDate({
        dateStr,
        durationMinutes: svc?.durationMinutes ?? 30,
      });
      if (avail.slots.length === 0) {
        reply = `Sem horários livres em ${formatDateBr(dateStr)}. Escolha outro dia (1 a 4) ou digite *menu*.`;
      } else {
        const limited = avail.slots.slice(0, 12).map((s) => s.time);
        const slotLines = limited.map((t, i) => `*${i + 1}* — ${t}`);
        await prisma.whatsAppSession.update({
          where: { phone },
          data: {
            step: "BOOK_TIME",
            contextJson: JSON.stringify({ ...ctx, dateStr, slots: limited }),
          },
        });
        reply = `⏰ *Horários livres em ${formatDateBr(dateStr)}:*\n\n${slotLines.join("\n")}\n\nDigite o número do horário:`;
      }
    }
  } else if (effectiveStep === "BOOK_TIME") {
    const idx = Number(effectiveInput) - 1;
    const chosenTime = ctx.slots?.[idx];
    if (!chosenTime || !ctx.serviceId || !ctx.dateStr) {
      reply = `Horário inválido. Digite o número da lista ou *menu*.`;
    } else {
      await prisma.whatsAppSession.update({
        where: { phone },
        data: {
          step: "BOOK_PAYMENT",
          contextJson: JSON.stringify({ ...ctx, chosenTime }),
        },
      });
      const planOpt = activeSub
        ? `*4* — Usar Plano Mensal (${activeSub.remainingCredits} créditos)\n`
        : "";
      reply = [
        `💳 *Como deseja pagar?* (Nenhum dado de cartão é salvo aqui)`,
        ``,
        `*1* — Pix (QR Code / Copia e Cola)`,
        `*2* — Cartão Crédito/Débito (Link seguro PagBank)`,
        `*3* — Dinheiro / Pessoalmente na Barbearia (Sujeito a aprovação)`,
        planOpt,
      ]
        .filter(Boolean)
        .join("\n");
    }
  } else if (effectiveStep === "BOOK_PAYMENT") {
    let method: PaymentMethod = PaymentMethod.PIX;
    let useSubscription = false;

    if (effectiveInput === "1") method = PaymentMethod.PIX;
    else if (effectiveInput === "2") method = PaymentMethod.CREDIT_CARD;
    else if (effectiveInput === "3") method = PaymentMethod.CASH;
    else if (effectiveInput === "4" && activeSub) {
      method = PaymentMethod.SUBSCRIPTION_CREDIT;
      useSubscription = true;
    } else {
      reply = `Escolha 1 (Pix), 2 (Crédito), 3 (Débito/Dinheiro na barbearia)${activeSub ? " ou 4 (Plano Mensal)" : ""}.`;
      await sendWhatsAppText(phone, reply);
      return reply;
    }

    try {
      const booking = await createBooking({
        clientName: client.name,
        clientPhone: phone,
        serviceIds: [ctx.serviceId!],
        dateStr: ctx.dateStr!,
        timeStr: ctx.chosenTime!,
        paymentMethod: method,
        origin: "WHATSAPP",
        useSubscription,
      });

      await prisma.whatsAppSession.update({
        where: { phone },
        data: { step: "MENU", contextJson: "{}" },
      });

      const receiptUrl = `${appUrl}/api/receipts/${booking.appointment.id}`;

      if (booking.appointment.status === "PENDING_APPROVAL") {
        const shortCode = booking.appointment.id.slice(-6).toUpperCase();
        await sendWhatsAppText(
          shopPhone,
          [
            `🔔 *NOVO PEDIDO (PAGAMENTO PRESENCIAL)*`,
            `Cliente: *${client.name}* (${phone})`,
            `Serviço: *${ctx.serviceName}*`,
            `Data: *${formatDateBr(ctx.dateStr!)} às ${ctx.chosenTime}*`,
            `Responda: */aprovar ${shortCode}* ou */recusar ${shortCode}*`,
          ].join("\n")
        );
        reply = [
          `⏳ *SOLICITAÇÃO ENVIADA!*`,
          `Serviço: *${ctx.serviceName}*`,
          `Data: *${formatDateBr(ctx.dateStr!)} às ${ctx.chosenTime}*`,
          `Como o pagamento será presencial, o Renan Andrade vai confirmar seu horário por aqui em instantes!`,
        ].join("\n");
      } else {
        let payInfo = "";
        if (booking.usedSubscription) {
          payInfo = `🎟️ *1 crédito do seu Plano Mensal foi reservado!*`;
        } else if (booking.payment?.pixCopyPaste) {
          payInfo = `💠 *Pix Copia e Cola:*\n\`${booking.payment.pixCopyPaste}\``;
        } else if (booking.checkoutUrl) {
          payInfo = `💳 *Link seguro para Cartão de Crédito:*\n${booking.checkoutUrl}`;
        }

        reply = [
          `✅ *AGENDAMENTO CONFIRMADO!*`,
          `Serviço: *${ctx.serviceName}*`,
          `Data: *${formatDateBr(ctx.dateStr!)} às ${ctx.chosenTime}*`,
          payInfo,
          ``,
          `📄 *Comprovante PDF:* ${receiptUrl}`,
          `Te esperamos na Andrade Barber! ✂️🛹`,
        ].join("\n");
      }
    } catch (err) {
      reply = `❌ ${(err as Error).message}\nDigite */corte* para tentar novamente.`;
      await prisma.whatsAppSession.update({
        where: { phone },
        data: { step: "MENU", contextJson: "{}" },
      });
    }
  }

  if (reply) {
    await sendWhatsAppText(phone, reply);
  }
  return reply;
}
