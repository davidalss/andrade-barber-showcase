# Regras de Negócio e Especificação — Andrade Barber

> Documento vivo de especificação funcional, regras de negócio, identidade visual, segurança e arquitetura do sistema **Andrade Barber** (Site Web + Painel Oculto + Bot WhatsApp Corporativo + Docker/VPS).

---

## 1. Identidade Visual e Direção de Arte

- **Marca**: **Andrade Barber**
- **Barbeiro Responsável**: **Renan Andrade**
- **WhatsApp Oficial**: `+55 (41) 99999-0000` (`5541999990000`)
- **Instagram**: `@barberandrade13`
- **Endereço**: `Rua Exemplo, 100 — Curitiba - PR`
- **PWA Instalável**: Suporte a instalação na tela inicial no Android (via `manifest.webmanifest` + Service Worker) e iPhone/iOS (guia visual Safari).
- **Conceito**: Barbearia urbana inspirada na cultura **Skate**, **Grafite** e **Animes/Mangá (Shonen/Seinen noir)**.
- **Paleta de Cores (Monocromática Estrita)**:
  - Fundo Principal: Preto Puro / Carvão (`#050507` e `#0B0B0F`)
  - Superfícies / Cards: Cinza Grafite (`#141419` e `#1E1E26`)
  - Bordas / Divisores: Cinza Urbano (`#2A2A35`)
  - Texto Principal: Branco Puro (`#FAFAFA`)
  - Texto Secundário: Cinza Prata (`#A1A1AA`)
  - Destaques / CTAs: Contraste invertido Branco/Preto (`#FFFFFF` com texto `#050507`) e tons metálicos cinza-claro (`#E4E4E7`).
- **Tipografia**:
  - Títulos / Display: Fonte urbana/stencil/brutalista de alto impacto (`Anton` ou `Bebas Neue` + `Rubik Glitch` / `Permanent Marker` pontual para assinaturas de grafite).
  - UI / Corpo: `Space Grotesk` (leitura moderna e limpa).
  - Números / Horários / Preços / Códigos: `JetBrains Mono`.
- **Ativos Visuais**: Imagens personalizadas monocromáticas geradas para a marca (sem SVGs manuais improvisados ou ilustrações genéricas).

---

## 2. Regras de Atendimento Híbrido (Fila Presencial + Agendamento)

O sistema resolve os dois modos de operação da barbearia em uma única operação diária:

### 2.1 Agendamento com Horário Marcado (`APPOINTMENT`)
- **RN-01 (Múltiplos Serviços)**: O cliente pode selecionar 1 ou mais serviços no mesmo atendimento (ex: *Corte + Barba + Sobrancelha*). A duração total e o valor total são a soma dos serviços selecionados.
- **RN-02 (Cálculo de Disponibilidade)**: Um horário só é exibido como livre se:
  1. Estiver dentro do expediente configurado para aquele dia da semana.
  2. Não colidir com o intervalo de almoço/pausa configurado.
  3. Não colidir com bloqueios manuais (folga, feriado, evento).
  4. Todo o bloco `[início, início + duraçãoTotal]` não sobrepor nenhum agendamento ativo (`SCHEDULED`, `CONFIRMED`, `IN_PROGRESS`).
  5. Se a data for hoje, não exibir horários já passados (margem mínima de 15 minutos de antecedência para agendamento online).
- **RN-03 (Origens)**: Todo agendamento registra sua origem (`SITE`, `WHATSAPP`, `WALK_IN`).
- **RN-04 (Estados do Agendamento)**:
  - `SCHEDULED`: Criado pelo cliente ou barbeiro.
  - `CONFIRMED`: Confirmado (via pagamento online ou resposta de lembrete no WhatsApp).
  - `IN_PROGRESS`: Cliente está na cadeira sendo atendido.
  - `COMPLETED`: Serviço finalizado; dispara baixa de pagamento ou consumo de crédito mensal.
  - `CANCELLED`: Cancelado com antecedência (se usou crédito de plano mensal, o crédito é estornado se cancelado com >= 2h de antecedência).
  - `NO_SHOW`: Cliente não compareceu.

