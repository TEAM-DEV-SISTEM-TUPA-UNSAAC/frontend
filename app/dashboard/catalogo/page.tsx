import type { Metadata } from "next";
import { Suspense } from "react";
import GestionCatalogo from "./GestionCatalogo";
import styles from "./catalogoAdmin.module.css";

export const metadata: Metadata = {
  title: "Gestión del Catálogo TUPA",
  description:
    "Módulo administrativo para consultar, editar y mantener procedimientos, tasas, canal virtual y requisitos del Compendio TUPA UNSAAC.",
};

function CatalogoAdminFallback() {
  return (
    <div className={styles.wrapper} role="status" aria-label="Cargando gestión del catálogo">
      <div className={styles.main}>
        <div className={styles.skeletonRows}>
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className={styles.skeletonRow} aria-hidden="true" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function DashboardCatalogoPage() {
  return (
    <Suspense fallback={<CatalogoAdminFallback />}>
      <GestionCatalogo />
    </Suspense>
  );
}
