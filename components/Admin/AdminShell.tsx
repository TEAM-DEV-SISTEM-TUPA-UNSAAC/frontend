"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FilePlus2,
  History,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  X,
} from "lucide-react";
import {
  AdminAlertasProvider,
  useAdminAlertas,
} from "@/components/Admin/AdminAlertasContext";
import AdminAlertasModal from "@/components/Admin/AdminAlertasModal";
import { useAuth } from "@/context/AuthContext";
import styles from "./AdminShell.module.css";

interface NavItem {
  label: string;
  href: string;
  icon: "dashboard" | "presencial" | "catalogo" | "actividad" | "reportes";
  match: (pathname: string) => boolean;
}

const ADMIN_NAV_ITEMS: readonly NavItem[] = [
  {
    label: "Dashboard / Expedientes",
    href: "/dashboard",
    icon: "dashboard",
    match: (path) =>
      path === "/dashboard" || path.startsWith("/dashboard/expedientes"),
  },
  {
    label: "Registro Presencial",
    href: "/dashboard/presencial",
    icon: "presencial",
    match: (path) => path.startsWith("/dashboard/presencial"),
  },
  {
    label: "Catálogo de Procedimientos",
    href: "/dashboard/catalogo",
    icon: "catalogo",
    match: (path) => path.startsWith("/dashboard/catalogo"),
  },
  {
    label: "Historial de Actividad",
    href: "/dashboard/actividad",
    icon: "actividad",
    match: (path) => path.startsWith("/dashboard/actividad"),
  },
  {
    label: "Reportes y Estadísticas",
    href: "/dashboard/reportes",
    icon: "reportes",
    match: (path) => path.startsWith("/dashboard/reportes"),
  },
];

function renderNavIcon(icon: NavItem["icon"]) {
  switch (icon) {
    case "dashboard":
      return <LayoutDashboard size={18} aria-hidden="true" />;
    case "presencial":
      return <FilePlus2 size={18} aria-hidden="true" />;
    case "catalogo":
      return <BookOpen size={18} aria-hidden="true" />;
    case "actividad":
      return <History size={18} aria-hidden="true" />;
    case "reportes":
      return <BarChart3 size={18} aria-hidden="true" />;
  }
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "AD").toUpperCase();
}

