import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  const provided = req.headers.get("x-webhook-secret");
  if (expectedSecret && provided && provided !== expectedSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const externalId = String(
      body?.externalId || body?.id || body?.data?.id || ""
    );
    const chargeStatus = body?.charges?.[0]?.status;
    const status = String(
      chargeStatus || body?.status || "PAID"
    ).toUpperCase();

    if (!externalId) {
      return NextResponse.json({ error: "externalId ausente" }, { status: 400 });
    }

    const payment = await prisma.payment.findFirst({ where: { externalId } });
    if (!payment) {
      return NextResponse.json({ status: "not_found" });
    }

    if (status === "PAID" || status === "APPROVED") {
      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: "PAID", paidAt: new Date() },
        });
        if (payment.appointmentId) {
          await tx.appointment.update({
            where: { id: payment.appointmentId },
            data: { status: "CONFIRMED" },
          });
        }
        if (payment.clientSubscriptionId) {
          await tx.clientSubscription.update({
            where: { id: payment.clientSubscriptionId },
            data: { status: "ACTIVE" },
          });
        }
      });
    }

    return NextResponse.json({ status: "ok" });
  } catch (err) {
    console.error("Payment webhook error:", err);
    return NextResponse.json({ error: "Erro no webhook" }, { status: 500 });
  }
}
