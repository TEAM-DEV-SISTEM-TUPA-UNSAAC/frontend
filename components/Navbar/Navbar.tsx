"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronDown,
  FileText,
  Landmark,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Search,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import styles from "./Navbar.module.css";

const navLinks = [
  { label: "Inicio", href: "/" },
  { label: "Catálogo TUPA", href: "/catalogo" },
  { label: "Categorías", href: "/#categorias" },
  { label: "Mis Solicitudes", href: "/solicitudes" },
  { label: "Ayuda y orientación", href: "/ayuda" },
];

function getShortName(fullName: string, firstName?: string, lastName?: string): string {
  const first = (firstName ?? "").trim().split(/\s+/)[0] ?? "";
  const last = (lastName ?? "").trim().split(/\s+/)[0] ?? "";
  if (first && last) return `${first} ${last}`;
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]} ${parts[1]}`;
  return parts[0] || "Mi cuenta";
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "US").toUpperCase();
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoading, isPersonal, logout } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const userTriggerRef = useRef<HTMLButtonElement>(null);
  const mobileToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!userMenuOpen) return;
    function handleOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setUserMenuOpen(false);
        userTriggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [userMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        mobileToggleRef.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
    };
  }, [mobileMenuOpen]);

  if (pathname?.startsWith("/login") || pathname?.startsWith("/dashboard")) {
    return null;
  }

  async function handleLogout() {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    await logout();
    router.push("/");
  }

  const shortName = user
    ? getShortName(user.nombre_completo, user.first_name, user.last_name)
    : "";
  const initials = user ? getInitials(user.nombre_completo) : "";

  const links = navLinks.map(({ label, href }) => {
    const active = pathname === href || (href !== "/" && pathname?.startsWith(`${href}/`));
    return (
      <li key={href} className={styles.navItem}>
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          onClick={() => setMobileMenuOpen(false)}
          className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
        >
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
            <span>Portal de Transparencia y Servicios TUPA · UNSAAC</span>
          </div>
          <div className={styles.topbarLinks}>
            <Link href="/solicitudes" className={styles.topbarLink}>
              Mesa de Partes Virtual
            </Link>
            <Link
              href={isPersonal ? "/dashboard" : "/login?tab=personal"}
              className={styles.topbarLink}
            >
              Panel Administrativo
            </Link>
            <Link href="/ayuda#orientacion" className={styles.topbarLink}>
              Orientación al usuario
            </Link>
          </div>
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
            <Link
              href="/catalogo"
              className={styles.iconBtn}
              aria-label="Buscar en el catálogo"
              onClick={() => setMobileMenuOpen(false)}
            >
              <Search size={18} aria-hidden="true" />
            </Link>

            {isLoading ? (
              <span className={styles.sessionSkeleton} aria-hidden="true" />
            ) : isAuthenticated && user ? (
              <div className={styles.userMenuWrap} ref={userMenuRef}>
                <button
                  ref={userTriggerRef}
                  type="button"
                  className={styles.userTrigger}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setUserMenuOpen((open) => !open)}
                >
                  <span className={styles.userAvatar} aria-hidden="true">
                    {initials}
                  </span>
                  <span className={styles.userName}>{shortName}</span>
                  <ChevronDown
                    size={15}
                    aria-hidden="true"
                    className={userMenuOpen ? styles.chevronOpen : ""}
                  />
                </button>

                {userMenuOpen && (
                  <div className={styles.userDropdown} role="menu">
                    <div className={styles.userDropdownHead}>
                      <strong>{user.nombre_completo}</strong>
                      <span>{user.rol_label}</span>
                      <small>{user.email || user.numero_documento}</small>
                    </div>

                    <Link
                      href="/solicitudes"
                      role="menuitem"
                      className={styles.dropdownItem}
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <FileText size={16} aria-hidden="true" />
                      Mis Solicitudes
                    </Link>

                    {isPersonal && (
                      <Link
                        href="/dashboard"
                        role="menuitem"
                        className={styles.dropdownItem}
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <LayoutDashboard size={16} aria-hidden="true" />
                        Panel Administrativo
                      </Link>
                    )}

                    <div className={styles.dropdownDivider} />

                    <button
                      type="button"
                      role="menuitem"
                      className={`${styles.dropdownItem} ${styles.dropdownDanger}`}
                      onClick={() => void handleLogout()}
                    >
                      <LogOut size={16} aria-hidden="true" />
                      Cerrar sesión
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className={styles.loginBtn}
                onClick={() => setMobileMenuOpen(false)}
              >
                <LogIn size={16} aria-hidden="true" />
                <span>Iniciar Sesión</span>
              </Link>
            )}

            <button
              ref={mobileToggleRef}
              type="button"
              className={styles.mobileToggle}
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-controls="menu-movil"
              aria-label={mobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
            >
              {mobileMenuOpen ? (
                <X size={20} aria-hidden="true" />
              ) : (
                <Menu size={20} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <ul
          id="menu-movil"
          className={mobileMenuOpen ? styles.mobileMenuOpen : styles.mobileMenuHidden}
        >
          {links}

          <li className={styles.mobileSessionItem}>
            {isAuthenticated && user ? (
              <div className={styles.mobileUserBox}>
                <div className={styles.mobileUserHead}>
                  <span className={styles.userAvatar} aria-hidden="true">
                    {initials}
                  </span>
                  <div>
                    <strong>{user.nombre_completo}</strong>
                    <span>{user.rol_label}</span>
                  </div>
                </div>
                <div className={styles.mobileUserActions}>
                  {isPersonal && (
                    <Link
                      href="/dashboard"
                      className={styles.mobileActionLink}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <LayoutDashboard size={16} aria-hidden="true" />
                      Panel Administrativo
                    </Link>
                  )}
                  <button
                    type="button"
                    className={styles.mobileLogoutBtn}
                    onClick={() => void handleLogout()}
                  >
                    <LogOut size={16} aria-hidden="true" />
                    Cerrar sesión
                  </button>
                </div>
              </div>
            ) : (
              <Link
                href="/login"
                className={styles.mobileLoginBtn}
                onClick={() => setMobileMenuOpen(false)}
              >
                <LogIn size={16} aria-hidden="true" />
                Iniciar Sesión
              </Link>
            )}
          </li>
        </ul>
      </nav>
    </header>
  );
}
