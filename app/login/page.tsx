import type { Metadata } from "next";
import { Suspense } from "react";
import LoginDual from "./LoginDual";
import styles from "./login.module.css";

export const metadata: Metadata = {
  title: "Iniciar Sesión — Portal TUPA UNSAAC",
  description:
    "Acceso seguro para ciudadanos, estudiantes y personal administrativo al Portal TUPA Digital de la UNSAAC, además de consulta rápida de expedientes.",
};

function LoginFallback() {
  return (
    <div className={styles.fallback} role="status" aria-label="Cargando acceso">
      <div className={styles.fallbackCard} />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginDual />
    </Suspense>
  );
}
