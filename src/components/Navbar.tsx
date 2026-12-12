"use client";

import { useState } from "react";
import { Menu, X, Scissors, Calendar, Crown, Instagram, MessageCircle } from "lucide-react";

export function Navbar() {
  const [open, setOpen] = useState(false);

  const links = [
    { href: "#servicos", label: "Serviços", icon: Scissors },
    { href: "#planos", label: "Planos Mensais", icon: Crown },
    { href: "#agendar", label: "Agendar", icon: Calendar },
    { href: "#meus-cortes", label: "Meus Cortes", icon: Scissors },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-ash bg-obsidian/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <a href="#" className="flex items-center gap-3 group">
          <img
            src="/images/andrade-logo.jpg"
            alt="Andrade Barber Logo"
            className="h-11 w-11 rounded-sm border border-ash object-cover grayscale contrast-125 transition group-hover:border-chalk"
          />
          <div>
            <span className="font-display text-xl tracking-wider text-chalk uppercase">
              Andrade Barber
            </span>
            <span className="block font-mono text-[10px] tracking-[0.2em] text-silver uppercase">
              Skate • Grafite • Navalha
            </span>
          </div>
        </a>

        <nav className="hidden md:flex items-center gap-6">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="font-mono text-xs uppercase tracking-widest text-silver transition hover:text-chalk"
            >
              {l.label}
            </a>
          ))}
          <a
            href="https://instagram.com/barberandrade13"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram Andrade Barber"
            className="border border-ash p-2 text-silver transition hover:border-chalk hover:text-chalk"
          >
            <Instagram className="h-4 w-4" />
          </a>
          <a
            href="https://wa.me/5541999990000?text=%2Fcorte"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp Andrade Barber"
            className="border border-ash p-2 text-silver transition hover:border-chalk hover:text-chalk"
          >
            <MessageCircle className="h-4 w-4" />
          </a>
          <a
            href="#agendar"
            className="border-2 border-chalk bg-chalk px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-obsidian transition hover:bg-obsidian hover:text-chalk"
          >
            Agendar Agora
          </a>
        </nav>

        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label="Abrir menu"
          className="md:hidden border border-ash p-2 text-chalk hover:border-chalk"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-ash bg-charcoal px-4 py-4 space-y-3">
          {links.map((l) => {
            const Icon = l.icon;
            return (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 py-2 font-mono text-sm uppercase tracking-wider text-silver hover:text-chalk"
              >
                <Icon className="h-4 w-4" />
                {l.label}
              </a>
            );
          })}
        </div>
      )}
    </header>
  );
}
