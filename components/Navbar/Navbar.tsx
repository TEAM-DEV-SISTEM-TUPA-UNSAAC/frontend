"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, Menu, X, Landmark } from "lucide-react";
import styles from "./Navbar.module.css";

const navLinks = [
  { label: "Inicio", href: "/" },
  { label: "Catálogo TUPA", href: "/catalogo" },
  { label: "Categorías", href: "/#categorias" },
  { label: "Ayuda y orientación", href: "/ayuda" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (pathname?.startsWith("/login") || pathname?.startsWith("/dashboard")) {
    return null;
  }

  const links = navLinks.map(({ label, href }) => {
    const active = pathname === href || (href !== "/" && pathname?.startsWith(`${href}/`));
    return (
      <li key={href} className={styles.navItem}>
        <Link href={href} aria-current={active ? "page" : undefined}
          onClick={() => setMobileMenuOpen(false)}
          className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}>
          {label}
        </Link>
      </li>
    );
  });

  return (
    <header className={styles.headerWrapper}>
      <div className={styles.topbar}>
        <div className={styles.topbarContainer}>
          <div className={styles.topbarLeft}>
            <span className={styles.topbarDot} aria-hidden="true" />
            <span>Portal de Transparencia y Servicios TUPA</span>
          </div>
          <Link href="/ayuda#orientacion" className={styles.topbarLink}>Orientación al usuario</Link>
        </div>
      </div>

      <nav className={styles.navbar} aria-label="Navegación principal">
        <div className={styles.navContainer}>
          <Link href="/" className={styles.brand} onClick={() => setMobileMenuOpen(false)}>
            <span className={styles.brandLogoBox}>
              <Landmark size={20} strokeWidth={2.2} aria-hidden="true" />
            </span>
            <span className={styles.brandText}>
              <span className={styles.brandTitle}>UNSAAC</span>
              <span className={styles.brandSubtitle}>PORTAL TUPA DIGITAL</span>
            </span>
          </Link>

          <ul className={styles.navMenu}>{links}</ul>

          <div className={styles.navActions}>
            <Link href="/catalogo" className={styles.iconBtn} aria-label="Buscar en el catálogo"
              onClick={() => setMobileMenuOpen(false)}>
              <Search size={18} aria-hidden="true" />
            </Link>
            <button type="button" className={styles.mobileToggle}
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen} aria-controls="menu-movil"
              aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}>
              {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>

        <ul id="menu-movil" className={mobileMenuOpen ? styles.mobileMenuOpen : styles.mobileMenuHidden}>
          {links}
        </ul>
      </nav>
    </header>
  );
}
