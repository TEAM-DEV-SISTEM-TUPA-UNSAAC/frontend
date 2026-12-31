import type { Metadata } from "next";
import { Suspense } from "react";
import HistorialActividad from "./HistorialActividad";
import styles from "./actividad.module.css";

export const metadata: Metadata = {
  title: "Historial de Actividad — Panel Administrativo",
  description:
    "Bitácora cronológica de auditoría y trazabilidad de despachos sobre los expedientes del Sistema TUPA UNSAAC.",
};

export default function ActividadPage() {
  return (
    <Suspense
      fallback={
        <p className={styles.fallback}>Cargando historial de auditoría…</p>
      }
    >
      <HistorialActividad />
    </Suspense>
  );
}
