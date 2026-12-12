import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-obsidian px-4 text-center text-chalk">
      <h1 className="font-display text-7xl uppercase tracking-wider">404</h1>
      <p className="mt-2 font-mono text-sm text-silver">
        Página não encontrada.
      </p>
      <Link
        href="/"
        className="mt-6 border-2 border-chalk bg-chalk px-5 py-2.5 font-mono text-xs font-bold uppercase text-obsidian"
      >
        Voltar para Andrade Barber
      </Link>
    </div>
  );
}
