import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [services, plans, barbers, businessHours] = await Promise.all([
      prisma.service.findMany({
        where: { active: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.subscriptionPlan.findMany({
        where: { active: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.barberProfile.findMany({
        where: { active: true },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          displayName: true,
          specialty: true,
          bio: true,
        },
      }),
      prisma.businessHour.findMany({
        orderBy: { dayOfWeek: "asc" },
      }),
    ]);

    return NextResponse.json({ services, plans, barbers, businessHours });
  } catch (err) {
    console.error("GET /api/services error:", err);
    return NextResponse.json(
      { error: "Erro ao carregar catálogo" },
      { status: 500 }
    );
  }
}
