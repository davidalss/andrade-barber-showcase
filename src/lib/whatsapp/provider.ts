import QRCode from "qrcode";

/**
 * Provedor de WhatsApp (Pessoal / Business) via Evolution API v2.
 */
function getEvoConfig() {
  return {
    url: (process.env.EVOLUTION_API_URL || "http://localhost:8080").replace(/\/$/, ""),
    apiKey: process.env.EVOLUTION_API_KEY || "",
    instance: process.env.EVOLUTION_INSTANCE_NAME || "andrade-barber",
  };
}

function getWebhookUrl(): string {
  const internalBase =
    process.env.INTERNAL_APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://app:3000";
  return `${internalBase.replace(/\/$/, "")}/api/webhooks/whatsapp`;
}

async function createFreshInstance() {
  const { url, apiKey, instance } = getEvoConfig();
  const webhookSecret = process.env.WHATSAPP_WEBHOOK_SECRET || "";

  await fetch(`${url}/instance/create`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: apiKey },
    body: JSON.stringify({
      instanceName: instance,
      qrcode: true,
      integration: "WHATSAPP-BAILEYS",
      webhook: {
        url: getWebhookUrl(),
        byEvents: false,
        base64: false,
        headers: { "x-webhook-secret": webhookSecret },
        events: ["MESSAGES_UPSERT", "CONNECTION_UPDATE"],
      },
    }),
  });
}

export async function sendWhatsAppText(
  phone: string,
  text: string
): Promise<{ sent: boolean; error?: string }> {
  const { url, apiKey, instance } = getEvoConfig();
  const cleanPhone = phone.replace(/\D/g, "");
  if (!cleanPhone) return { sent: false, error: "Telefone vazio" };

  try {
    const res = await fetch(`${url}/message/sendText/${instance}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: apiKey,
      },
      body: JSON.stringify({
        number: cleanPhone,
        text,
        delay: 600,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      const body = await res.text();
      return { sent: false, error: `HTTP ${res.status}: ${body}` };
    }
    return { sent: true };
  } catch (err) {
    console.warn("[WhatsApp] Nao foi possivel enviar via Evolution API:", err);
    return { sent: false, error: "Evolution API offline" };
  }
}

export async function resetEvolutionInstance() {
  const { url, apiKey, instance } = getEvoConfig();
  try {
    await fetch(`${url}/instance/logout/${instance}`, {
      method: "DELETE",
      headers: { apikey: apiKey },
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});

    await fetch(`${url}/instance/delete/${instance}`, {
      method: "DELETE",
      headers: { apikey: apiKey },
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});

    await createFreshInstance();
    return getEvolutionConnectionStatus();
  } catch {
    return {
      connected: false,
      state: "offline",
      error: "Erro ao reiniciar instância WhatsApp.",
    };
  }
}

export async function getEvolutionConnectionStatus(): Promise<{
  connected: boolean;
  state: string;
  qrBase64?: string;
  error?: string;
}> {
  const { url, apiKey, instance } = getEvoConfig();
  try {
    const stateRes = await fetch(
      `${url}/instance/connectionState/${instance}`,
      {
        headers: { apikey: apiKey },
        signal: AbortSignal.timeout(5000),
      }
    );

    if (stateRes.status === 404) {
      await createFreshInstance();
    } else if (stateRes.ok) {
      const data = await stateRes.json();
      const state = data?.instance?.state || data?.state || "close";
      if (state === "open") {
        return { connected: true, state: "open" };
      }
    }

    const qrRes = await fetch(`${url}/instance/connect/${instance}`, {
      headers: { apikey: apiKey },
      signal: AbortSignal.timeout(8000),
    });

    if (qrRes.ok) {
      const qrData = await qrRes.json();
      let qrBase64: string | undefined;

      // Gera QR Code 100% preto e branco a partir da string 'code'
      if (qrData?.code) {
        qrBase64 = await QRCode.toDataURL(String(qrData.code), {
          width: 280,
          margin: 2,
          color: {
            dark: "#050507",
            light: "#FFFFFF",
          },
        });
      } else if (qrData?.base64 || qrData?.qrcode?.base64) {
        const raw = qrData?.base64 || qrData?.qrcode?.base64;
        qrBase64 = raw.startsWith("data:image")
          ? raw
          : `data:image/png;base64,${raw}`;
      }

      return {
        connected: false,
        state: "connecting",
        qrBase64,
      };
    }

    return { connected: false, state: "disconnected" };
  } catch {
    return {
      connected: false,
      state: "offline",
      error: "Container Evolution API inacessível no momento.",
    };
  }
}
