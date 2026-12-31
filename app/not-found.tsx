import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
      <p className="font-mono text-sm font-bold text-blue-700">Error 404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
        No encontramos la página que buscas
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600 sm:text-base">
        Es posible que el enlace haya cambiado o que la dirección esté
        incompleta. Puedes volver al inicio o consultar el catálogo de trámites.
      </p>
      <div className="mt-6 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Ir al inicio
        </Link>
        <Link
          href="/catalogo"
          className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Ver catálogo
        </Link>
      </div>
    </section>
  );
}
