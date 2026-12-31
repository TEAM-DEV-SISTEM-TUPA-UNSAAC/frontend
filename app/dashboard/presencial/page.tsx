import type { Metadata } from "next";
import { Suspense } from "react";
import RegistroPresencial from "./RegistroPresencial";
import styles from "./presencial.module.css";

export const metadata: Metadata = {
  title: "Registro Manual / Presencial",
  description:
    "Ventanilla presencial de Mesa de Partes UNSAAC para registrar solicitudes en las 7 sedes/filiales e imprimir el ticket térmico de 80 mm.",
};

export default function DashboardPresencialPage() {
  return (
    <Suspense
      fallback={
        <p className={styles.fallback} role="status">
          Cargando ventanilla de registro presencial…
        </p>
      }
    >
      <RegistroPresencial />
    </Suspense>
  );
}
