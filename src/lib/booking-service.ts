import { EntryOrigin, PaymentMethod, Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { computeAvailableSlots, TimeSlot } from "./availability";
import { normalizePhone } from "./format";
import { createCardCheckoutLink, createPixCharge } from "./payments";

/**
 * Busca horarios livres para um barbeiro (ou primeiro disponivel) em uma data YYYY-MM-DD.
 */
export async function getAvailableSlotsForDate(params: {
  dateStr: string;
  durationMinutes: number;
  barberId?: string;
}): Promise<{ barberId: string; barberName: string; slots: TimeSlot[] }> {
  const [y, m, d] = params.dateStr.split("-").map(Number);
  const targetDate = new Date(y, m - 1, d);
  const dayOfWeek = targetDate.getDay();

  const barber = params.barberId
    ? await prisma.barberProfile.findUnique({ where: { id: params.barberId } })
    : await prisma.barberProfile.findFirst({
        where: { active: true },
        orderBy: { sortOrder: "asc" },
      });

  if (!barber) {
    return { barberId: "", barberName: "Andrade", slots: [] };
  }

  const [dayOverride, businessHour] = await Promise.all([
    prisma.dayOverride.findUnique({ where: { dateStr: params.dateStr } }),
    prisma.businessHour.findUnique({ where: { dayOfWeek } }),
  ]);

  const schedule = dayOverride ?? businessHour;

  if (!schedule || !schedule.isOpen) {
    return { barberId: barber.id, barberName: barber.displayName, slots: [] };
  }

  const dayStart = new Date(y, m - 1, d, 0, 0, 0, 0);
  const dayEnd = new Date(y, m - 1, d, 23, 59, 59, 999);

  const [appointments, blocks] = await Promise.all([
    prisma.appointment.findMany({
      where: {
        barberId: barber.id,
        startTime: { gte: dayStart, lte: dayEnd },
        status: { in: ["PENDING_APPROVAL", "SCHEDULED", "CONFIRMED", "IN_PROGRESS"] },
      },
      select: { startTime: true, endTime: true },
    }),
    prisma.timeBlock.findMany({
      where: {
        OR: [{ barberId: barber.id }, { barberId: null }],
        startTime: { lte: dayEnd },
        endTime: { gte: dayStart },
      },
    }),
  ]);

  const busyIntervals = [
    ...appointments.map((a) => ({
      startMinutes: a.startTime.getHours() * 60 + a.startTime.getMinutes(),
      endMinutes: a.endTime.getHours() * 60 + a.endTime.getMinutes(),
    })),
    ...blocks.map((b) => ({
      startMinutes:
        b.startTime < dayStart
          ? 0
          : b.startTime.getHours() * 60 + b.startTime.getMinutes(),
      endMinutes:
        b.endTime > dayEnd
          ? 24 * 60
          : b.endTime.getHours() * 60 + b.endTime.getMinutes(),
    })),
  ];

  const now = new Date();
  const isToday =
    now.getFullYear() === y && now.getMonth() === m - 1 && now.getDate() === d;
  const minStartMinutes = isToday
    ? now.getHours() * 60 + now.getMinutes() + 15
    : 0;

  const slots = computeAvailableSlots({
    isOpen: schedule.isOpen,
    openTime: schedule.openTime,
    closeTime: schedule.closeTime,
    breakStart: schedule.breakStart ?? "12:00",
    breakEnd: schedule.breakEnd ?? "13:00",
    durationMinutes: params.durationMinutes,
    stepMinutes: 60,
    busyIntervals,
    minStartMinutes,
  });

  return { barberId: barber.id, barberName: barber.displayName, slots };
}

/**
 * Cria ou localiza cliente pelo telefone normalizado.
 */
export async function upsertClientByPhone(name: string, rawPhone: string) {
  const phone = normalizePhone(rawPhone);
  if (!phone || phone.length < 10) {
    throw new Error("Telefone inválido");
  }

  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) {
    if (name && name.trim().length > 1 && existing.name !== name.trim()) {
      return prisma.user.update({
        where: { id: existing.id },
        data: { name: name.trim() },
      });
    }
    return existing;
  }

  return prisma.user.create({
    data: {
      name: name.trim() || "Cliente",
      phone,
      role: "CLIENT",
    },
  });
}

/**
 * Cria agendamento com validacao de conflito, suporte a credito de Plano Mensal e Pix.
 */
