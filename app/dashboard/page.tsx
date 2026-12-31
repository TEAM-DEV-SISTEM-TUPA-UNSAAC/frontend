import type { Metadata } from "next";
import { Suspense } from "react";
import DashboardProtegido from "./DashboardProtegido";
import styles from "./dashboard.module.css";

export const metadata: Metadata = {
  title: "Panel Administrativo — TUPA UNSAAC",
  description:
    "Panel interno protegido para operadores de Mesa de Partes, evaluadores y administradores del Sistema TUPA UNSAAC.",
};

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className={styles.fallback}>Cargando panel administrativo…</p>}>
      <DashboardProtegido />
    </Suspense>
  );
}
