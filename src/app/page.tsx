import { Instagram, MessageCircle, MapPin } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/Navbar";
import { HeroSection } from "@/components/HeroSection";
import { ServicesSection, type PublicService } from "@/components/ServicesSection";
import { BookingWizard } from "@/components/BookingWizard";
import { MonthlyPlansSection, type PublicPlan } from "@/components/MonthlyPlansSection";
import { ClientLookupSection } from "@/components/ClientLookupSection";
import { InstallAppBanner } from "@/components/InstallAppBanner";

export const dynamic = "force-dynamic";

const FALLBACK_SERVICES: PublicService[] = [
  {
    id: "svc-corte",
    slug: "corte-masculino",
    name: "Corte Masculino",
    description: "Degradê, social ou navalhado com acabamento na lâmina e finalização.",
    category: "CORTE",
    durationMinutes: 30,
    originalPriceCents: 4990,
    priceCents: 4000,
  },
  {
    id: "svc-corte-barba",
    slug: "corte-mais-barba",
    name: "Corte + Barba",
    description: "Corte completo alinhado com barba modelada na toalha quente e navalha.",
    category: "COMBO",
    durationMinutes: 50,
    originalPriceCents: 6500,
    priceCents: 5000,
  },
  {
    id: "svc-infantil",
    slug: "corte-infantil",
    name: "Corte Infantil",
    description: "Atendimento paciente e estiloso para crianças até 12 anos.",
    category: "CORTE",
    durationMinutes: 30,
    originalPriceCents: 4000,
    priceCents: 3000,
  },
  {
    id: "svc-full",
    slug: "corte-barba-sobrancelha",
    name: "Corte + Barba + Sobrancelha",
    description: "O kit completo Andrade Barber: cabelo, barba na navalha e sobrancelha.",
    category: "COMBO",
    durationMinutes: 60,
    originalPriceCents: 8000,
    priceCents: 6500,
  },
  {
    id: "svc-barba",
    slug: "barba-completa",
    name: "Barba Completa",
    description: "Desenho, hidratação com toalha quente e acabamento na navalha.",
    category: "BARBA",
    durationMinutes: 25,
    originalPriceCents: 3500,
    priceCents: 2500,
  },
  {
    id: "svc-sobrancelha",
    slug: "sobrancelha-navalha",
    name: "Sobrancelha na Navalha",
    description: "Limpeza e alinhamento natural na navalha.",
    category: "ACABAMENTO",
    durationMinutes: 10,
    originalPriceCents: 2000,
    priceCents: 1500,
  },
];

const FALLBACK_PLANS: PublicPlan[] = [
  {
    id: "plan-skate",
    name: "Plano Skate — 2 Cortes/Mês",
    description: "2 cortes no mês (quinzenal) para manter o visual sempre na régua com desconto.",
    creditsPerMonth: 2,
    originalPriceCents: 8000,
    priceCents: 7290,
    discountPercent: 9,
    badgeText: "ENTRADA",
  },
  {
    id: "plan-mensal",
    name: "Plano Mensal — 4 Cortes/Mês",
    description: "4 cortes no mês (toda semana). Sai R$ 32,47 por corte — economia de R$ 30,10/mês!",
    creditsPerMonth: 4,
    originalPriceCents: 16000,
    priceCents: 12990,
    discountPercent: 19,
    badgeText: "MAIS POPULAR",
  },
  {
    id: "plan-vip",
    name: "Plano Shonen VIP — Corte + Barba",
    description: "4x Corte + Barba no mês e GANHA Sobrancelha GRÁTIS em todos os atendimentos!",
    creditsPerMonth: 4,
    originalPriceCents: 26000,
    priceCents: 16990,
    discountPercent: 35,
    badgeText: "+ SOBRANCELHA GRÁTIS",
  },
];

export default async function HomePage() {
  let services: PublicService[] = FALLBACK_SERVICES;
  let plans: PublicPlan[] = FALLBACK_PLANS;
  let barbers: Array<{ id: string; displayName: string; specialty: string | null }> = [
    { id: "renan", displayName: "Renan Andrade", specialty: "Fade Navalhado & Barba" },
  ];

  try {
    const [dbServices, dbPlans, dbBarbers] = await Promise.all([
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
        select: { id: true, displayName: true, specialty: true },
      }),
    ]);

    if (dbServices.length > 0) services = dbServices;
    if (dbPlans.length > 0) plans = dbPlans;
    if (dbBarbers.length > 0) barbers = dbBarbers;
  } catch {
    // Fallback visual caso DATABASE_URL ainda nao esteja conectado na nuvem
  }

  return (
    <div className="min-h-screen bg-obsidian text-chalk">
      <Navbar />
      <main>
        <HeroSection />
        <ServicesSection services={services} />
        <MonthlyPlansSection plans={plans} />
        <BookingWizard services={services} barbers={barbers} />
        <ClientLookupSection />
      </main>
      <footer className="border-t border-ash bg-obsidian py-10 text-center font-mono text-xs text-silver">
        <p className="uppercase tracking-widest text-chalk">
          Andrade Barber — Renan Andrade © {new Date().getFullYear()}
        </p>
        <p className="mt-2 flex items-center justify-center gap-1.5">
          <MapPin className="h-3.5 w-3.5 text-chalk" />
          Rua Exemplo, 100 — Curitiba - PR
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <a
            href="https://instagram.com/barberandrade13"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 border border-ash bg-charcoal px-4 py-2 text-chalk transition hover:border-chalk"
          >
            <Instagram className="h-4 w-4" />
            @barberandrade13
          </a>
          <a
            href="https://wa.me/5541999990000?text=%2Fcorte"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 border border-chalk bg-chalk px-4 py-2 font-bold text-obsidian transition hover:bg-obsidian hover:text-chalk"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp (41) 99999-0000
          </a>
        </div>
      </footer>
      <InstallAppBanner />
    </div>
  );
}
