"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MapPin } from "lucide-react";
import styles from "./Footer.module.css";

export default function Footer() {
  const pathname = usePathname();

  // Do not render public footer in admin/login views
  if (pathname?.startsWith("/login") || pathname?.startsWith("/dashboard")) {
    return null;
  }

  return (
    <footer className={styles.footer}>
      <div className={styles.footerContainer}>
        <div className={styles.grid}>
          {/* Col 1: UNSAAC TUPA */}
          <div className={styles.colBrand}>
            <div className={styles.brandHeader}>
              <span className={styles.brandDot} />
              <span className={styles.brandName}>UNSAAC • TUPA</span>
            </div>
            <p className={styles.colDesc}>
              Texto Único de Procedimientos Administrativos de la Universidad Nacional de San Antonio Abad del Cusco.
            </p>
            <div className={styles.colAddress}>
              <MapPin size={15} />
              <span>Sede Central: Av. de la Cultura 733, Cusco, Perú</span>
            </div>
          </div>

          {/* Col 2: SERVICIOS DIGITALES */}
          <div>
            <h4 className={styles.colTitle}>Servicios Digitales</h4>
            <ul className={styles.linkList}>
              <li>
                <Link href="/catalogo" className={styles.footerLink}>
                  Catálogo de Procedimientos
                </Link>
              </li>
              <li>
                <Link href="/solicitudes" className={styles.footerLink}>
                  Seguimiento de Expediente
                </Link>
              </li>
              <li>
                <Link href="/solicitudes" className={styles.footerLink}>
                  Mesa de Partes Virtual
                </Link>
              </li>
              <li>
                <Link href="/catalogo?filtro=tasas" className={styles.footerLink}>
                  Tasas y Aranceles
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: TRANSPARENCIA */}
          <div>
            <h4 className={styles.colTitle}>Transparencia</h4>
            <ul className={styles.linkList}>
              <li>
                <Link href="/healp" className={styles.footerLink}>
                  Resoluciones y Decretos TUPA
                </Link>
              </li>
              <li>
                <a
                  href="https://www.transparencia.gob.pe"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.footerLink}
                >
                  Portal de Transparencia Estándar
                </a>
              </li>
              <li>
                <Link href="/healp#defensoria" className={styles.footerLink}>
                  Defensoría Universitaria
                </Link>
              </li>
              <li>
                <Link href="/healp#reclamaciones" className={styles.footerLink}>
                  Libro de Reclamaciones
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: NOTA INSTITUCIONAL */}
          <div>
            <h4 className={styles.colTitle}>Nota Institucional</h4>
            <div className={styles.institutionalNote}>
              Fomento de gratuidad académica e institucional: Las solicitudes tramitadas en sede no involucran intermediarios, fines comerciales y de agilización de expedientes de terceros.
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal / Copyright Bar */}
      <div className={styles.bottomBar}>
        <div className={styles.bottomContainer}>
          <p>© 2024 Universidad Nacional de San Antonio Abad del Cusco. Todos los derechos reservados.</p>
          <div className={styles.bottomLinks}>
            <Link href="/healp#terminos" className={styles.bottomLink}>
              Términos de Uso
            </Link>
            <span>•</span>
            <Link href="/healp#privacidad" className={styles.bottomLink}>
              Privacidad
            </Link>
            <span>•</span>
            <Link href="/login" className={styles.bottomLink}>
              Acceso Administrador
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
