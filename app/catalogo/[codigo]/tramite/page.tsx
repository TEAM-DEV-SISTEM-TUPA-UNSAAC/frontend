import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, getProcedimientoByCodigo } from "@/lib/api";
import styles from "./wizard.module.css";

type RutaSolicitudProps = { params: Promise<{ codigo: string }> };

async function DisponibilidadSolicitud({ params }: RutaSolicitudProps) {
  const { codigo } = await params;
  const procedimiento = await getProcedimientoByCodigo(codigo, { cache: "no-store" }).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    return null;
  });

  const ficha = `/catalogo/${encodeURIComponent(procedimiento?.codigo ?? codigo)}`;
  const aviso = procedimiento
    ? procedimiento.canal_virtual
      ? "El ingreso autenticado de solicitudes virtuales aún no está disponible."
      : "Este trámite se presenta por los canales indicados en su ficha. No admite solicitudes virtuales."
    : "No pudimos cargar el trámite. Intenta abrir la solicitud desde su ficha.";

  return (
    <div className={styles.pagina}>
      <section className={styles.panel}>
        <h1>Solicitud de trámite virtual</h1>
        {procedimiento && <p>{procedimiento.denominacion}</p>}
        <p role="status">{aviso}</p>
        <Link href={ficha} className={styles.botonSecundario}>Volver a la ficha</Link>
      </section>
    </div>
  );
}

export default function TramitePage({ params }: RutaSolicitudProps) {
  return (
    <Suspense fallback={<p role="status" className={styles.pagina}>Cargando disponibilidad del trámite…</p>}>
      <DisponibilidadSolicitud params={params} />
    </Suspense>
  );
}