### 2.2 Fila Presencial — "Chegou, Cortou" (`QUEUE`)
- **RN-05 (Entrada na Fila)**: Clientes que chegam sem horário marcado (ou entram via QR Code na barbearia / WhatsApp / Site) entram na **Fila do Dia** com status `WAITING`.
- **RN-06 (Estimativa de Espera)**: A estimativa de tempo de espera considera a posição na fila, a soma das durações dos serviços de quem está na frente e eventuais agendamentos próximos do horário.
- **RN-07 (Fluxo da Fila)**:
  - `WAITING` → Barbeiro clica em **Chamar Próximo** → `CALLED` (dispara aviso automático no WhatsApp se houver telefone).
  - `CALLED` → Barbeiro clica em **Iniciar Corte** → `IN_PROGRESS`.
  - `IN_PROGRESS` → Barbeiro clica em **Finalizar & Receber** → `COMPLETED`.
  - `CANCELLED`: Saiu da fila ou não respondeu ao chamado.

---

## 3. Serviços e Catálogo

- **RN-08**: Serviços são configuráveis pelo barbeiro (nome, descrição, categoria, duração em minutos, preço, ativo/inativo).
- **RN-09 (Catálogo Inicial Padrão)**:
  1. **Corte Masculino (Degradê / Social / Navalhado)** — 30 min — **R$ 40,00**
  2. **Corte + Barba** — 50 min — **R$ 50,00**
  3. **Corte Infantil (Até 12 anos)** — 30 min — **R$ 30,00**
  4. **Corte + Barba + Sobrancelha (Combo Full)** — 60 min — **R$ 65,00**
  5. **Barba Completa (Toalha Quente / Navalha)** — 25 min — **R$ 25,00**
  6. **Sobrancelha na Navalha** — 10 min — **R$ 15,00**

---

## 4. Cadastro Fácil de Clientes (Sem Fricção)

- **RN-10 (Identificação por Telefone/WhatsApp)**: O telefone normalizado (DDI + DDD + número, ex: `5511999999999`) é a chave única do cliente.
- **RN-11 (Auto-Cadastro)**: Ao agendar pelo site ou mandar mensagem no WhatsApp, se o número não existir, o sistema cria o cliente apenas com **Nome + Telefone**.
- **RN-12 (Área do Cliente sem Senha Complexa)**: O cliente acessa "Meus Cortes / Meu Plano" informando seu telefone; para ações sensíveis ou login no site, recebe um **código OTP de 6 dígitos** via WhatsApp (ou visualiza em modo sandbox no dev).
- **RN-13 (CRM do Barbeiro)**: O barbeiro pode registrar observações técnicas no perfil do cliente (ex: *"Máquina 1 na lateral, tesoura em cima, alergia a loção X"*), ver total gasto, quantidade de cortes e clientes inativos há mais de 30 dias.

---

## 5. Pagamentos e Planos Mensais (Assinaturas / Pacotes)

### 5.1 Formas de Pagamento Suportadas
- **RN-14**:
  - `PIX`: Online (QR Code / Copia e Cola via gateway com confirmação por webhook) ou Presencial (maquininha/chave).
  - `CREDIT_CARD`: Online (link/checkout gateway) ou Presencial.
  - `DEBIT_CARD`: Presencial (maquininha) ou Online.
  - `CASH`: Dinheiro presencial.
  - `SUBSCRIPTION_CREDIT`: Uso de crédito de Plano Mensal ativo.
- **RN-15 (Privacidade & Zero Armazenamento de Cartão)**: O sistema **NUNCA** coleta ou armazena número de cartão, CVV ou senha bancária. Todo pagamento online (Pix ou Cartão) é processado diretamente via **API do Gateway de Pagamento** (Mercado Pago / Asaas ou modo Sandbox), recebendo apenas status e link/QR Code.
- **RN-15B (Comprovante PDF)**: Todo agendamento gera um **Comprovante em PDF** contendo dados da barbearia, serviço, data/hora, status do agendamento, método e status do pagamento, disponível no site e via link no WhatsApp.

### 5.2 Plano Mensal (Clube de Cortes com Desconto)
- **RN-16 (Definição dos Planos)**:
  - **Plano Mensal — 4 Cortes/Mês**: **R$ 100,00** (38% OFF sobre R$ 160,00)
  - **Plano Skate — 2 Cortes/Mês**: **R$ 68,00** (15% OFF)
  - **Plano Shonen VIP — 4 Cortes + Barba**: **R$ 160,00** (20% OFF)
