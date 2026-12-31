import Link from "next/link";
import styles from "../../consulta.module.css";

export default function ProcedimientoNotFound() {
  return (
    <div className={styles.container}>
      <section className={styles.panel}>
        <h1>Trámite no encontrado</h1>
        <p>Verifica el código o busca el trámite por nombre en el catálogo.</p>
        <p><Link href="/catalogo">Volver al catálogo</Link></p>
      </section>
    </div>
  );
}
