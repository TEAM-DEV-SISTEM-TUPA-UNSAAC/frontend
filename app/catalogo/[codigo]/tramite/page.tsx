import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, getProcedimientoByCodigo } from "@/lib/api";
import TramiteProtegido from "./TramiteProtegido";
import styles from "./wizard.module.css";

export const metadata: Metadata = {
  title: "Solicitud de Trámite Virtual",
  description:
    "Asistente guiado en 4 pasos para presentar solicitudes virtuales en el Portal TUPA Digital de la UNSAAC.",
};

type RutaSolicitudProps = { params: Promise<{ codigo: string }> };

async function DisponibilidadSolicitud({ params }: RutaSolicitudProps) {
  const { codigo } = await params;
  const procedimiento = await getProcedimientoByCodigo(codigo, { cache: "no-store" }).catch(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 404) notFound();
      return null;
    }
  );

  if (procedimiento && procedimiento.canal_virtual) {
    return <TramiteProtegido procedimiento={procedimiento} />;
  }

  const ficha = `/catalogo/${encodeURIComponent(procedimiento?.codigo ?? codigo)}`;
  const aviso = procedimiento
    ? "Este trámite se presenta por los canales indicados en su ficha. No admite solicitudes virtuales."
    : "No pudimos cargar el trámite. Intenta abrir la solicitud desde su ficha.";

  return (
    <div className={styles.pagina}>
      <section className={styles.panel}>
        <h1>Solicitud de trámite virtual</h1>
        {procedimiento && <p>{procedimiento.denominacion}</p>}
        <p role="status">{aviso}</p>
        <Link href={ficha} className={styles.botonSecundario}>
          Volver a la ficha
        </Link>
      </section>
    </div>
  );
}

export default function TramitePage({ params }: RutaSolicitudProps) {
  return (
    <Suspense
      fallback={
        <p role="status" className={styles.pagina}>
          Cargando disponibilidad del trámite…
        </p>
      }
    >
      <DisponibilidadSolicitud params={params} />
    </Suspense>
  );
}