- **RN-17 (Consumo e Renovação)**:
  - Ao ativar/pagar um plano, cria-se uma `ClientSubscription` com `remainingCredits`, `startsAt` e `expiresAt` (+30 dias).
  - Quando o cliente agenda usando o plano, o valor da cobrança avulsa é R$ 0,00 e `usedSubscriptionCredit = true`.
  - O crédito é efetivamente debitado na criação (reserva) e devolvido caso seja cancelado com >= 2h de antecedência; se der `NO_SHOW`, o crédito é consumido.

---

## 6. Faturamento e Relatórios Financeiros

- **RN-18 (Métricas em Tempo Real)**:
  - Total de cortes realizados (Hoje / Semana / Mês / Período).
  - Agendamentos futuros restantes no dia.
  - Pessoas aguardando na fila presencial agora.
  - Faturamento confirmado (`PAID`) vs. Pendente (`PENDING`).
  - Quebra do faturamento por método (`PIX`, `CREDIT_CARD`, `DEBIT_CARD`, `CASH`, `PLANO MENSAL`).
  - Ranking de serviços mais realizados e ticket médio.
- **RN-19 (Registro de Pagamento Presencial)**: Ao finalizar um corte não pago previamente, o barbeiro seleciona a forma de pagamento (`Pix`, `Crédito`, `Débito`, `Dinheiro`) em 1 clique e o valor entra imediatamente no faturamento.

---

## 7. WhatsApp Corporativo (Funcionamento e Fluxo)

- **RN-20 (Provedor Containerizado)**: Integração nativa com **Evolution API v2** rodando em container Docker próprio (`evolution-api`). O barbeiro conecta escaneando o QR Code no painel oculto, mantendo o uso normal do WhatsApp Business no celular.
- **RN-21 (Idempotência e Resposta Assíncrona)**: O webhook `/api/webhooks/whatsapp` valida token secreto, ignora mensagens próprias (`fromMe`), evita duplicidade pelo ID da mensagem (`Redis` / cache) e responde `200 OK` imediatamente.
- **RN-22 (Máquina de Estados do Bot)**:
  - Saudação inicial reconhece o cliente pelo número e exibe menu numerado:
    - `1` — Agendar Horário
    - `2` — Entrar na Fila / Ver Fila Agora
    - `3` — Meu Plano Mensal / Assinar
    - `4` — Meus Agendamentos / Cancelar
    - `5` — Serviços, Preços e Endereço
    - `0` — Falar com o Barbeiro (pausa o bot para aquele contato por 30 min)
- **RN-23 (Notificações Proativas)**:
  - Confirmação imediata ao agendar pelo site ou WhatsApp.
  - Lembrete automático 2 horas antes do horário.
  - Aviso de fila quando faltar 1 pessoa antes do cliente.

---

## 8. Segurança e Ocultação da Área Administrativa

- **RN-24 (Rota Secreta Não-Óbvia)**:
  - **Proibido** expor `/admin`, `/administrador`, `/painel`, `/dashboard`, `/login-admin`, `/env`.
  - A rota administrativa é definida dinamicamente pela variável de ambiente `ADMIN_PORTAL_SLUG` (ex: `/demo-portal-removed`), sem qualquer link visível no site público.
  - Rotas óbvias (`/admin`, `/administrador`, `/wp-admin`, `/.env`) retornam `404 Not Found` padrão para não vazar a existência do painel.
- **RN-25 (Autenticação e Sessão)**:
  - Senhas armazenadas com hash seguro (`scrypt` com salt aleatório).
  - Sessão via cookie `HttpOnly`, `SameSite=Lax`, `Secure` (em HTTPS), assinado com HMAC-SHA256 (`AUTH_SECRET`).
  - Rate limiting por IP nas tentativas de login para impedir força bruta.
  - Cabeçalhos `X-Robots-Tag: noindex, nofollow` e `robots.txt` bloqueando indexação da rota secreta.
- **RN-26 (Proteção de APIs)**:
  - Todas as APIs administrativas (`/api/staff/*`) exigem validação de sessão `BARBER`/`ADMIN` no servidor antes de qualquer leitura ou escrita.
  - Webhooks externos (`/api/webhooks/*`) exigem validação de segredo (`x-webhook-secret` / assinatura).
