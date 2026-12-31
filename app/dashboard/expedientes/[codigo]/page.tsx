import type { Metadata } from "next";
import { Suspense } from "react";
import MesaCalificacion from "./MesaCalificacion";
import styles from "./mesaCalificacion.module.css";

export const metadata: Metadata = {
  title: "Mesa de Calificación Documental — Panel Administrativo TUPA UNSAAC",
  description:
    "Revisión documental foliada, calificación por excepción, Visor Split-Screen y emisión de dictamen TUPA UNSAAC.",
};

interface ExpedienteAdminPageProps {
  params: Promise<{ codigo: string }>;
}

async function MesaCalificacionContent({ params }: ExpedienteAdminPageProps) {
  const { codigo } = await params;
  return <MesaCalificacion codigo={codigo} />;
}

export default function ExpedienteAdminPage({ params }: ExpedienteAdminPageProps) {
  return (
    <Suspense
      fallback={
        <p className={styles.fallback}>Cargando Mesa de Calificación Documental…</p>
      }
    >
      <MesaCalificacionContent params={params} />
    </Suspense>
  );
}
