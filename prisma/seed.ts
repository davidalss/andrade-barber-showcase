import { PrismaClient, UserRole } from "@prisma/client";
import crypto from "node:crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  const staffPhone = process.env.STAFF_DEFAULT_PHONE || "5541999990000";
  const staffPassword =
    process.env.STAFF_DEFAULT_PASSWORD || "demo-seed-password-change-me";

  // 1. Admin / Barbeiro Principal (Renan Andrade)
  const owner = await prisma.user.upsert({
    where: { phone: staffPhone },
    update: { name: "Renan Andrade" },
    create: {
      name: "Renan Andrade",
      phone: staffPhone,
      role: UserRole.ADMIN,
      passwordHash: hashPassword(staffPassword),
      notes: "Fundador & Barbeiro Chefe - Andrade Barber",
    },
  });

  await prisma.barberProfile.upsert({
    where: { userId: owner.id },
    update: { displayName: "Renan Andrade" },
    create: {
      userId: owner.id,
      displayName: "Renan Andrade",
      specialty: "Fade Navalhado, Skate Culture & Barba",
      bio: "Cortes de precisão no estilo street, skate e cultura underground.",
      commissionRate: 100,
      active: true,
      sortOrder: 1,
    },
  });

  // 2. Servicos Iniciais (Precos promocionais com ancoragem riscada)
  const services = [
    {
      name: "Corte Masculino",
      slug: "corte-masculino",
      description:
        "Degradê, social ou navalhado com acabamento na lâmina e finalização.",
      category: "CORTE",
      durationMinutes: 30,
      originalPriceCents: 4990,
      priceCents: 4000,
      sortOrder: 1,
    },
    {
      name: "Corte + Barba",
      slug: "corte-mais-barba",
      description:
        "Corte completo alinhado com barba modelada na toalha quente e navalha.",
      category: "COMBO",
      durationMinutes: 50,
      originalPriceCents: 6500,
      priceCents: 5000,
      sortOrder: 2,
    },
    {
      name: "Corte Infantil",
      slug: "corte-infantil",
      description:
        "Atendimento paciente e estiloso para crianças até 12 anos.",
      category: "CORTE",
      durationMinutes: 30,
      originalPriceCents: 4000,
      priceCents: 3000,
      sortOrder: 3,
    },
    {
      name: "Corte + Barba + Sobrancelha",
      slug: "corte-barba-sobrancelha",
      description:
        "O kit completo Andrade Barber: cabelo, barba na navalha e sobrancelha.",
      category: "COMBO",
      durationMinutes: 60,
      originalPriceCents: 8000,
      priceCents: 6500,
      sortOrder: 4,
    },
    {
      name: "Barba Completa",
      slug: "barba-completa",
      description:
        "Desenho, hidratação com toalha quente e acabamento na navalha.",
      category: "BARBA",
      durationMinutes: 25,
      originalPriceCents: 3500,
      priceCents: 2500,
      sortOrder: 5,
    },
    {
      name: "Sobrancelha na Navalha",
      slug: "sobrancelha-navalha",
      description: "Limpeza e alinhamento natural na navalha.",
      category: "ACABAMENTO",
      durationMinutes: 10,
      originalPriceCents: 2000,
      priceCents: 1500,
      sortOrder: 6,
    },
  ];

  for (const svc of services) {
    await prisma.service.upsert({
      where: { slug: svc.slug },
      update: svc,
      create: svc,
    });
  }

  // 3. Planos Mensais (Escada de alta conversao com margem saudavel)
  const plans = [
    {
      name: "Plano Skate — 2 Cortes/Mês",
      slug: "plano-skate-2-cortes",
      description:
        "2 cortes no mês (quinzenal) para manter o visual sempre na régua com desconto.",
      creditsPerMonth: 2,
      originalPriceCents: 8000,
      priceCents: 7290,
      discountPercent: 9,
      badgeText: "ENTRADA",
      sortOrder: 1,
    },
    {
      name: "Plano Mensal — 4 Cortes/Mês",
      slug: "plano-mensal-4-cortes",
      description:
        "4 cortes no mês (toda semana). Sai R$ 32,47 por corte — economia de R$ 30,10/mês!",
      creditsPerMonth: 4,
      originalPriceCents: 16000,
      priceCents: 12990,
      discountPercent: 19,
      badgeText: "MAIS POPULAR",
      sortOrder: 2,
    },
    {
      name: "Plano Shonen VIP — Corte + Barba",
      slug: "plano-shonen-vip",
      description:
        "4x Corte + Barba no mês e GANHA Sobrancelha GRÁTIS em todos os atendimentos!",
      creditsPerMonth: 4,
      originalPriceCents: 26000,
      priceCents: 16990,
      discountPercent: 35,
      badgeText: "+ SOBRANCELHA GRÁTIS",
      sortOrder: 3,
    },
  ];

  for (const plan of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { slug: plan.slug },
      update: plan,
      create: plan,
    });
  }

  // 4. Horarios de Funcionamento (0 = Dom, 6 = Sab, pausa fixa 12:00-13:00)
  const hours = [
    { dayOfWeek: 0, isOpen: false, openTime: "09:00", closeTime: "14:00", breakStart: null, breakEnd: null },
    { dayOfWeek: 1, isOpen: false, openTime: "09:00", closeTime: "20:00", breakStart: "12:00", breakEnd: "13:00" },
    { dayOfWeek: 2, isOpen: true, openTime: "09:00", closeTime: "20:00", breakStart: "12:00", breakEnd: "13:00" },
    { dayOfWeek: 3, isOpen: true, openTime: "09:00", closeTime: "20:00", breakStart: "12:00", breakEnd: "13:00" },
    { dayOfWeek: 4, isOpen: true, openTime: "09:00", closeTime: "20:00", breakStart: "12:00", breakEnd: "13:00" },
    { dayOfWeek: 5, isOpen: true, openTime: "09:00", closeTime: "21:00", breakStart: "12:00", breakEnd: "13:00" },
    { dayOfWeek: 6, isOpen: true, openTime: "09:00", closeTime: "19:00", breakStart: "12:00", breakEnd: "13:00" },
  ];

  for (const h of hours) {
    await prisma.businessHour.upsert({
      where: { dayOfWeek: h.dayOfWeek },
      update: h,
      create: h,
    });
  }

  console.log("Seed Andrade Barber (Renan Andrade) concluido com sucesso.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
