import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/format";
import { sendWhatsAppText } from "@/lib/whatsapp/provider";

const RescheduleSchema = z.object({
  phone: z.string().min(10),
  dateStr: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeStr: z.string().regex(/^\d{2}:\d{2}$/),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = RescheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
    }

    const phone = normalizePhone(parsed.data.phone);
    const appt = await prisma.appointment.findUnique({
      where: { id },
      include: {
        client: true,
        payments: true,
        services: { include: { service: true } },
      },
    });

    if (!appt || appt.client.phone !== phone) {
      return NextResponse.json(
        { error: "Agendamento não encontrado" },
        { status: 404 }
      );
    }

    const isPaidOnlineOrSub =
      Boolean(appt.usedSubscriptionId) ||
      appt.payments.some(
        (p) =>
          p.status === "PAID" &&
          (p.method === "PIX" ||
            p.method === "CREDIT_CARD" ||
            p.method === "SUBSCRIPTION_CREDIT")
      );

    if (!isPaidOnlineOrSub) {
      return NextResponse.json(
        {
          error:
            "Remarcação direta pelo site é exclusiva para agendamentos pagos via Pix, Cartão de Crédito ou Plano Mensal.",
        },
        { status: 400 }
      );
    }

    if (appt.rescheduleCount >= 1) {
      return NextResponse.json(
        {
          error:
            "Você já utilizou sua única remarcação permitida (1x). Na 2ª falta o corte é perdido.",
        },
        { status: 400 }
      );
    }

    const [y, m, d] = parsed.data.dateStr.split("-").map(Number);
    const [hh, mm] = parsed.data.timeStr.split(":").map(Number);
    const startTime = new Date(y, m - 1, d, hh, mm, 0, 0);
    const endTime = new Date(
      startTime.getTime() + appt.totalDurationMin * 60_000
    );

    const conflict = await prisma.appointment.findFirst({
      where: {
        id: { not: appt.id },
        barberId: appt.barberId,
        status: {
          in: ["PENDING_APPROVAL", "SCHEDULED", "CONFIRMED", "IN_PROGRESS"],
        },
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
    });

    if (conflict) {
      return NextResponse.json(
        { error: "Horário ocupado. Escolha outro horário livre." },
        { status: 409 }
      );
    }

    const updated = await prisma.appointment.update({
      where: { id: appt.id },
      data: {
        startTime,
        endTime,
        status: "CONFIRMED",
        rescheduleCount: { increment: 1 },
      },
    });

    sendWhatsAppText(
      appt.client.phone,
      `🔄 *ANDRADE BARBER — Corte Remarcado (1/1)*\nOlá *${appt.client.name}*, seu corte foi remarcado para *${d}/${m}/${y} às ${parsed.data.timeStr}*.\n⚠️ Lembrete: esta foi sua remarcação única.`
    ).catch(() => {});

    return NextResponse.json({ appointment: updated });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Erro ao remarcar" },
      { status: 400 }
    );
  }
}
