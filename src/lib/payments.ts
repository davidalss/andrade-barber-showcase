import crypto from "node:crypto";

export interface PixChargeRequest {
  amountCents: number;
  description: string;
  payerName: string;
  payerPhone: string;
  referenceId: string;
}

export interface PixChargeResult {
  provider: "SANDBOX" | "PAGBANK" | "MERCADOPAGO";
  externalId: string;
  pixCopyPaste: string;
  status: "PENDING" | "PAID";
}

export interface CardCheckoutResult {
  provider: "SANDBOX" | "PAGBANK" | "MERCADOPAGO";
  externalId: string;
  checkoutUrl: string;
}

function getPagBankBaseUrl(): string {
  const isSandbox = process.env.PAGBANK_SANDBOX === "true";
  return isSandbox
    ? "https://sandbox.api.pagseguro.com"
    : "https://api.pagseguro.com";
}

/**
 * Gera cobranca Pix no provedor configurado (PagBank, Mercado Pago ou Sandbox).
 * NUNCA armazena dados bancarios ou de cartao do cliente no banco local.
 */
export async function createPixCharge(
  req: PixChargeRequest
): Promise<PixChargeResult> {
  const provider = (process.env.PAYMENT_PROVIDER || "sandbox").toLowerCase();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (provider === "pagbank" && process.env.PAGBANK_TOKEN) {
    const expiration = new Date(Date.now() + 30 * 60_000).toISOString();
    const digits = req.payerPhone.replace(/\D/g, "");
    const local = digits.startsWith("55") ? digits.slice(2) : digits;
    const area = local.slice(0, 2) || "41";
    const number = local.slice(2) || "999990000";

    const res = await fetch(`${getPagBankBaseUrl()}/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.PAGBANK_TOKEN}`,
        accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        reference_id: req.referenceId,
        customer: {
          name: req.payerName,
          email: `${digits || "cliente"}@cliente.andradebarber.com.br`,
          phones: [{ country: "55", area, number, type: "MOBILE" }],
        },
        items: [
          {
            reference_id: req.referenceId,
            name: req.description.slice(0, 60),
            quantity: 1,
            unit_amount: req.amountCents,
          },
        ],
        qr_codes: [
          {
            amount: { value: req.amountCents },
            expiration_date: expiration,
          },
        ],
        notification_urls: [`${appUrl}/api/webhooks/payments`],
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const pixText =
        data?.qr_codes?.[0]?.text ||
        data?.charges?.[0]?.payment_method?.pix?.qr_code?.text ||
        `PAGBANK-PIX-${data.id}`;
      return {
        provider: "PAGBANK",
        externalId: String(data.id),
        pixCopyPaste: pixText,
        status: "PENDING",
      };
    }
  }

  if (provider === "mercadopago" && process.env.MERCADOPAGO_ACCESS_TOKEN) {
    const res = await fetch("https://api.mercadopago.com/v1/payments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": req.referenceId,
      },
      body: JSON.stringify({
        transaction_amount: Number((req.amountCents / 100).toFixed(2)),
        description: req.description,
        payment_method_id: "pix",
        external_reference: req.referenceId,
        payer: {
          email: `${req.payerPhone}@cliente.andradebarber.com.br`,
          first_name: req.payerName,
        },
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const qr =
        data?.point_of_interaction?.transaction_data?.qr_code ||
        `MP-PIX-${data.id}`;
      return {
        provider: "MERCADOPAGO",
        externalId: String(data.id),
        pixCopyPaste: qr,
        status: "PENDING",
      };
    }
  }

  const fakeId = `SBX-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
  const amountStr = (req.amountCents / 100).toFixed(2);
  const pixPayload = `00020126580014BR.GOV.BCB.PIX0136andrade-barber-pix-sandbox520400005303986540${amountStr.length}${amountStr}5802BR5914ANDRADE BARBER6008CURITIBA62070503${fakeId.slice(0, 6)}6304ABCD`;

  return {
    provider: "SANDBOX",
    externalId: fakeId,
    pixCopyPaste: pixPayload,
    status: "PENDING",
  };
}

/**
 * Gera link externo de Checkout (Cartao Credito/Debito) via API PagBank / Mercado Pago.
 * Zero dados de cartao trafegam ou sao salvos no sistema da barbearia.
 */
export async function createCardCheckoutLink(
  req: PixChargeRequest
): Promise<CardCheckoutResult> {
  const provider = (process.env.PAYMENT_PROVIDER || "sandbox").toLowerCase();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  if (provider === "pagbank" && process.env.PAGBANK_TOKEN) {
    const res = await fetch(`${getPagBankBaseUrl()}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.PAGBANK_TOKEN}`,
        accept: "application/json",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        reference_id: req.referenceId,
        items: [
          {
            reference_id: req.referenceId,
            name: req.description.slice(0, 60),
            quantity: 1,
            unit_amount: req.amountCents,
          },
        ],
        payment_methods: [
          { type: "CREDIT_CARD" },
          { type: "DEBIT_CARD" },
          { type: "PIX" },
        ],
        redirect_url: `${appUrl}/#meus-cortes`,
        notification_urls: [`${appUrl}/api/webhooks/payments`],
      }),
    });

    if (res.ok) {
      const data = await res.json();
      const payLink =
        data?.links?.find((l: { rel: string; href: string }) => l.rel === "PAY")
          ?.href || `${appUrl}/api/receipts/${req.referenceId}`;
      return {
        provider: "PAGBANK",
        externalId: String(data.id),
        checkoutUrl: payLink,
      };
    }
  }

  if (provider === "mercadopago" && process.env.MERCADOPAGO_ACCESS_TOKEN) {
    const res = await fetch(
      "https://api.mercadopago.com/checkout/preferences",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: [
            {
              title: req.description,
              quantity: 1,
              currency_id: "BRL",
              unit_price: Number((req.amountCents / 100).toFixed(2)),
            },
          ],
          external_reference: req.referenceId,
          notification_url: `${appUrl}/api/webhooks/payments`,
          back_urls: {
            success: `${appUrl}/#meus-cortes`,
            failure: `${appUrl}/#agendar`,
          },
          auto_return: "approved",
        }),
      }
    );

    if (res.ok) {
      const data = await res.json();
      return {
        provider: "MERCADOPAGO",
        externalId: String(data.id),
        checkoutUrl: data.init_point || data.sandbox_init_point,
      };
    }
  }

  const fakeId = `CHK-${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
  return {
    provider: "SANDBOX",
    externalId: fakeId,
    checkoutUrl: `${appUrl}/api/receipts/${req.referenceId}`,
  };
}
