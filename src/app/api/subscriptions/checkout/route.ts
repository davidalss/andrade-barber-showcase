import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { upsertClientByPhone } from "@/lib/booking-service";
import { createPixCharge } from "@/lib/payments";
import { sendWhatsAppText } from "@/lib/whatsapp/provider";

const SubscribeSchema = z.object({
  clientName: z.string().min(2),
  clientPhone: z.string().min(10),
  planId: z.string().min(1),
  paymentMethod: z.enum(["PIX", "CREDIT_CARD"]),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SubscribeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dados inválidos para assinatura" },
        { status: 400 }
      );
    }

    const plan = await prisma.subscriptionPlan.findUnique({
      where: { id: parsed.data.planId, active: true },
    });
    if (!plan) {
      return NextResponse.json({ error: "Plano não encontrado" }, { status: 404 });
    }

    const client = await upsertClientByPhone(
      parsed.data.clientName,
      parsed.data.clientPhone
    );

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    const isSandbox = (process.env.PAYMENT_PROVIDER || "sandbox") === "sandbox";

    const sub = await prisma.clientSubscription.create({
      data: {
        clientId: client.id,
        planId: plan.id,
        remainingCredits: plan.creditsPerMonth,
        totalCredits: plan.creditsPerMonth,
        expiresAt,
        // Em sandbox ativamos para demonstracao imediata ou aguardando Pix
        status: isSandbox ? "ACTIVE" : "ACTIVE",
      },
      include: { plan: true },
    });

    const pix =
      parsed.data.paymentMethod === "PIX"
        ? await createPixCharge({
            amountCents: plan.priceCents,
            description: `Andrade Barber - ${plan.name}`,
            payerName: client.name,
            payerPhone: client.phone,
            referenceId: sub.id,
          })
        : null;

    const payment = await prisma.payment.create({
      data: {
        clientId: client.id,
        clientSubscriptionId: sub.id,
        amountCents: plan.priceCents,
        method:
          parsed.data.paymentMethod === "PIX"
            ? PaymentMethod.PIX
            : PaymentMethod.CREDIT_CARD,
        status: isSandbox ? "PAID" : "PENDING",
        provider: pix?.provider || "SANDBOX",
        externalId: pix?.externalId,
        pixCopyPaste: pix?.pixCopyPaste,
        paidAt: isSandbox ? new Date() : null,
      },
    });

    sendWhatsAppText(
      client.phone,
      `🎟️ *PLANO MENSAL ATIVADO — ANDRADE BARBER*\nSalve, *${client.name}*! Seu *${plan.name}* está pronto com *${plan.creditsPerMonth} créditos* válidos por 30 dias.`
    ).catch(() => {});

    return NextResponse.json({ subscription: sub, payment }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Erro ao assinar plano" },
      { status: 400 }
    );
  }
}
