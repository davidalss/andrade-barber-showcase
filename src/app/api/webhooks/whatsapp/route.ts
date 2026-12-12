import { NextRequest, NextResponse } from "next/server";
import { processWhatsAppIncoming } from "@/lib/whatsapp/bot";

// Cache simples de idempotencia em memoria para evitar duplicacao na Evolution API
const processedMessageIds = new Set<string>();

export async function POST(req: NextRequest) {
  const expectedSecret = process.env.WHATSAPP_WEBHOOK_SECRET;
  if (expectedSecret) {
    const provided = req.headers.get("x-webhook-secret");
    if (provided !== expectedSecret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const body = await req.json();
    const event = String(body?.event || "").toLowerCase();

    if (event !== "messages.upsert" && event !== "messages_upsert") {
      return NextResponse.json({ status: "ignored_event" });
    }

    const msg = body?.data;
    if (!msg?.key || msg.key.fromMe) {
      return NextResponse.json({ status: "ignored_from_me" });
    }

    const remoteJid: string = msg.key.remoteJid || "";
    if (!remoteJid || remoteJid.endsWith("@g.us")) {
      // Ignora grupos
      return NextResponse.json({ status: "ignored_group" });
    }

    const messageId: string = msg.key.id;
    if (messageId) {
      if (processedMessageIds.has(messageId)) {
        return NextResponse.json({ status: "duplicate_ignored" });
      }
      processedMessageIds.add(messageId);
      setTimeout(() => processedMessageIds.delete(messageId), 10 * 60_000);
    }

    const text: string =
      msg.message?.conversation ||
      msg.message?.extendedTextMessage?.text ||
      msg.message?.buttonsResponseMessage?.selectedDisplayText ||
      "";

    if (!text.trim()) {
      return NextResponse.json({ status: "empty_text" });
    }

    const rawPhone = remoteJid.replace("@s.whatsapp.net", "");

    // Processa em background sem segurar a resposta do webhook
    void processWhatsAppIncoming({
      rawPhone,
      pushName: msg.pushName,
      text,
    }).catch((err) => console.error("[WPP Bot] Erro assincrono:", err));

    return NextResponse.json({ status: "received" });
  } catch (err) {
    console.error("Webhook WhatsApp error:", err);
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}
