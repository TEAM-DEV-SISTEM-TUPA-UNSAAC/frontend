import type { Metadata } from "next";
import { Suspense } from "react";
import MisSolicitudesProtegida from "./MisSolicitudesProtegida";
import styles from "./bandeja.module.css";

export const metadata: Metadata = {
  title: "Mis Solicitudes",
  description:
    "Bandeja personal para consultar el estado, los plazos legales y las subsanaciones de tus trámites TUPA UNSAAC.",
};

function BandejaFallback() {
  return (
    <div className={styles.pagina} role="status" aria-label="Cargando solicitudes">
      <p className={styles.fecha}>Cargando Mis Solicitudes…</p>
    </div>
  );
}

export default function MisSolicitudesPage() {
  return (
    <Suspense fallback={<BandejaFallback />}>
      <MisSolicitudesProtegida />
    </Suspense>
  );
}
