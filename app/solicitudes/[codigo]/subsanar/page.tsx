import type { Metadata } from "next";
import { Suspense } from "react";
import SubsanacionExpediente from "./SubsanacionExpediente";
import styles from "./subsanar.module.css";

export const metadata: Metadata = {
  title: "Subsanación de Observaciones (48h)",
  description:
    "Reemplaza los documentos observados de tu expediente TUPA UNSAAC dentro del plazo legal de 48 horas hábiles.",
};

interface SubsanarPageProps {
  params: Promise<{ codigo: string }>;
}

function SubsanarFallback() {
  return (
    <div className={styles.pagina} role="status" aria-label="Cargando subsanación">
      <div className={styles.skeletonBar} style={{ width: "280px", height: "16px" }} />
      <div className={`${styles.card} ${styles.skeletonStack}`}>
        <div className={styles.skeletonBar} style={{ width: "55%", height: "26px" }} />
        <div className={styles.skeletonBar} style={{ width: "80%", height: "18px" }} />
      </div>
    </div>
  );
}

async function SubsanarContent({ params }: SubsanarPageProps) {
  const { codigo } = await params;
  return <SubsanacionExpediente codigo={codigo} />;
}

export default function SubsanarPage({ params }: SubsanarPageProps) {
  return (
    <Suspense fallback={<SubsanarFallback />}>
      <SubsanarContent params={params} />
    </Suspense>
  );
}
