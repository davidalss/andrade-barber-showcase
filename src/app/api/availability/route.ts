import { NextRequest, NextResponse } from "next/server";
import { getAvailableSlotsForDate } from "@/lib/booking-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const dateStr = searchParams.get("date");
  const duration = Number(searchParams.get("duration") || "30");
  const barberId = searchParams.get("barberId") || undefined;

  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return NextResponse.json(
      { error: "Parâmetro date (YYYY-MM-DD) é obrigatório" },
      { status: 400 }
    );
  }

  try {
    const data = await getAvailableSlotsForDate({
      dateStr,
      durationMinutes: Math.max(10, duration),
      barberId,
    });
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/availability error:", err);
    return NextResponse.json(
      { error: "Erro ao calcular horários" },
      { status: 500 }
    );
  }
}
