"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Building2,
  FileText,
  Landmark,
  LayoutDashboard,
  LogOut,
  Search,
  ShieldCheck,
} from "lucide-react";
import ProtectedRoute from "@/components/Auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import styles from "./dashboard.module.css";

function DashboardContenido() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [codigoBusqueda, setCodigoBusqueda] = useState("");

  if (!user) return null;

  function handleBuscarExpediente(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const limpio = codigoBusqueda.replace(/\s+/g, "").toUpperCase();
    if (!limpio) return;
    router.push(`/solicitudes/${encodeURIComponent(limpio)}`);
  }

  async function handleLogout() {
    await logout();
    router.push("/login?tab=personal");
  }

  return (
    <div className={styles.wrapper}>
      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <div className={styles.brand}>
            <span className={styles.brandBox} aria-hidden="true">
              <Landmark size={19} strokeWidth={2.2} />
            </span>
            <div>
              <strong>UNSAAC · PANEL TUPA</strong>
              <span>Gestión Administrativa Interna</span>
            </div>
          </div>

          <div className={styles.topActions}>
            <Link href="/" className={styles.linkTop}>
              Ver Portal Público
            </Link>
            <button
              type="button"
              className={styles.btnSalir}
              onClick={() => void handleLogout()}
            >
              <LogOut size={15} aria-hidden="true" /> Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <div className={styles.main}>
        <section className={styles.welcomeCard}>
          <div className={styles.welcomeLeft}>
            <span className={styles.roleBadge}>
              <ShieldCheck size={14} aria-hidden="true" /> {user.rol_label}
            </span>
            <h1>Bienvenido, {user.nombre_completo}</h1>
            <p>
              Sesión institucional autenticada ({user.email})
              {user.unidad_responsable
                ? ` · ${user.unidad_responsable.nombre}${
                    user.unidad_responsable.sigla ? ` (${user.unidad_responsable.sigla})` : ""
                  }`
                : ""}
              .
            </p>
          </div>

          <div className={styles.welcomeMeta}>
            <LayoutDashboard size={32} aria-hidden="true" />
          </div>
        </section>

        <div className={styles.grid}>
          <section className={styles.card} aria-labelledby="titulo-consulta-admin">
            <h2 id="titulo-consulta-admin">Consulta directa de expediente</h2>
            <p>
              Con tu rol administrativo puedes inspeccionar el detalle, documentos foliados y
              trazabilidad de cualquier expediente ingresando su código oficial.
            </p>
            <form className={styles.searchForm} onSubmit={handleBuscarExpediente}>
              <div className={styles.searchInput}>
                <Search size={16} aria-hidden="true" />
                <input
                  type="text"
                  aria-label="Código de expediente"
                  placeholder="Ej. EXP-2026-000001"
                  value={codigoBusqueda}
                  onChange={(event) => setCodigoBusqueda(event.target.value.toUpperCase())}
                  required
                />
              </div>
              <button type="submit" className={styles.btnPrimario}>
                Abrir expediente <ArrowRight size={16} aria-hidden="true" />
              </button>
            </form>
          </section>

          <section className={styles.card}>
            <h2>Accesos del sistema</h2>
            <p>
              La bandeja operativa completa de Mesa de Partes, calificación documental y reportes
              estadísticos se habilitarán en el siguiente sprint.
            </p>
            <div className={styles.quickLinks}>
              <Link href="/dashboard/presencial" className={styles.quickLink}>
                <FileText size={16} aria-hidden="true" />
                <span>Registro Manual / Presencial (Ventanilla y Ticket 80 mm)</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/dashboard/catalogo" className={styles.quickLink}>
                <LayoutDashboard size={16} aria-hidden="true" />
                <span>Gestión del Catálogo TUPA (Editor normativo)</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/catalogo" className={styles.quickLink}>
                <FileText size={16} aria-hidden="true" />
                <span>Explorar Catálogo Público TUPA (115 trámites)</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/solicitudes" className={styles.quickLink}>
                <Building2 size={16} aria-hidden="true" />
                <span>Vista ciudadana Mis Solicitudes</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function DashboardProtegido() {
  return (
    <ProtectedRoute requirePersonal loadingLabel="Verificando acceso administrativo…">
      <DashboardContenido />
    </ProtectedRoute>
  );
}
