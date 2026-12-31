import type { Metadata } from "next";
import Link from "next/link";
import styles from "../consulta.module.css";

export const metadata: Metadata = { title: "Ayuda y orientación" };

export default function AyudaPage() {
  return (
    <div className={styles.container}>
      <nav className={styles.breadcrumb} aria-label="Ruta de navegación">
        <Link href="/">Inicio</Link><span aria-hidden="true">›</span><span>Ayuda</span>
      </nav>

      <section className={styles.panel}>
        <h1>Ayuda y orientación</h1>
        <p>Encuentra el trámite adecuado y revisa cómo presentar tu solicitud.</p>
      </section>

      <section id="orientacion" className={styles.panel}>
        <h2>Consulta sobre un trámite</h2>
        <ul>
          <li>Busca por nombre o código en el <Link href="/catalogo">Catálogo TUPA</Link>.</li>
          <li>Abre la ficha para revisar los requisitos, el costo, el plazo y el canal de atención.</li>
          <li>Si tienes dudas, comunícate con la Unidad de Atención al Usuario TUPA al{" "}
            <a href="tel:+5184232398">084-232398</a>, anexo 1104.
          </li>
        </ul>
      </section>

      <section id="normativa" className={styles.panel}>
        <h2>Normativa del TUPA</h2>
        <p>
          Revisa el marco legal y el número de página del compendio en la ficha del trámite.
          Consulta también el{" "}
          <a
            href="https://www.transparencia.gob.pe/"
            target="_blank"
            rel="noopener noreferrer"
          >
            Portal de Transparencia Estándar
          </a>
          .
        </p>
      </section>
    </div>
  );
}
