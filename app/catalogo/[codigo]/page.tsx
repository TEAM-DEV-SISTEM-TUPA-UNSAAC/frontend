import type { Metadata } from "next";
import { Suspense } from "react";
import DetalleProcedimiento from "./DetalleProcedimiento";

export const metadata: Metadata = {
  title: "Detalle de trámite",
  description:
    "Consulta requisitos, canales de pago, sedes de atención y marco legal de un trámite TUPA de la UNSAAC.",
};

interface DetallePageProps {
  params: Promise<{ codigo: string }>;
}

function DetalleFallback() {
  return (
    <div className="mx-auto w-full max-w-7xl animate-pulse px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-4 w-64 rounded bg-slate-200" />
      <div className="mt-6 flex gap-2">
        <div className="h-6 w-28 rounded bg-slate-200" />
        <div className="h-6 w-36 rounded bg-slate-200" />
      </div>
      <div className="mt-4 h-9 w-full max-w-3xl rounded bg-slate-200" />
      <div className="mt-3 h-5 w-full max-w-2xl rounded bg-slate-100" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="h-96 rounded-2xl border border-slate-200 bg-white" />
        <div className="hidden h-72 rounded-2xl border border-slate-200 bg-white lg:block" />
      </div>
    </div>
  );
}

async function DetalleContent({ params }: DetallePageProps) {
  const { codigo } = await params;
  return <DetalleProcedimiento codigo={codigo} />;
}

export default function DetallePage({ params }: DetallePageProps) {
  return (
    <Suspense fallback={<DetalleFallback />}>
      <DetalleContent params={params} />
    </Suspense>
  );
}
