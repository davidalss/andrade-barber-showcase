# Andrade Barber — Public Showcase (Agendamentos, Assinaturas & APIs)

Versão pública de demonstração do sistema web de barbearia desenvolvido com **Next.js (App Router)**, **TypeScript**, **Prisma + PostgreSQL**, **PWA**, **webhooks de pagamento** e **bot de atendimento via WhatsApp**.

> **Nota de segurança:** esta versão showcase contém apenas a camada pública de agendamento, fila, consulta de cliente, planos mensais e integrações em modo sandbox/mock. O painel administrativo interno, credenciais e configurações de VPS permanecem exclusivamente no repositório privado de produção.

## Principais Módulos Incluídos

- **Agendamento inteligente (`src/lib/availability.ts`, `src/components/BookingWizard.tsx`):** cálculo dinâmico de horários livres, duração combinada de serviços, intervalos e reagendamento.
- **Planos recorrentes & checkout (`src/app/api/subscriptions/`, `src/lib/payments.ts`):** estrutura preparada para provedores de pagamento (modo `sandbox`, PagBank e Mercado Pago) com webhook dedicado.
- **Fila & consulta do cliente (`src/app/api/queue/`, `src/app/api/client/lookup/`):** acompanhamento de atendimento e histórico por telefone.
- **Automação WhatsApp (`src/lib/whatsapp/`):** fluxo conversacional desacoplado por provedor.
- **Testes automatizados (`src/lib/__tests__/availability.test.ts`):** validação unitária da lógica de agenda.

## Como Rodar Localmente

```bash
cp .env.example .env
npm install
npx prisma generate
npm run dev
```

*(O app possui fallback visual para os serviços e planos caso o banco PostgreSQL ainda não esteja conectado.)*
