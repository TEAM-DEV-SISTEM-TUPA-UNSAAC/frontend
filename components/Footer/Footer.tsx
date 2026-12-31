"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin } from "lucide-react";
import styles from "./Footer.module.css";

export default function Footer() {
  const pathname = usePathname();

  if (pathname?.startsWith("/login") || pathname?.startsWith("/dashboard")) {
    return null;
  }

  return (
    <footer className={styles.footer}>
      <div className={styles.footerContainer}>
        <div className={styles.grid}>
          <div className={styles.colBrand}>
            <div className={styles.brandHeader}>
              <span className={styles.brandDot} aria-hidden="true" />
              <span className={styles.brandName}>UNSAAC · TUPA</span>
            </div>
            <p className={styles.colDesc}>
              Texto Único de Procedimientos Administrativos de la Universidad Nacional de San Antonio Abad del Cusco.
            </p>
            <div className={styles.colAddress}>
              <MapPin size={15} aria-hidden="true" />
              <span>Av. de la Cultura 733, Cusco, Perú</span>
            </div>
          </div>

          <div>
            <h2 className={styles.colTitle}>Servicios digitales</h2>
            <ul className={styles.linkList}>
              <li><Link href="/catalogo" className={styles.footerLink}>Catálogo de procedimientos</Link></li>
              <li><Link href="/#categorias" className={styles.footerLink}>Categorías del TUPA</Link></li>
              <li><Link href="/ayuda#orientacion" className={styles.footerLink}>Ayuda y orientación</Link></li>
            </ul>
          </div>

          <div>
            <h2 className={styles.colTitle}>Transparencia</h2>
            <ul className={styles.linkList}>
              <li><Link href="/ayuda#normativa" className={styles.footerLink}>Normativa del TUPA</Link></li>
              <li>
                <a
                  href="https://www.transparencia.gob.pe/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.footerLink}
                >
                  Portal de Transparencia Estándar
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className={styles.bottomBar}>
        <div className={styles.bottomContainer}>
          <p>Universidad Nacional de San Antonio Abad del Cusco</p>
        </div>
      </div>
    </footer>
  );
}
