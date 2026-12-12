import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { upsertClientByPhone } from "@/lib/booking-service";
import { sendWhatsAppText } from "@/lib/whatsapp/provider";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const entries = await prisma.queueEntry.findMany({
      where: { status: { in: ["WAITING", "CALLED", "IN_PROGRESS"] } },
      include: { client: { select: { name: true } } },
      orderBy: { createdAt: "asc" },
    });

    const waiting = entries.filter(
      (e) => e.status === "WAITING" || e.status === "CALLED"
    );
    const estimatedWaitMinutes = waiting.reduce(
      (sum, e) => sum + e.estimatedMinutes,
      0
    );

    return NextResponse.json({
      count: waiting.length,
      inProgressCount: entries.filter((e) => e.status === "IN_PROGRESS").length,
      estimatedWaitMinutes,
      queue: entries.map((e, index) => ({
        id: e.id,
        position: index + 1,
        firstName: e.client.name.split(" ")[0],
        serviceSummary: e.serviceSummary,
        status: e.status,
        estimatedMinutes: e.estimatedMinutes,
      })),
    });
  } catch (err) {
    console.error("GET /api/queue error:", err);
    return NextResponse.json({ error: "Erro ao consultar fila" }, { status: 500 });
  }
}

const JoinQueueSchema = z.object({
  clientName: z.string().min(2, "Informe seu nome"),
  clientPhone: z.string().min(10, "Informe um WhatsApp válido"),
  serviceIds: z.array(z.string()).min(1, "Escolha ao menos 1 serviço"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = JoinQueueSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos" },
        { status: 400 }
      );
    }

    const client = await upsertClientByPhone(
      parsed.data.clientName,
      parsed.data.clientPhone
    );

    // Impede entrada duplicada se ja estiver aguardando
    const alreadyInQueue = await prisma.queueEntry.findFirst({
      where: {
        clientId: client.id,
        status: { in: ["WAITING", "CALLED", "IN_PROGRESS"] },
      },
    });
    if (alreadyInQueue) {
      return NextResponse.json(
        { error: "Você já está na fila atual!" },
        { status: 409 }
      );
    }

    const services = await prisma.service.findMany({
      where: { id: { in: parsed.data.serviceIds }, active: true },
    });
    if (services.length === 0) {
      return NextResponse.json(
        { error: "Selecione ao menos um serviço válido" },
        { status: 400 }
      );
    }

    const summary = services.map((s) => s.name).join(" + ");
    const estimatedMinutes = services.reduce(
      (sum, s) => sum + s.durationMinutes,
      0
    );
    const totalPriceCents = services.reduce((sum, s) => sum + s.priceCents, 0);

    const entry = await prisma.queueEntry.create({
      data: {
        clientId: client.id,
        serviceSummary: summary,
        estimatedMinutes,
        totalPriceCents,
        status: "WAITING",
        origin: "SITE",
      },
    });

    const position = await prisma.queueEntry.count({
      where: { status: { in: ["WAITING", "CALLED"] } },
    });

    sendWhatsAppText(
      client.phone,
      `🛹 *ANDRADE BARBER — Fila Presencial*\nSalve, *${client.name}*! Você entrou na fila para *${summary}*.\nPosição atual: *#${position}*.\nAvisaremos por aqui quando estiver chegando a sua vez!`
    ).catch(() => {});

    return NextResponse.json({ entry, position }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Erro ao entrar na fila" },
      { status: 400 }
    );
  }
}
