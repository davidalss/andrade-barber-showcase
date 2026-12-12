import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PaymentMethod } from "@prisma/client";
import { createBooking } from "@/lib/booking-service";
import { sendWhatsAppText } from "@/lib/whatsapp/provider";

const BookingSchema = z.object({
  clientName: z.string().min(2, "Informe seu nome"),
  clientPhone: z.string().min(10, "Informe um WhatsApp válido"),
  barberId: z.string().optional(),
  serviceIds: z.array(z.string()).min(1, "Escolha ao menos 1 serviço"),
  dateStr: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  timeStr: z.string().regex(/^\d{2}:\d{2}$/),
  paymentMethod: z.nativeEnum(PaymentMethod),
  useSubscription: z.boolean().optional(),
  notes: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = BookingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos" },
        { status: 400 }
      );
    }

    const result = await createBooking({
      ...parsed.data,
      origin: "SITE",
    });

    const [y, m, d] = parsed.data.dateStr.split("-");
    const svcNames = result.appointment.services
      .map((s) => s.service.name)
      .join(" + ");

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const receiptUrl = `${appUrl}/api/receipts/${result.appointment.id}`;
    const isPendingApproval =
      result.appointment.status === "PENDING_APPROVAL";

    if (isPendingApproval) {
      const shopPhone =
        process.env.NEXT_PUBLIC_SHOP_WHATSAPP || "5541999990000";
      const shortCode = result.appointment.id.slice(-6).toUpperCase();

      // Notifica o WhatsApp da barbearia para aceitar ou recusar pagamento presencial
      sendWhatsAppText(
        shopPhone,
        [
          `🔔 *NOVO PEDIDO (PAGAMENTO PRESENCIAL)*`,
          `Cliente: *${result.appointment.client.name}* (${result.appointment.client.phone})`,
          `Serviço: *${svcNames}*`,
          `Data: *${d}/${m}/${y} às ${parsed.data.timeStr}*`,
          `Pagamento: *${parsed.data.paymentMethod === "DEBIT_CARD" ? "Débito na barbearia" : "Dinheiro na barbearia"}*`,
          ``,
          `Responda aqui:`,
          `*/aprovar ${shortCode}* — Aceitar atendimento`,
          `*/recusar ${shortCode}* — Recusar atendimento`,
        ].join("\n")
      ).catch(() => {});

      sendWhatsAppText(
        result.appointment.client.phone,
        [
          `⏳ *ANDRADE BARBER — Solicitação Enviada!*`,
          `Olá *${result.appointment.client.name}*!`,
          `Seu pedido para *${svcNames}* em *${d}/${m}/${y} às ${parsed.data.timeStr}* (pagamento presencial) foi enviado para aprovação do Renan Andrade.`,
          `Assim que ele aceitar, você receberá a confirmação aqui!`,
        ].join("\n")
      ).catch(() => {});
    } else {
      // Notificacao assincrona no WhatsApp para pagamento online/plano
      sendWhatsAppText(
        result.appointment.client.phone,
        [
          `✂️ *ANDRADE BARBER — Agendamento Confirmado!*`,
          `Olá *${result.appointment.client.name}*!`,
          `Serviço: *${svcNames}*`,
          `Data: *${d}/${m}/${y} às ${parsed.data.timeStr}*`,
          result.usedSubscription
            ? `🎟️ 1 crédito do seu Plano Mensal foi reservado.`
            : `Pagamento: *${parsed.data.paymentMethod}*`,
          `📄 Comprovante PDF: ${receiptUrl}`,
          `Nos vemos na cadeira! 🛹`,
        ].join("\n")
      ).catch(() => {});
    }

    return NextResponse.json(
      {
        appointment: result.appointment,
        payment: result.payment,
        checkoutUrl: result.checkoutUrl,
        receiptUrl: `/api/receipts/${result.appointment.id}`,
        usedSubscription: result.usedSubscription,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Erro ao criar agendamento" },
      { status: 400 }
    );
  }
}
