import type { Metadata } from "next";
import { Suspense } from "react";
import SeguimientoExpediente from "./SeguimientoExpediente";
import styles from "./seguimiento.module.css";

export const metadata: Metadata = {
  title: "Seguimiento de Expediente",
  description:
    "Consulta en tiempo real la trazabilidad, plazos legales, documentos adjuntos y cargo oficial imprimible con QR de tu expediente TUPA UNSAAC.",
};

interface SeguimientoPageProps {
  params: Promise<{ codigo: string }>;
}

function SeguimientoFallback() {
  return (
    <div className={styles.pagina} role="status" aria-label="Cargando seguimiento">
      <div className={styles.skeletonBar} style={{ width: "260px", height: "16px" }} />
      <div className={`${styles.card} ${styles.skeletonCard}`}>
        <div className={styles.skeletonBar} style={{ width: "42%", height: "28px" }} />
        <div className={styles.skeletonBar} style={{ width: "70%", height: "20px" }} />
      </div>
    </div>
  );
}

async function SeguimientoContent({ params }: SeguimientoPageProps) {
  const { codigo } = await params;
  return <SeguimientoExpediente codigo={codigo} />;
}

export default function SeguimientoPage({ params }: SeguimientoPageProps) {
  return (
    <Suspense fallback={<SeguimientoFallback />}>
      <SeguimientoContent params={params} />
    </Suspense>
  );
}
