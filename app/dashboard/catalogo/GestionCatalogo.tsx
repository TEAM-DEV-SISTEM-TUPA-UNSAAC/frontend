"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  ExternalLink,
  Eye,
  FileEdit,
  FileText,
  Landmark,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Wallet,
  X,
} from "lucide-react";
import ProtectedRoute from "@/components/Auth/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { ApiError, getCatalogoFiltros } from "@/lib/api";
import { getAdminProcedimientos } from "@/lib/adminCatalogoApi";
import { formatPlazoDias, formatTasaSoles } from "@/lib/formatters";
import type {
  AdminCatalogoKPIs,
  AdminProcedimientoDetalle,
  AdminProcedimientosPaginados,
} from "@/types/adminCatalogo";
import type {
  CategoriaConConteo,
  SilencioAdministrativo,
  TipoTramite,
  UnidadResponsableResumen,
} from "@/types/catalogo";
import DrawerProcedimiento from "./DrawerProcedimiento";
import styles from "./catalogoAdmin.module.css";

const PAGE_SIZE = 12;

type DrawerState =
  | { abierto: false }
  | { abierto: true; modo: "crear" }
  | { abierto: true; modo: "editar"; codigo: string };

const SILENCIO_LABELS: Record<SilencioAdministrativo, string> = {
  POSITIVO: "Silencio positivo",
  NEGATIVO: "Silencio negativo",
  AUTOMATICA: "Aprobación automática",
  NO_APLICA: "No aplica (servicio)",
};

function getPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  if (current > 3) pages.push("ellipsis");
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (current < total - 2) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

