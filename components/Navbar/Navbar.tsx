"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, User, Menu, X, Landmark } from "lucide-react";
import styles from "./Navbar.module.css";

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Do not render public header in admin/login views
  if (pathname?.startsWith("/login") || pathname?.startsWith("/dashboard")) {
    return null;
  }

  const isActive = (path: string) => {
    if (path === "/" && pathname === "/") return true;
    if (path !== "/" && pathname?.startsWith(path)) return true;
    return false;
  };

  const navLinks = [
    { label: "Inicio", href: "/" },
    { label: "Catálogo TUPA", href: "/catalogo" },
    { label: "Categorías", href: "/catalogo#categorias" },
    { label: "Mis Solicitudes", href: "/solicitudes" },
    { label: "Ayuda y Orientación", href: "/healp" },
  ];

  return (
    <header className={styles.headerWrapper}>
      {/* Top Banner Bar */}
      <div className={styles.topbar}>
        <div className={styles.topbarContainer}>
          <div className={styles.topbarLeft}>
            <span className={styles.topbarDot} />
            <span>Portal de Transparencia y Servicios TUPA</span>
            <span className={styles.separator}>•</span>
            <span>Versión referencial 2024</span>
          </div>
          <div className={styles.topbarRight}>
            <Link href="/solicitudes" className={styles.topbarLink}>
              Mesa de Partes Virtual
            </Link>
            <span className={styles.separator}>•</span>
            <Link href="/login" className={styles.topbarLink}>
              Portal Administrativo (Login)
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <nav className={styles.navbar}>
        <div className={styles.navContainer}>
          {/* Logo & Brand */}
          <Link href="/" className={styles.brand}>
            <div className={styles.brandLogoBox} title="UNSAAC TUPA">
              <Landmark size={20} strokeWidth={2.2} />
            </div>
            <div className={styles.brandText}>
              <span className={styles.brandTitle}>UNSAAC</span>
              <span className={styles.brandSubtitle}>PORTAL TUPA DIGITAL</span>
            </div>
          </Link>

          {/* Navigation Links (Desktop) */}
          <ul className={styles.navMenu}>
            {navLinks.map((link) => (
              <li key={link.href} className={styles.navItem}>
                <Link
                  href={link.href}
                  className={`${styles.navLink} ${
                    isActive(link.href) ? styles.navLinkActive : ""
                  }`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>

          {/* Action Buttons */}
          <div className={styles.navActions}>
            <Link
              href="/catalogo"
              className={styles.iconBtn}
              title="Buscar en catálogo"
              aria-label="Buscar"
            >
              <Search size={18} />
            </Link>

            <Link
              href="/login"
              className={styles.userBtn}
              title="Acceso al Sistema / Iniciar Sesión"
              aria-label="Usuario"
            >
              <User size={18} />
            </Link>

            {/* Mobile Hamburger Toggle */}
            <button
              className={styles.mobileToggle}
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label="Abrir menú"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className={styles.mobileMenuOpen}>
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`${styles.navLink} ${
                  isActive(link.href) ? styles.navLinkActive : ""
                }`}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/solicitudes"
              onClick={() => setMobileMenuOpen(false)}
              className={styles.navLink}
            >
              Mesa de Partes Virtual
            </Link>
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className={styles.navLink}
            >
              Portal Administrativo (Login)
            </Link>
          </div>
        )}
      </nav>
    </header>
  );
}
