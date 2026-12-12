import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/format";

export async function POST(req: NextRequest) {
  try {
    const { phone: rawPhone } = await req.json();
    const phone = normalizePhone(String(rawPhone || ""));
    if (!phone || phone.length < 10) {
      return NextResponse.json({ error: "Telefone inválido" }, { status: 400 });
    }

    const client = await prisma.user.findUnique({
      where: { phone },
      select: { id: true, name: true, phone: true },
    });

    if (!client) {
      return NextResponse.json({ found: false });
    }

    const [activeSubscription, appointments] = await Promise.all([
      prisma.clientSubscription.findFirst({
        where: {
          clientId: client.id,
          status: "ACTIVE",
          expiresAt: { gt: new Date() },
        },
        include: { plan: true },
        orderBy: { expiresAt: "desc" },
      }),
      prisma.appointment.findMany({
        where: {
          clientId: client.id,
          startTime: { gte: new Date(Date.now() - 30 * 24 * 60 * 60_000) },
        },
        include: {
          services: { include: { service: true } },
          payments: { select: { status: true, method: true, pixCopyPaste: true } },
        },
        orderBy: { startTime: "desc" },
        take: 15,
      }),
    ]);

    return NextResponse.json({
      found: true,
      client: {
        name: client.name,
        phone: client.phone,
      },
      activeSubscription,
      appointments,
    });
  } catch (err) {
    console.error("POST /api/client/lookup error:", err);
    return NextResponse.json(
      { error: "Erro ao consultar cliente" },
      { status: 500 }
    );
  }
}