function GestionCatalogoContenido() {
  const router = useRouter();
  const { user, logout } = useAuth();

  const esAdmin = user?.rol === "ADMIN";

  // Filtros y paginación
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [tipo, setTipo] = useState<TipoTramite | "">("");
  const [unidadId, setUnidadId] = useState<string>("");
  const [silencio, setSilencio] = useState<SilencioAdministrativo | "">("");
  const [canalFilter, setCanalFilter] = useState<"" | "virtual" | "presencial">("");
  const [estadoFilter, setEstadoFilter] = useState<"" | "activos" | "borrador">("");
  const [ordering, setOrdering] = useState<string>("codigo");
  const [page, setPage] = useState<number>(1);
  const [reloadToken, setReloadToken] = useState<number>(0);

  // Datos y catálogos auxiliares
  const [categorias, setCategorias] = useState<CategoriaConConteo[]>([]);
  const [unidades, setUnidades] = useState<UnidadResponsableResumen[]>([]);
  const [resultado, setResultado] = useState<{
    key: string;
    data: AdminProcedimientosPaginados;
  } | null>(null);
  const [errorCarga, setErrorCarga] = useState<{
    key: string;
    message: string;
  } | null>(null);

  // Drawer lateral desacoplado
  const [drawer, setDrawer] = useState<DrawerState>({ abierto: false });
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((mensaje: string) => {
    setToast(mensaje);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Debounce de búsqueda (300ms)
  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === searchQuery) return;
    const timer = setTimeout(() => {
      setSearchQuery(trimmed);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery]);

  // Cargar dependencias y categorías reales para filtros y Drawer
  useEffect(() => {
    const controller = new AbortController();
    void getCatalogoFiltros({ signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setCategorias(res.categorias);
        setUnidades(res.unidades_responsables);
      })
      .catch(() => {
        // Si falla la precarga auxiliar, los combos se completan con los datos de los ítems.
      });
    return () => controller.abort();
  }, []);

  const requestKey = `${searchQuery}|${tipo}|${unidadId}|${silencio}|${canalFilter}|${estadoFilter}|${ordering}|${page}|${reloadToken}`;
  const loading = resultado?.key !== requestKey && errorCarga?.key !== requestKey;
  const data = resultado?.key === requestKey ? resultado.data : resultado?.data ?? null;
  const activeError = errorCarga?.key === requestKey ? errorCarga.message : null;

  // Consultar listado paginado + KPIs reales
  useEffect(() => {
    const controller = new AbortController();

    const canalVirtualParam =
      canalFilter === "virtual" ? true : canalFilter === "presencial" ? false : null;
    const activoParam =
      estadoFilter === "activos" ? true : estadoFilter === "borrador" ? false : null;

    void getAdminProcedimientos(
      {
        q: searchQuery || undefined,
        tipo: tipo || undefined,
        unidad: unidadId ? Number(unidadId) : undefined,
        silencio: silencio || undefined,
        canal_virtual: canalVirtualParam,
        activo: activoParam,
        ordering,
        page,
        page_size: PAGE_SIZE,
      },
      { signal: controller.signal }
    )
      .then((resp) => {
        if (controller.signal.aborted) return;
        setResultado({ key: requestKey, data: resp });
        setErrorCarga(null);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        setErrorCarga({
          key: requestKey,
          message:
            error instanceof ApiError
              ? error.message
              : "No se pudo cargar el catálogo normativo desde el servidor.",
        });
      });

    return () => controller.abort();
  }, [
    searchQuery,
    tipo,
    unidadId,
    silencio,
    canalFilter,
    estadoFilter,
    ordering,
    page,
    requestKey,
  ]);

  const hayFiltrosActivos = Boolean(
    searchInput.trim() || tipo || unidadId || silencio || canalFilter || estadoFilter
  );

  function limpiarFiltros() {
    setSearchInput("");
    setSearchQuery("");
    setTipo("");
    setUnidadId("");
    setSilencio("");
    setCanalFilter("");
    setEstadoFilter("");
    setPage(1);
  }

  const kpis: AdminCatalogoKPIs | null = data?.kpis ?? null;
  const pctVirtual =
    kpis && kpis.total > 0 ? ((kpis.canal_virtual / kpis.total) * 100).toFixed(1) : "0.0";

  const totalCount = data?.count ?? 0;
  const currentPage = data?.page ?? page;
  const totalPages = data?.total_pages ?? 1;
  const items = data?.results ?? [];
  const startIdx = totalCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const endIdx = totalCount === 0 ? 0 : Math.min(totalCount, startIdx + items.length - 1);

  const pageNumbers = useMemo(
    () => getPageNumbers(currentPage, totalPages),
    [currentPage, totalPages]
  );

  const handleSaved = useCallback(
    (_procedimiento: AdminProcedimientoDetalle, mensaje: string) => {
      setReloadToken((n) => n + 1);
      showToast(mensaje);
    },
    [showToast]
  );

  const handleRequisitosChanged = useCallback(() => {
    setReloadToken((n) => n + 1);
  }, []);

  async function handleLogout() {
    await logout();
    router.push("/login?tab=personal");
  }

  if (!user) return null;

  return (
    <div className={styles.wrapper}>
      {/* Topbar del Panel Administrativo */}
      <header className={styles.topbar}>
        <div className={styles.topbarInner}>
          <Link href="/dashboard" className={styles.brand}>
            <span className={styles.brandBox} aria-hidden="true">
              <Landmark size={19} strokeWidth={2.2} />
            </span>
            <div>
              <strong>UNSAAC · PANEL TUPA</strong>
              <span>Gestión Administrativa Interna</span>
            </div>
          </Link>

          <nav className={styles.topNav} aria-label="Navegación administrativa">
            <Link href="/dashboard" className={styles.topLink}>
              Dashboard
            </Link>
            <Link
              href="/dashboard/catalogo"
              aria-current="page"
              className={`${styles.topLink} ${styles.topLinkActive}`}
            >
              Catálogo TUPA
            </Link>
            <Link href="/catalogo" className={styles.topLink}>
              Ver Portal Público
            </Link>
            <button
              type="button"
              className={styles.btnSalir}
              onClick={() => void handleLogout()}
            >
              <LogOut size={15} aria-hidden="true" /> Cerrar sesión
            </button>
          </nav>
        </div>
      </header>

      <div className={styles.main}>
        {/* Breadcrumb */}
        <nav className={styles.breadcrumbs} aria-label="Ruta de navegación">
          <Link href="/dashboard">Dashboard</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">Gestión y Mantenimiento del Catálogo TUPA</span>
        </nav>

        {/* Encabezado */}
        <header className={styles.pageHeader}>
          <div>
            <div className={styles.titleRow}>
              <h1>Gestión y Mantenimiento del Catálogo TUPA</h1>
              <span className={styles.badgeTupa}>
                <ShieldCheck size={13} aria-hidden="true" /> TUPA 2024
              </span>
            </div>
            <p className={styles.pageDesc}>
              Administración de procedimientos administrativos (PA), servicios prestados en
              exclusividad (PE), actualización de requisitos, tasas arancelarias, canal virtual
              y base legal institucional.
            </p>
          </div>

          <div className={styles.headerActions}>
            {esAdmin ? (
              <button
                type="button"
                className={styles.btnPrimario}
                onClick={() => setDrawer({ abierto: true, modo: "crear" })}
              >
                <Plus size={16} aria-hidden="true" />
                <span>Nuevo Procedimiento</span>
              </button>
            ) : (
              <span className={styles.readOnlyPill} role="status">
                <Lock size={14} aria-hidden="true" />
                <span>Solo lectura ({user.rol_label})</span>
              </span>
            )}
          </div>
        </header>

        {/* Barra horizontal compacta de métricas reales (sincronizada con la BD) */}
        <section className={styles.kpiStrip} aria-label="Métricas normativas del catálogo">
          <article className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>Total Procedimientos</span>
              <span className={styles.kpiIcon} aria-hidden="true">
                <BookOpen size={15} />
              </span>
            </div>
            <div className={styles.kpiValueRow}>
              <strong className={styles.kpiValue}>{kpis ? kpis.total : "—"}</strong>
            </div>
            <span className={styles.kpiSub}>
              {kpis ? `${kpis.activos} publicados y activos` : "Sincronizando con BD…"}
            </span>
          </article>

          <article className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>Canal Virtual</span>
              <span className={styles.kpiIcon} aria-hidden="true">
                <Cloud size={15} />
              </span>
            </div>
            <div className={styles.kpiValueRow}>
              <strong className={styles.kpiValue}>
                {kpis ? kpis.canal_virtual : "—"}
              </strong>
              {kpis && <span className={styles.kpiBadgePct}>{pctVirtual}%</span>}
            </div>
            <span className={styles.kpiSub}>Trámite digital habilitado</span>
          </article>

          <article className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>Presenciales</span>
              <span className={`${styles.kpiIcon} ${styles.kpiIconSlate}`} aria-hidden="true">
                <Building2 size={15} />
              </span>
            </div>
            <div className={styles.kpiValueRow}>
              <strong className={styles.kpiValue}>
                {kpis ? kpis.presenciales : "—"}
              </strong>
            </div>
            <span className={styles.kpiSub}>Atención en Mesa de Partes</span>
          </article>

          <article className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>Gratuitos</span>
              <span className={`${styles.kpiIcon} ${styles.kpiIconGreen}`} aria-hidden="true">
                <Wallet size={15} />
              </span>
            </div>
            <div className={styles.kpiValueRow}>
              <strong className={styles.kpiValue}>{kpis ? kpis.gratuitos : "—"}</strong>
            </div>
            <span className={styles.kpiSub}>Derecho de tramitación S/ 0.00</span>
          </article>

          <article className={styles.kpiCard}>
            <div className={styles.kpiHead}>
              <span className={styles.kpiLabel}>En Borrador</span>
              <span className={`${styles.kpiIcon} ${styles.kpiIconAmber}`} aria-hidden="true">
                <FileEdit size={15} />
              </span>
            </div>
            <div className={styles.kpiValueRow}>
              <strong
                className={`${styles.kpiValue} ${
                  kpis && kpis.en_borrador > 0 ? styles.kpiValueAlert : ""
                }`}
              >
                {kpis ? kpis.en_borrador : "—"}
              </strong>
            </div>
            <span className={styles.kpiSub}>Inactivos / en revisión normativa</span>
          </article>
        </section>

        {/* Buscador y Filtros */}
        <section className={styles.filtersCard} aria-label="Búsqueda y filtros del catálogo">
          <div className={styles.searchRow}>
            <div className={styles.searchBox}>
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                aria-label="Buscar procedimiento por código oficial o denominación"
                placeholder="Buscar por código oficial (ej. PA51004007), denominación o unidad responsable…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              {searchInput && (
                <button
                  type="button"
                  className={styles.clearInputBtn}
                  onClick={() => {
                    setSearchInput("");
                    setSearchQuery("");
                    setPage(1);
                  }}
                  aria-label="Limpiar búsqueda"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div className={styles.filtersGrid}>
            <div className={styles.filterField}>
              <label htmlFor="filtro-tipo">Tipo Trámite</label>
              <select
                id="filtro-tipo"
                value={tipo}
                onChange={(event) => {
                  setTipo(event.target.value as TipoTramite | "");
                  setPage(1);
                }}
              >
                <option value="">Todos los tipos</option>
                <option value="PA">Procedimiento (PA)</option>
                <option value="PE">Servicio Exclusivo (PE)</option>
              </select>
            </div>

            <div className={styles.filterField}>
              <label htmlFor="filtro-dependencia">Dependencia UNSAAC</label>
              <select
                id="filtro-dependencia"
                value={unidadId}
                onChange={(event) => {
                  setUnidadId(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Todas las dependencias</option>
                {unidades.map((u) => (
                  <option key={u.id} value={String(u.id)}>
                    {u.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.filterField}>
              <label htmlFor="filtro-silencio">Silencio / Calificación</label>
              <select
                id="filtro-silencio"
                value={silencio}
                onChange={(event) => {
                  setSilencio(event.target.value as SilencioAdministrativo | "");
                  setPage(1);
                }}
              >
                <option value="">Todas las calificaciones</option>
                <option value="POSITIVO">Silencio Positivo</option>
                <option value="NEGATIVO">Silencio Negativo</option>
                <option value="AUTOMATICA">Aprobación Automática</option>
                <option value="NO_APLICA">No aplica (servicio)</option>
              </select>
            </div>

            <div className={styles.filterField}>
              <label htmlFor="filtro-canal">Modalidad / Canal</label>
              <select
                id="filtro-canal"
                value={canalFilter}
                onChange={(event) => {
                  setCanalFilter(event.target.value as "" | "virtual" | "presencial");
                  setPage(1);
                }}
              >
                <option value="">Todos los canales</option>
                <option value="virtual">Canal Virtual Activo</option>
                <option value="presencial">Presencial</option>
              </select>
            </div>

            <div className={styles.filterField}>
              <label htmlFor="filtro-estado">Estado Normativo</label>
              <select
                id="filtro-estado"
                value={estadoFilter}
                onChange={(event) => {
                  setEstadoFilter(event.target.value as "" | "activos" | "borrador");
                  setPage(1);
                }}
              >
                <option value="">Todos los estados</option>
                <option value="activos">Activo y Vigente</option>
                <option value="borrador">En Borrador (Inactivo)</option>
              </select>
            </div>
          </div>

          {hayFiltrosActivos && (
            <div className={styles.filtersFoot}>
              <span className={styles.kpiSub} role="status" aria-live="polite">
                {loading
                  ? "Filtrando procedimientos…"
                  : `${totalCount} ${
                      totalCount === 1 ? "procedimiento coincide" : "procedimientos coinciden"
                    } con los filtros activos`}
              </span>
              <button
                type="button"
                className={styles.clearFiltersBtn}
                onClick={limpiarFiltros}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>Limpiar filtros</span>
              </button>
            </div>
          )}
        </section>

        {/* Tabla Paginada Limpia (sin formulario incrustado debajo — T1.4) */}
        <section className={styles.tableCard} aria-label="Tabla normativa de procedimientos">
          <div className={styles.tableHeaderBar}>
            <div className={styles.tableTitleGroup}>
              <h2>Catálogo Oficial de Procedimientos UNSAAC</h2>
              <span className={styles.countPill} role="status" aria-live="polite">
                {loading && !data
                  ? "Cargando…"
                  : `${startIdx}–${endIdx} de ${totalCount} registros`}
              </span>
            </div>

            <label className={styles.orderControl}>
              <span>Ordenar por:</span>
              <select
                value={ordering}
                onChange={(event) => {
                  setOrdering(event.target.value);
                  setPage(1);
                }}
              >
                <option value="codigo">Código TUPA (A–Z)</option>
                <option value="denominacion">Denominación (A–Z)</option>
                <option value="-monto_principal">Mayor tasa</option>
                <option value="monto_principal">Menor tasa</option>
                <option value="plazo_dias_habiles">Menor plazo</option>
                <option value="-actualizado_en">Última actualización</option>
              </select>
            </label>
          </div>

          {activeError ? (
            <div className={styles.stateBox} role="alert">
              <span className={`${styles.stateIcon} ${styles.stateIconError}`}>
                <AlertCircle size={26} aria-hidden="true" />
              </span>
              <h3>No pudimos cargar el catálogo administrativo</h3>
              <p>{activeError}</p>
              <button
                type="button"
                className={styles.btnPrimario}
                onClick={() => setReloadToken((n) => n + 1)}
              >
                <RefreshCw size={15} aria-hidden="true" />
                <span>Reintentar</span>
              </button>
            </div>
          ) : loading && !data ? (
            <div
              className={styles.skeletonRows}
              role="status"
              aria-label="Cargando tabla del catálogo"
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className={styles.skeletonRow} aria-hidden="true" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className={styles.stateBox}>
              <span className={styles.stateIcon}>
                <FileText size={26} aria-hidden="true" />
              </span>
              <h3>No se encontraron procedimientos</h3>
              <p>
                Ningún trámite coincide con la búsqueda o los filtros aplicados en el catálogo
                normativo.
              </p>
              {hayFiltrosActivos && (
                <button
                  type="button"
                  className={styles.btnSecundario}
                  onClick={limpiarFiltros}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>Limpiar filtros</span>
                </button>
              )}
            </div>
          ) : (
            <>
              <div className={styles.tableScroll}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">Código Oficial</th>
                      <th scope="col">Denominación y Requisitos</th>
                      <th scope="col">Unidad Responsable</th>
                      <th scope="col">Tasa</th>
                      <th scope="col">Plazo Legal</th>
                      <th scope="col">Modalidad</th>
                      <th scope="col">Estado</th>
                      <th scope="col">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((proc) => (
                      <tr
                        key={proc.codigo}
                        className={!proc.activo ? styles.rowDraft : undefined}
                      >
                        <td className={styles.codeCell}>{proc.codigo}</td>
                        <td className={styles.denomCell}>
                          <div className={styles.denomTop}>
                            <span className={styles.denomText}>{proc.denominacion}</span>
                            <span
                              className={`${styles.tipoTag} ${
                                proc.tipo === "PE" ? styles.tipoTagPE : ""
                              }`}
                            >
                              {proc.tipo}
                            </span>
                          </div>
                          <p className={styles.reqSub}>
                            {proc.n_requisitos}{" "}
                            {proc.n_requisitos === 1 ? "requisito" : "requisitos"} ·{" "}
                            {proc.categoria.nombre}
                          </p>
                        </td>
                        <td className={styles.unidadCell}>
                          {proc.unidad_responsable.nombre}
                        </td>
                        <td
                          className={`${styles.tasaCell} ${
                            proc.es_gratuito ? styles.tasaFree : ""
                          }`}
                        >
                          {formatTasaSoles(proc.monto_principal, proc.es_gratuito)}
                        </td>
                        <td className={styles.plazoCell}>
                          <div className={styles.plazoMain}>
                            {formatPlazoDias(proc.plazo_dias_habiles)}
                          </div>
                          <div className={styles.plazoSub}>
                            {SILENCIO_LABELS[proc.silencio_administrativo]}
                          </div>
                        </td>
                        <td>
                          {proc.canal_virtual ? (
                            <span
                              className={
                                proc.modalidad === "MIXTO"
                                  ? styles.badgeMixto
                                  : styles.badgeVirtual
                              }
                            >
                              <span className={styles.dotSmall} aria-hidden="true" />
                              {proc.modalidad === "MIXTO"
                                ? "Mixto · Virtual"
                                : "Canal Virtual"}
                            </span>
                          ) : (
                            <span className={styles.badgePresencial}>
                              <span className={styles.dotSmall} aria-hidden="true" />
                              Presencial
                            </span>
                          )}
                        </td>
                        <td>
                          {proc.activo ? (
                            <span className={styles.badgeActivo}>
                              <span className={styles.dotSmall} aria-hidden="true" />
                              Activo
                            </span>
                          ) : (
                            <span className={styles.badgeBorrador}>
                              <span className={styles.dotSmall} aria-hidden="true" />
                              Borrador
                            </span>
                          )}
                        </td>
                        <td className={styles.actionsCell}>
                          <div className={styles.rowActions}>
                            <button
                              type="button"
                              className={styles.btnEditRow}
                              onClick={() =>
                                setDrawer({
                                  abierto: true,
                                  modo: "editar",
                                  codigo: proc.codigo,
                                })
                              }
                            >
                              {esAdmin ? (
                                <>
                                  <Pencil size={13} aria-hidden="true" />
                                  <span>Editar</span>
                                </>
                              ) : (
                                <>
                                  <Eye size={13} aria-hidden="true" />
                                  <span>Ver ficha</span>
                                </>
                              )}
                            </button>

                            {proc.activo ? (
                              <Link
                                href={`/catalogo/${encodeURIComponent(proc.codigo)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.btnPublicLink}
                                aria-label={`Ver ${proc.codigo} en catálogo público`}
                                title="Ver en catálogo público"
                              >
                                <ExternalLink size={14} aria-hidden="true" />
                              </Link>
                            ) : (
                              <span
                                className={`${styles.btnPublicLink} ${styles.btnPublicDisabled}`}
                                title="En borrador (no publicado en catálogo público)"
                                aria-label="Procedimiento en borrador, no visible en catálogo público"
                              >
                                <ExternalLink size={14} aria-hidden="true" />
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Paginación */}
              <nav
                className={styles.paginationBar}
                aria-label="Paginación del catálogo administrativo"
              >
                <span>
                  Mostrando{" "}
                  <strong>
                    {startIdx}–{endIdx}
                  </strong>{" "}
                  de <strong>{totalCount}</strong> procedimientos · Página{" "}
                  <strong>{currentPage}</strong> de <strong>{totalPages}</strong>
                </span>

                <div className={styles.paginationBtns}>
                  <button
                    type="button"
                    className={styles.pageBtn}
                    disabled={currentPage <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    aria-label="Página anterior"
                  >
                    <ChevronLeft size={15} aria-hidden="true" />
                    <span>Anterior</span>
                  </button>

                  {pageNumbers.map((num, idx) =>
                    num === "ellipsis" ? (
                      <span key={`e-${idx}`} className={styles.pageEllipsis}>
                        …
                      </span>
                    ) : (
                      <button
                        key={num}
                        type="button"
                        className={`${styles.pageBtn} ${
                          num === currentPage ? styles.pageBtnActive : ""
                        }`}
                        disabled={loading}
                        aria-current={num === currentPage ? "page" : undefined}
                        onClick={() => setPage(num)}
                      >
                        {num}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    className={styles.pageBtn}
                    disabled={currentPage >= totalPages || loading}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    aria-label="Página siguiente"
                  >
                    <span>Siguiente</span>
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </nav>
            </>
          )}
        </section>

        {/* Aviso institucional al pie */}
        <aside className={styles.normativeNotice} aria-label="Aviso de integridad normativa">
          <ShieldCheck size={19} aria-hidden="true" />
          <div>
            <strong>Aviso de Integridad Normativa Institucional — UNSAAC</strong>
            Los cambios guardados desde este módulo actualizan en tiempo real el Compendio TUPA
            vigente publicado en el portal ciudadano (tasa, plazo, requisitos, canal virtual y
            vigencia). Solo los usuarios con rol Administrador (ADMIN) pueden efectuar
            modificaciones normativas.
          </div>
        </aside>
      </div>

      {/* Drawer Lateral de Edición (Slide-over 720px) — desacoplado de la tabla */}
      {drawer.abierto && (
        <DrawerProcedimiento
          modo={drawer.modo}
          codigo={drawer.modo === "editar" ? drawer.codigo : null}
          esAdmin={esAdmin}
          categorias={categorias}
          unidades={unidades}
          onClose={() => setDrawer({ abierto: false })}
          onSaved={handleSaved}
          onRequisitosChanged={handleRequisitosChanged}
        />
      )}

      {/* Toast de confirmación */}
      {toast && (
        <div className={styles.toast} role="status" aria-live="polite">
          <CheckCircle2 size={16} aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function GestionCatalogo() {
  return (
    <ProtectedRoute
      requirePersonal
      loadingLabel="Verificando acceso al catálogo administrativo…"
    >
      <GestionCatalogoContenido />
    </ProtectedRoute>
  );
}
