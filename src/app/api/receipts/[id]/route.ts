import { NextRequest, NextResponse } from "next/server";
import { jsPDF } from "jspdf";
import { prisma } from "@/lib/prisma";
import { formatCents, formatPhoneDisplay } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  const appt = await prisma.appointment.findUnique({
    where: { id },
    include: {
      client: { select: { name: true, phone: true } },
      barber: { select: { displayName: true } },
      services: { include: { service: true } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  if (!appt) {
    return NextResponse.json(
      { error: "Comprovante não encontrado" },
      { status: 404 }
    );
  }

  const payment = appt.payments[0];
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  // Cabecalho monocromatico
  doc.setFillColor(10, 10, 14);
  doc.rect(0, 0, 210, 38, "F");

  doc.setTextColor(250, 250, 250);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("ANDRADE BARBER", 16, 18);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Renan Andrade • WhatsApp: +55 (41) 99999-0000 • @barberandrade13", 16, 25);
  doc.text("Rua Desembargador James Portugal Macedo, 290 - São José dos Pinhais/PR (83020-275)", 16, 30);
  doc.text("COMPROVANTE DE AGENDAMENTO E PAGAMENTO", 16, 35);

  // Corpo
  doc.setTextColor(20, 20, 25);
  let y = 50;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`Código: ${appt.id}`, 16, y);
  y += 8;

  doc.setFont("helvetica", "normal");
  doc.text(`Cliente: ${appt.client.name}`, 16, y);
  doc.text(`WhatsApp: ${formatPhoneDisplay(appt.client.phone)}`, 115, y);
  y += 7;

  doc.text(`Barbeiro: ${appt.barber.displayName}`, 16, y);
  doc.text(`Origem: ${appt.origin}`, 115, y);
  y += 7;

  const dateFormatted = appt.startTime.toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
  doc.text(`Data e Horário: ${dateFormatted}`, 16, y);
  doc.text(`Status Agendamento: ${appt.status}`, 115, y);
  y += 10;

  doc.setDrawColor(180, 180, 185);
  doc.line(16, y, 194, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.text("Serviços Selecionados", 16, y);
  y += 7;

  doc.setFont("helvetica", "normal");
  for (const item of appt.services) {
    doc.text(
      `• ${item.service.name} (${item.durationMinutes} min)`,
      18,
      y
    );
    doc.text(formatCents(item.priceCents), 194, y, { align: "right" });
    y += 6;
  }

  y += 4;
  doc.line(16, y, 194, y);
  y += 8;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Total:", 16, y);
  doc.text(
    appt.usedSubscriptionId
      ? "R$ 0,00 (Plano Mensal)"
      : formatCents(appt.totalPriceCents),
    194,
    y,
    { align: "right" }
  );
  y += 9;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(
    `Forma de Pagamento: ${payment?.method || "MANUAL"}`,
    16,
    y
  );
  doc.text(`Status Pagamento: ${payment?.status || "PENDING"}`, 115, y);
  y += 12;

  doc.setFontSize(8);
  doc.setTextColor(100, 100, 110);
  doc.text(
    "Privacidade: Nenhum dado de cartão de crédito/débito é armazenado neste sistema.",
    16,
    y
  );
  doc.text(
    `Emitido em ${new Date().toLocaleString("pt-BR")}`,
    16,
    y + 5
  );

  const pdfBuffer = Buffer.from(doc.output("arraybuffer"));

  return new NextResponse(pdfBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="comprovante-andrade-${appt.id}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
