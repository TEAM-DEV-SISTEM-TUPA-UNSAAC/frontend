import type { Metadata } from "next";
import { Suspense } from "react";
import ReportesEstadisticas from "./ReportesEstadisticas";
import styles from "./reportes.module.css";

export const metadata: Metadata = {
  title: "Reportes y Estadísticas — Panel Administrativo",
  description:
    "Indicadores operativos en tiempo real, distribución por dependencia, eficiencia de despacho y exportación CSV del Sistema TUPA UNSAAC.",
};

export default function ReportesPage() {
  return (
    <Suspense
      fallback={
        <p className={styles.fallback}>Cargando reportes y estadísticas…</p>
      }
    >
      <ReportesEstadisticas />
    </Suspense>
  );
}
