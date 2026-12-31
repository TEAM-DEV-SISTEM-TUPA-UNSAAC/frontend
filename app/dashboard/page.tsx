import type { Metadata } from "next";
import { Suspense } from "react";
import DashboardOperativo from "./DashboardOperativo";
import styles from "./dashboard.module.css";

export const metadata: Metadata = {
  title: "Expedientes — Panel Administrativo",
  description:
    "Bandeja operativa de expedientes TUPA con filtros avanzados y alertas críticas de Silencio Administrativo Positivo.",
};

export default function DashboardPage() {
  return (
    <Suspense
      fallback={<p className={styles.fallback}>Cargando bandeja de expedientes…</p>}
    >
      <DashboardOperativo />
    </Suspense>
  );
}
