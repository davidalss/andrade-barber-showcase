"use client";

import { useEffect, useState } from "react";
import { Download, Share, PlusSquare, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Boolean((window.navigator as any).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua);
    setIsIos(iosDevice);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  async function handleInstallClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
      }
      return;
    }
    if (isIos) {
      setShowIosGuide(true);
    }
  }

  return (
    <>
      <div className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-md border-2 border-chalk bg-charcoal/95 p-3.5 shadow-[4px_4px_0px_#000000] backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/images/andrade-logo.jpg"
              alt="Andrade Barber App"
              className="h-10 w-10 border border-ash object-cover grayscale"
            />
            <div>
              <p className="font-display text-sm uppercase tracking-wider text-chalk">
                App Andrade Barber
              </p>
              <p className="font-mono text-[10px] text-silver">
                Adicione na tela inicial do celular
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 border border-chalk bg-chalk px-3 py-1.5 font-mono text-[11px] font-bold uppercase text-obsidian"
            >
              <Download className="h-3.5 w-3.5" />
              Instalar
            </button>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="Fechar"
              className="p-1 text-silver hover:text-chalk"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {showIosGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/85 p-4 backdrop-blur-sm">
          <div className="manga-panel-white w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-ash pb-3">
              <h3 className="font-display text-xl uppercase text-chalk">
                Instalar no iPhone
              </h3>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="text-silver hover:text-chalk"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ol className="space-y-3 font-mono text-xs text-silver">
              <li className="flex items-start gap-2.5">
                <Share className="h-4 w-4 text-chalk shrink-0 mt-0.5" />
                <span>
                  1. Toque no ícone de <strong className="text-chalk">Compartilhar</strong> na barra inferior do Safari.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <PlusSquare className="h-4 w-4 text-chalk shrink-0 mt-0.5" />
                <span>
                  2. Role para baixo e toque em{" "}
                  <strong className="text-chalk">Adicionar à Tela de Início</strong>.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full border border-chalk bg-chalk py-2.5 font-mono text-xs font-bold uppercase text-obsidian"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
}