function getShortName(fullName: string, firstName?: string, lastName?: string): string {
  const first = (firstName ?? "").trim().split(/\s+/)[0] ?? "";
  const last = (lastName ?? "").trim().split(/\s+/)[0] ?? "";
  if (first && last) return `${first} ${last}`;
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]} ${parts[1]}`;
  return parts[0] || "Operador";
}

interface BreadcrumbSegment {
  label: string;
  href?: string;
}

function getBreadcrumbSegments(pathname: string): BreadcrumbSegment[] {
  if (pathname.startsWith("/dashboard/presencial")) {
    return [{ label: "Registro Presencial" }];
  }
  if (pathname.startsWith("/dashboard/catalogo")) {
    return [{ label: "Catálogo de Procedimientos" }];
  }
  if (pathname.startsWith("/dashboard/actividad")) {
    return [{ label: "Historial de Actividad" }];
  }
  if (pathname.startsWith("/dashboard/reportes")) {
    return [{ label: "Reportes y Estadísticas" }];
  }
  if (pathname.startsWith("/dashboard/expedientes/")) {
    const rawCode = pathname.replace("/dashboard/expedientes/", "").split("/")[0] || "";
    const decoded = rawCode ? decodeURIComponent(rawCode) : "Expediente";
    return [
      { label: "Expedientes", href: "/dashboard" },
      { label: decoded },
    ];
  }
  return [{ label: "Expedientes" }];
}

function AdminShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/dashboard";
  const router = useRouter();
  const { user, logout } = useAuth();
  const { alertas, openModal } = useAdminAlertas();

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileSidebarOpen(false);
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [mobileSidebarOpen]);

  useEffect(() => {
    if (!profileMenuOpen) return;
    function handleOutside(event: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileMenuOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [profileMenuOpen]);

  if (!user) return null;

  const alertCount = alertas?.count ?? 0;
  const initials = getInitials(user.nombre_completo);
  const shortName = getShortName(user.nombre_completo, user.first_name, user.last_name);
  const breadcrumbs = getBreadcrumbSegments(pathname);

  function handleQuickSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = quickQuery.trim();
    if (!cleaned) return;

    const compact = cleaned.replace(/\s+/g, "").toUpperCase();
    if (/^EXP-\d{4}-\d{4,}$/i.test(compact)) {
      router.push(`/dashboard/expedientes/${encodeURIComponent(compact)}`);
    } else {
      router.push(`/dashboard?q=${encodeURIComponent(cleaned)}`);
    }
    setQuickQuery("");
  }

  async function handleLogout() {
    setProfileMenuOpen(false);
    setMobileSidebarOpen(false);
    await logout();
    router.push("/login?tab=personal");
  }

  return (
    <div className={styles.shell}>
      {mobileSidebarOpen && (
        <div
          className={styles.mobileBackdrop}
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`${styles.sidebar} ${mobileSidebarOpen ? styles.sidebarOpen : ""}`}
        aria-label="Navegación del panel administrativo"
      >
        <div className={styles.sidebarHeader}>
          <div className={styles.brandRow}>
            <Link
              href="/dashboard"
              className={styles.brand}
              onClick={() => setMobileSidebarOpen(false)}
            >
              <span className={styles.brandBox} aria-hidden="true">
                <Landmark size={19} strokeWidth={2.2} />
              </span>
              <span className={styles.brandText}>
                <span className={styles.brandTitle}>UNSAAC</span>
                <span className={styles.brandSubtitle}>PANEL TUPA</span>
              </span>
            </Link>

            <button
              type="button"
              className={styles.mobileCloseBtn}
              onClick={() => setMobileSidebarOpen(false)}
              aria-label="Cerrar menú lateral"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <span className={styles.rolePill} title={user.rol_label}>
            <span className={styles.roleDot} aria-hidden="true" />
            <span className={styles.rolePillText}>Gestión Interna · {user.rol}</span>
          </span>
        </div>

        <nav className={styles.navScroll} aria-label="Módulos de gestión">
          <p className={styles.navSectionLabel}>Módulos de gestión</p>
          <ul className={styles.navList}>
            {ADMIN_NAV_ITEMS.map((item) => {
              const active = item.match(pathname);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
                    onClick={() => setMobileSidebarOpen(false)}
                  >
                    <span className={styles.navLinkMain}>
                      {renderNavIcon(item.icon)}
                      <span className={styles.navLinkLabel}>{item.label}</span>
                    </span>
                    {item.icon === "dashboard" && alertCount > 0 && (
                      <span
                        className={styles.navAlertCount}
                        title={`${alertCount} alertas críticas de silencio positivo`}
                      >
                        {alertCount}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={styles.sidebarFooter}>
          <Link
            href="/"
            className={styles.publicPortalLink}
            onClick={() => setMobileSidebarOpen(false)}
          >
            <ExternalLink size={15} aria-hidden="true" />
            <span>Ver Portal Ciudadano / Público</span>
          </Link>

          <div className={styles.operatorCard}>
            <span className={styles.avatar} aria-hidden="true">
              {initials}
            </span>
            <div className={styles.operatorMeta}>
              <span className={styles.operatorName} title={user.nombre_completo}>
                {user.nombre_completo}
              </span>
              <span
                className={styles.operatorUnit}
                title={user.unidad_responsable?.nombre || user.rol_label}
              >
                {user.unidad_responsable?.nombre || user.rol_label}
              </span>
            </div>
            <button
              type="button"
              className={styles.logoutIconBtn}
              onClick={() => void handleLogout()}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
            >
              <LogOut size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <div className={styles.mainColumn}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              type="button"
              className={styles.hamburgerBtn}
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Abrir menú lateral"
              aria-expanded={mobileSidebarOpen}
            >
              <Menu size={19} aria-hidden="true" />
            </button>

            <nav className={styles.breadcrumb} aria-label="Ruta actual">
              <Link href="/dashboard" className={styles.breadcrumbLink}>
                Gestión Interna
              </Link>
              {breadcrumbs.map((segment, index) => (
                <span key={`${segment.label}-${index}`} className="inline-flex items-center gap-1.5 min-w-0">
                  <ChevronRight size={14} className="shrink-0 text-slate-400" aria-hidden="true" />
                  {segment.href ? (
                    <Link href={segment.href} className={styles.breadcrumbLink}>
                      {segment.label}
                    </Link>
                  ) : (
                    <span className={styles.breadcrumbCurrent}>{segment.label}</span>
                  )}
                </span>
              ))}
            </nav>
          </div>

          <div className={styles.topbarRight}>
            <form
              className={styles.quickSearchForm}
              onSubmit={handleQuickSearch}
              role="search"
              aria-label="Búsqueda rápida de expediente"
            >
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                className={styles.quickSearchInput}
                placeholder="Ir a EXP-2026-… o buscar"
                value={quickQuery}
                onChange={(event) => setQuickQuery(event.target.value)}
                aria-label="Buscar expediente o ir por código"
              />
            </form>

            <button
              type="button"
              className={`${styles.bellBtn} ${alertCount > 0 ? styles.bellBtnAlert : ""}`}
              onClick={openModal}
              aria-label={
                alertCount > 0
                  ? `Ver ${alertCount} alertas críticas de Silencio Administrativo Positivo`
                  : "Ver estado de alertas críticas"
              }
              title={
                alertCount > 0
                  ? `${alertCount} expediente(s) en riesgo de Silencio Positivo`
                  : "Sin alertas críticas activas"
              }
            >
              <Bell size={18} aria-hidden="true" />
              {alertCount > 0 && (
                <span className={styles.bellBadge} aria-hidden="true">
                  {alertCount > 99 ? "99+" : alertCount}
                </span>
              )}
            </button>

            <div className={styles.profileWrap} ref={profileRef}>
              <button
                type="button"
                className={styles.profileTrigger}
                onClick={() => setProfileMenuOpen((open) => !open)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
              >
                <span className={styles.profileAvatar} aria-hidden="true">
                  {initials}
                </span>
                <span className={styles.profileName}>{shortName}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>

              {profileMenuOpen && (
                <div className={styles.profileMenu} role="menu">
                  <div className={styles.profileMenuHead}>
                    <strong>{user.nombre_completo}</strong>
                    <span>{user.rol_label}</span>
                    <small>{user.email || user.numero_documento}</small>
                  </div>
                  <Link
                    href="/"
                    role="menuitem"
                    className={styles.profileMenuItem}
                    onClick={() => setProfileMenuOpen(false)}
                  >
                    <ExternalLink size={15} aria-hidden="true" />
                    Ver Portal Público
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    className={`${styles.profileMenuItem} ${styles.profileMenuDanger}`}
                    onClick={() => void handleLogout()}
                  >
                    <LogOut size={15} aria-hidden="true" />
                    Cerrar sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className={styles.content}>{children}</div>
      </div>

      <AdminAlertasModal />
    </div>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  return (
    <AdminAlertasProvider>
      <AdminShellInner>{children}</AdminShellInner>
    </AdminAlertasProvider>
  );
}