export async function createBooking(input: {
  clientName: string;
  clientPhone: string;
  barberId?: string;
  serviceIds: string[];
  dateStr: string;
  timeStr: string;
  paymentMethod: PaymentMethod;
  origin: EntryOrigin;
  useSubscription?: boolean;
  notes?: string;
}) {
  const client = await upsertClientByPhone(input.clientName, input.clientPhone);

  const services = await prisma.service.findMany({
    where: { id: { in: input.serviceIds }, active: true },
  });
  if (services.length === 0) {
    throw new Error("Selecione ao menos um serviço válido.");
  }

  const totalDurationMin = services.reduce(
    (sum, s) => sum + s.durationMinutes,
    0
  );
  const totalPriceCents = services.reduce((sum, s) => sum + s.priceCents, 0);

  const barber = input.barberId
    ? await prisma.barberProfile.findUnique({ where: { id: input.barberId } })
    : await prisma.barberProfile.findFirst({
        where: { active: true },
        orderBy: { sortOrder: "asc" },
      });

  if (!barber) throw new Error("Nenhum barbeiro disponível.");

  const [y, m, d] = input.dateStr.split("-").map(Number);
  const [hh, mm] = input.timeStr.split(":").map(Number);
  const startTime = new Date(y, m - 1, d, hh, mm, 0, 0);
  const endTime = new Date(startTime.getTime() + totalDurationMin * 60_000);

  // Verifica conflito de horario no banco
  const conflict = await prisma.appointment.findFirst({
    where: {
      barberId: barber.id,
      status: { in: ["PENDING_APPROVAL", "SCHEDULED", "CONFIRMED", "IN_PROGRESS"] },
      startTime: { lt: endTime },
      endTime: { gt: startTime },
    },
  });
  if (conflict) {
    throw new Error("Este horário acabou de ser ocupado. Escolha outro.");
  }

  // Verifica assinatura mensal ativa se solicitado
  let activeSub = null;
  if (
    input.useSubscription ||
    input.paymentMethod === PaymentMethod.SUBSCRIPTION_CREDIT
  ) {
    activeSub = await prisma.clientSubscription.findFirst({
      where: {
        clientId: client.id,
        status: "ACTIVE",
        remainingCredits: { gt: 0 },
        expiresAt: { gt: new Date() },
      },
      orderBy: { expiresAt: "asc" },
    });
    if (!activeSub) {
      throw new Error(
        "Você não possui créditos ativos no Plano Mensal no momento."
      );
    }
  }

  const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    if (activeSub) {
      await tx.clientSubscription.update({
        where: { id: activeSub.id },
        data: { remainingCredits: { decrement: 1 } },
      });
    }

    const isInPersonApproval =
      !activeSub && input.paymentMethod === PaymentMethod.CASH;

    const appointment = await tx.appointment.create({
      data: {
        clientId: client.id,
        barberId: barber.id,
        startTime,
        endTime,
        totalPriceCents: activeSub ? 0 : totalPriceCents,
        totalDurationMin,
        status: activeSub
          ? "CONFIRMED"
          : isInPersonApproval
          ? "PENDING_APPROVAL"
          : "SCHEDULED",
        origin: input.origin,
        usedSubscriptionId: activeSub?.id ?? null,
        notes: input.notes,
        services: {
          create: services.map((s) => ({
            serviceId: s.id,
            priceCents: s.priceCents,
            durationMinutes: s.durationMinutes,
          })),
        },
      },
      include: {
        client: true,
        barber: true,
        services: { include: { service: true } },
      },
    });

    let payment = null;
    if (activeSub) {
      payment = await tx.payment.create({
        data: {
          clientId: client.id,
          appointmentId: appointment.id,
          clientSubscriptionId: activeSub.id,
          amountCents: 0,
          method: PaymentMethod.SUBSCRIPTION_CREDIT,
          status: "PAID",
          provider: "SUBSCRIPTION",
          paidAt: new Date(),
        },
      });
    } else if (input.paymentMethod === PaymentMethod.PIX) {
      const pix = await createPixCharge({
        amountCents: totalPriceCents,
        description: `Andrade Barber - ${services.map((s) => s.name).join(", ")}`,
        payerName: client.name,
        payerPhone: client.phone,
        referenceId: appointment.id,
      });

      payment = await tx.payment.create({
        data: {
          clientId: client.id,
          appointmentId: appointment.id,
          amountCents: totalPriceCents,
          method: input.paymentMethod,
          status: "PENDING",
          provider: pix.provider,
          externalId: pix.externalId,
          pixCopyPaste: pix.pixCopyPaste,
        },
      });
    } else {
      const checkout =
        input.paymentMethod === PaymentMethod.CREDIT_CARD ||
        input.paymentMethod === PaymentMethod.DEBIT_CARD
          ? await createCardCheckoutLink({
              amountCents: totalPriceCents,
              description: `Andrade Barber - ${services.map((s) => s.name).join(", ")}`,
              payerName: client.name,
              payerPhone: client.phone,
              referenceId: appointment.id,
            })
          : null;

      payment = await tx.payment.create({
        data: {
          clientId: client.id,
          appointmentId: appointment.id,
          amountCents: totalPriceCents,
          method: input.paymentMethod,
          status: "PENDING",
          provider: checkout?.provider || "MANUAL",
          externalId: checkout?.externalId,
        },
      });
      return {
        appointment,
        payment,
        checkoutUrl: checkout?.checkoutUrl || null,
        usedSubscription: false,
      };
    }

    return {
      appointment,
      payment,
      checkoutUrl: null,
      usedSubscription: Boolean(activeSub),
    };
  });

  return result;
}
