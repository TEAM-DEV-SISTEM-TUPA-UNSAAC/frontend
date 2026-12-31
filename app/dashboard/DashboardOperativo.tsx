"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FileSearch,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useAdminAlertas } from "@/components/Admin/AdminAlertasContext";
import { getAdminExpedientes } from "@/lib/adminApi";
import {
  ApiError,
  getCatalogoFiltros,
  getProcedimientos,
} from "@/lib/api";
import type {
  AdminExpedientesQueryParams,
  ExpedienteAdminListItem,
} from "@/types/admin";
import type {
  PaginatedResponse,
  ProcedimientoResumen,
  UnidadResponsableResumen,
} from "@/types/catalogo";
import type { CanalIngreso, EstadoExpediente } from "@/types/solicitudes";
import styles from "./dashboard.module.css";

const ESTADOS_OPCIONES: ReadonlyArray<{ value: EstadoExpediente | ""; label: string }> = [
  { value: "", label: "Todos" },
  { value: "REGISTRADO", label: "Registrado" },
  { value: "EN_CALIFICACION", label: "En Calificación" },
  { value: "OBSERVADO", label: "Observado" },
  { value: "SUBSANADO", label: "Subsanado" },
  { value: "APROBADO", label: "Aprobado" },
  { value: "RECHAZADO", label: "Rechazado" },
];

const ESTADOS_VALIDOS = new Set<string>([
  "REGISTRADO",
  "EN_CALIFICACION",
  "OBSERVADO",
  "SUBSANADO",
  "APROBADO",
  "RECHAZADO",
]);

const CANALES_VALIDOS = new Set<string>(["VIRTUAL", "PRESENCIAL"]);

interface DraftFilters {
  unidad: string;
  procedimiento: string;
  canal: CanalIngreso | "";
  fechaDesde: string;
  fechaHasta: string;
  soloCriticos: boolean;
}

const MESES_CORTOS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

function formatDateShort(iso: string | null): string {
  if (!iso) return "—";
  const datePart = iso.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length !== 3) return iso;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(monthIdx) || Number.isNaN(day) || monthIdx < 0 || monthIdx > 11) {
    return datePart;
  }
  return `${day} ${MESES_CORTOS[monthIdx]} ${year}`;
}

function formatDayMonth(iso: string | null): string {
  if (!iso) return "—";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(monthIdx) || Number.isNaN(day) || monthIdx < 0 || monthIdx > 11) {
    return iso.slice(0, 10);
  }
  return `${day} ${MESES_CORTOS[monthIdx]}`;
}

function getEstadoBadgeClass(estado: EstadoExpediente): string {
  switch (estado) {
    case "REGISTRADO":
      return styles.badgeRegistrado;
    case "EN_CALIFICACION":
      return styles.badgeCalificacion;
    case "OBSERVADO":
      return styles.badgeObservado;
    case "SUBSANADO":
      return styles.badgeSubsanado;
    case "APROBADO":
      return styles.badgeAprobado;
    case "RECHAZADO":
      return styles.badgeRechazado;
  }
}

function getPlazoPresentation(item: ExpedienteAdminListItem): {
  primary: string;
  secondary: string;
  tone: "critico" | "warn" | "muted" | "normal";
} {
  const resuelto = item.estado === "APROBADO" || item.estado === "RECHAZADO";
  if (resuelto) {
    const dias = item.dias_transcurridos;
    return {
      primary: `Resuelto en ${dias} ${dias === 1 ? "día" : "días"}`,
      secondary: `Plazo TUPA: ${item.plazo_dias_habiles} d`,
      tone: "muted",
    };
  }

  if (item.es_alerta_critica) {
    if (item.nivel_urgencia === "VENCIDO") {
      const atraso = item.dias_restantes !== null ? Math.abs(item.dias_restantes) : 0;
      return {
        primary: atraso > 0 ? `Vencido hace ${atraso} d` : "Plazo vencido",
        secondary: `Límite: ${formatDayMonth(item.fecha_limite_legal)} · ${item.porcentaje_plazo}%`,
        tone: "critico",
      };
    }
    if (item.nivel_urgencia === "HOY") {
      return {
        primary: "Vence hoy",
        secondary: `${item.dias_transcurridos}/${item.plazo_dias_habiles} días hábiles (${item.porcentaje_plazo}%)`,
        tone: "critico",
      };
    }
    return {
      primary:
        item.dias_restantes === 1
          ? "Vence en < 24 h"
          : `Riesgo · ${item.porcentaje_plazo}%`,
      secondary: `Límite: ${formatDayMonth(item.fecha_limite_legal)} (${item.dias_transcurridos}/${item.plazo_dias_habiles} d)`,
      tone: "critico",
    };
  }

  if (item.estado === "OBSERVADO") {
    return {
      primary: "Subsanación 48 h",
      secondary: item.fecha_limite_subsanacion
        ? `Hasta ${formatDayMonth(item.fecha_limite_subsanacion)}`
        : `Límite legal: ${formatDayMonth(item.fecha_limite_legal)}`,
      tone: "warn",
    };
  }

  if (item.dias_restantes !== null && item.dias_restantes < 0) {
    return {
      primary: `Vencido (${Math.abs(item.dias_restantes)} d)`,
      secondary: `Límite: ${formatDayMonth(item.fecha_limite_legal)}`,
      tone: "warn",
    };
  }

  return {
    primary: `Límite: ${formatDayMonth(item.fecha_limite_legal)}`,
    secondary: `${item.dias_transcurridos} / ${item.plazo_dias_habiles} días hábiles`,
    tone: "normal",
  };
}

function getPageNumbers(current: number, total: number): Array<number | "..."> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages: Array<number | "..."> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push("...");
  for (let i = start; i <= end; i += 1) {
    pages.push(i);
  }
  if (end < total - 1) pages.push("...");
  pages.push(total);
  return pages;
}

export default function DashboardOperativo() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { alertas, isLoading: alertasLoading, openModal, refreshAlertas } =
    useAdminAlertas();

  // Estado fuente desde URL para sincronizar búsqueda global, modal de alertas y navegación
  const urlQ = searchParams.get("q") ?? "";
  const rawEstado = (searchParams.get("estado") ?? "").toUpperCase();
  const estado: EstadoExpediente | "" = ESTADOS_VALIDOS.has(rawEstado)
    ? (rawEstado as EstadoExpediente)
    : "";
  const rawUnidad = searchParams.get("unidad") ?? "";
  const unidadNum = /^\d+$/.test(rawUnidad) ? Number(rawUnidad) : null;
  const procedimiento = (searchParams.get("procedimiento") ?? "").trim().toUpperCase();
  const rawCanal = (searchParams.get("canal") ?? "").toUpperCase();
  const canal: CanalIngreso | "" = CANALES_VALIDOS.has(rawCanal)
    ? (rawCanal as CanalIngreso)
    : "";
  const fechaDesde = searchParams.get("fecha_desde") ?? "";
  const fechaHasta = searchParams.get("fecha_hasta") ?? "";
  const soloCriticos = searchParams.get("solo_criticos") === "true";
  const rawPage = Number(searchParams.get("page") ?? "1");
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  // Input controlado con sincronización externa sin setState dentro de useEffect
  const [searchDraft, setSearchDraft] = useState<{ base: string; value: string }>({
    base: urlQ,
    value: urlQ,
  });
  const searchInput = searchDraft.base === urlQ ? searchDraft.value : urlQ;

  // Popover de filtros avanzados
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState<DraftFilters>({
    unidad: rawUnidad,
    procedimiento,
    canal,
    fechaDesde,
    fechaHasta,
    soloCriticos,
  });
  const [draftError, setDraftError] = useState<string | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Catálogos auxiliares para filtros (dependencias y procedimientos)
  const [unidades, setUnidades] = useState<UnidadResponsableResumen[]>([]);
  const [procedimientos, setProcedimientos] = useState<ProcedimientoResumen[]>([]);

  // Datos paginados de la bandeja
  const [data, setData] = useState<PaginatedResponse<ExpedienteAdminListItem> | null>(
    null
  );
  const [fetchState, setFetchState] = useState<{
    key: string;
    loading: boolean;
    error: string | null;
  }>({ key: "", loading: true, error: null });
  const [refreshToken, setRefreshToken] = useState(0);

  const updateUrlParams = useCallback(
    (
      updates: Record<string, string | null>,
      options: { resetPage?: boolean } = {}
    ) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (!value) {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      if (options.resetPage) {
        next.delete("page");
      }
      const qs = next.toString();
      router.replace(qs ? `/dashboard?${qs}` : "/dashboard", { scroll: false });
    },
    [router, searchParams]
  );

  // Debounce de búsqueda hacia URL
  useEffect(() => {
    const trimmedInput = searchInput.trim();
    const trimmedUrl = urlQ.trim();
    if (trimmedInput === trimmedUrl) return;

    const timer = setTimeout(() => {
      updateUrlParams({ q: trimmedInput || null }, { resetPage: true });
    }, 320);

    return () => clearTimeout(timer);
  }, [searchInput, urlQ, updateUrlParams]);

  // Cierre del popover de filtros con Escape / clic externo
  useEffect(() => {
    if (!filterOpen) return;
    function handleOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setFilterOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setFilterOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [filterOpen]);

  // Carga única de opciones para filtros avanzados (dependencias y procedimientos)
  useEffect(() => {
    const controller = new AbortController();
    async function loadOptions() {
      try {
        const [filtrosRes, firstProcPage] = await Promise.all([
          getCatalogoFiltros({ signal: controller.signal }),
          getProcedimientos(
            { page: 1, page_size: 50, ordering: "codigo" },
            { signal: controller.signal }
          ),
        ]);

        if (controller.signal.aborted) return;
        setUnidades(filtrosRes.unidades_responsables);

        let allProcs = [...firstProcPage.results];
        if (firstProcPage.total_pages > 1) {
          const remainingPages = Array.from(
            { length: firstProcPage.total_pages - 1 },
            (_, idx) => idx + 2
          );
          const extra = await Promise.all(
            remainingPages.map((pageNum) =>
              getProcedimientos(
                { page: pageNum, page_size: 50, ordering: "codigo" },
                { signal: controller.signal }
              )
            )
          );
          for (const pageRes of extra) {
            allProcs = allProcs.concat(pageRes.results);
          }
        }
        if (!controller.signal.aborted) {
          setProcedimientos(allProcs);
        }
      } catch {
        // Las opciones auxiliares degradan de forma silenciosa
      }
    }

    void loadOptions();
    return () => controller.abort();
  }, []);

  const queryParams = useMemo<AdminExpedientesQueryParams>(
    () => ({
      q: urlQ.trim() || undefined,
      estado: estado || undefined,
      unidad: unidadNum,
      procedimiento: procedimiento || undefined,
      canal: canal || undefined,
      fecha_desde: fechaDesde || undefined,
      fecha_hasta: fechaHasta || undefined,
      solo_criticos: soloCriticos || undefined,
      page,
      page_size: 12,
    }),
    [urlQ, estado, unidadNum, procedimiento, canal, fechaDesde, fechaHasta, soloCriticos, page]
  );

  const requestKey = useMemo(
    () => `${JSON.stringify(queryParams)}#${refreshToken}`,
    [queryParams, refreshToken]
  );

  // Carga de expedientes paginados reales desde Django
  useEffect(() => {
    const controller = new AbortController();
    async function loadExpedientes() {
      try {
        const res = await getAdminExpedientes(queryParams, {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setData(res);
          setFetchState({ key: requestKey, loading: false, error: null });
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setFetchState({
            key: requestKey,
            loading: false,
            error:
              err instanceof ApiError
                ? err.detail
                : "No se pudo cargar la bandeja operativa de expedientes.",
          });
        }
      }
    }

    void loadExpedientes();
    return () => controller.abort();
  }, [queryParams, requestKey]);

  const isLoading = fetchState.key !== requestKey || fetchState.loading;
  const error = fetchState.key === requestKey ? fetchState.error : null;

  const advancedFilterCount =
    (unidadNum ? 1 : 0) +
    (procedimiento ? 1 : 0) +
    (canal ? 1 : 0) +
    (fechaDesde ? 1 : 0) +
    (fechaHasta ? 1 : 0) +
    (soloCriticos ? 1 : 0);

  const hasAnyFilter = Boolean(urlQ.trim() || estado || advancedFilterCount > 0);

  function handleOpenFilterPopover() {
    if (!filterOpen) {
      setDraftFilters({
        unidad: unidadNum ? String(unidadNum) : "",
        procedimiento,
        canal,
        fechaDesde,
        fechaHasta,
        soloCriticos,
      });
      setDraftError(null);
    }
    setFilterOpen((open) => !open);
  }

  function handleApplyAdvancedFilters() {
    if (
      draftFilters.fechaDesde &&
      draftFilters.fechaHasta &&
      draftFilters.fechaDesde > draftFilters.fechaHasta
    ) {
      setDraftError("La fecha final no puede ser anterior a la fecha inicial.");
      return;
    }
    setDraftError(null);
    setFilterOpen(false);
    updateUrlParams(
      {
        unidad: draftFilters.unidad || null,
        procedimiento: draftFilters.procedimiento || null,
        canal: draftFilters.canal || null,
        fecha_desde: draftFilters.fechaDesde || null,
        fecha_hasta: draftFilters.fechaHasta || null,
        solo_criticos: draftFilters.soloCriticos ? "true" : null,
      },
      { resetPage: true }
    );
  }

  function handleClearAllFilters() {
    setSearchDraft({ base: "", value: "" });
    setFilterOpen(false);
    router.replace("/dashboard", { scroll: false });
  }

  function handleRefreshAll() {
    setRefreshToken((token) => token + 1);
    void refreshAlertas();
  }

  const selectedUnidadLabel = useMemo(() => {
    if (!unidadNum) return null;
    const found = unidades.find((item) => item.id === unidadNum);
    return found ? found.sigla || found.nombre : `Unidad #${unidadNum}`;
  }, [unidadNum, unidades]);

  const items = data?.results ?? [];
  const totalCount = data?.count ?? 0;
  const totalPages = data?.total_pages ?? 1;
  const currentPage = data?.page ?? page;
  const pageSize = data?.page_size ?? 12;
  const startItem = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalCount);

  const alertCount = alertas?.count ?? 0;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>Expedientes</h1>
          <p className={styles.subtitle}>
            Consulta, filtra y atiende las solicitudes TUPA virtuales y presenciales.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.btnRefresh}
            onClick={handleRefreshAll}
            disabled={isLoading}
            aria-label="Actualizar bandeja y alertas"
          >
            <RefreshCw
              size={15}
              className={isLoading ? "animate-spin" : ""}
              aria-hidden="true"
            />
            <span>Actualizar</span>
          </button>

          <Link href="/dashboard/presencial" className={styles.btnPrimary}>
            <Plus size={16} aria-hidden="true" />
            <span>Registrar solicitud manual</span>
          </Link>
        </div>
      </div>

      {/* Banner condicional de Alerta Crítica de Silencio Administrativo Positivo */}
      {!alertasLoading && alertCount > 0 && (
        <section
          className={styles.alertBanner}
          role="alert"
          aria-label="Alerta crítica de Silencio Administrativo Positivo"
        >
          <div className={styles.alertBannerLeft}>
            <span className={styles.alertBannerIcon} aria-hidden="true">
              <AlertTriangle size={18} />
            </span>
            <div className={styles.alertBannerText}>
              <strong className={styles.alertBannerTitle}>
                Silencio Administrativo Positivo en riesgo
              </strong>
              <p className={styles.alertBannerDesc}>
                {alertCount}{" "}
                {alertCount === 1
                  ? "expediente supera el 90 % del plazo o vence en menos de 24 h"
                  : "expedientes superan el 90 % del plazo o vencen en menos de 24 h"}
                {alertas?.proximo_vencimiento
                  ? ` · Próximo vencimiento: ${formatDateShort(alertas.proximo_vencimiento)}`
                  : ""}
              </p>
            </div>
          </div>

          <div className={styles.alertBannerActions}>
            <button
              type="button"
              className={styles.btnVerAlerta}
              onClick={openModal}
            >
              Ver alerta
            </button>
          </div>
        </section>
      )}

      {/* Tarjeta principal: barra de búsqueda/filtros + tabla paginada */}
      <section className={styles.toolbarCard} aria-label="Bandeja de expedientes">
        <div className={styles.toolbar}>
          <div className={styles.searchWrap}>
            <Search size={16} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Buscar por expediente, solicitante o DNI…"
              aria-label="Buscar por expediente, solicitante o DNI"
              value={searchInput}
              onChange={(event) =>
                setSearchDraft({ base: urlQ, value: event.target.value })
              }
            />
            {searchInput && (
              <button
                type="button"
                className={styles.clearSearchBtn}
                onClick={() => {
                  setSearchDraft({ base: "", value: "" });
                  updateUrlParams({ q: null }, { resetPage: true });
                }}
                aria-label="Limpiar búsqueda"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className={styles.toolbarControls}>
            <label className={styles.estadoSelectWrap}>
              <span>Estado:</span>
              <select
                className={styles.estadoSelect}
                value={estado}
                aria-label="Filtrar por estado"
                onChange={(event) =>
                  updateUrlParams(
                    { estado: event.target.value || null },
                    { resetPage: true }
                  )
                }
              >
                {ESTADOS_OPCIONES.map((option) => (
                  <option key={option.value || "todos"} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <div className={styles.filterPopoverWrap} ref={popoverRef}>
              <button
                type="button"
                className={`${styles.filterBtn} ${
                  advancedFilterCount > 0 ? styles.filterBtnActive : ""
                }`}
                aria-expanded={filterOpen}
                aria-haspopup="dialog"
                onClick={handleOpenFilterPopover}
              >
                <SlidersHorizontal size={15} aria-hidden="true" />
                <span>Filtros</span>
                {advancedFilterCount > 0 && (
                  <span className={styles.filterBadge}>{advancedFilterCount}</span>
                )}
              </button>

              {filterOpen && (
                <div
                  className={styles.popover}
                  role="dialog"
                  aria-label="Filtros avanzados de expedientes"
                >
                  <div className={styles.popoverHeader}>
                    <h2 className={styles.popoverTitle}>Filtros</h2>
                    <button
                      type="button"
                      className={styles.popoverClose}
                      onClick={() => setFilterOpen(false)}
                      aria-label="Cerrar menú de filtros"
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="filtro-dependencia" className={styles.fieldLabel}>
                      Dependencia
                    </label>
                    <select
                      id="filtro-dependencia"
                      className={styles.fieldSelect}
                      value={draftFilters.unidad}
                      onChange={(event) =>
                        setDraftFilters((prev) => ({
                          ...prev,
                          unidad: event.target.value,
                        }))
                      }
                    >
                      <option value="">Todas las dependencias</option>
                      {unidades.map((unidad) => (
                        <option key={unidad.id} value={String(unidad.id)}>
                          {unidad.nombre}
                          {unidad.sigla ? ` (${unidad.sigla})` : ""}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="filtro-procedimiento" className={styles.fieldLabel}>
                      Procedimiento
                    </label>
                    <select
                      id="filtro-procedimiento"
                      className={styles.fieldSelect}
                      value={draftFilters.procedimiento}
                      onChange={(event) =>
                        setDraftFilters((prev) => ({
                          ...prev,
                          procedimiento: event.target.value,
                        }))
                      }
                    >
                      <option value="">Todos los procedimientos</option>
                      {procedimientos.map((proc) => (
                        <option key={proc.codigo} value={proc.codigo}>
                          {proc.codigo} — {proc.denominacion}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="filtro-canal" className={styles.fieldLabel}>
                      Canal de ingreso
                    </label>
                    <select
                      id="filtro-canal"
                      className={styles.fieldSelect}
                      value={draftFilters.canal}
                      onChange={(event) =>
                        setDraftFilters((prev) => ({
                          ...prev,
                          canal: event.target.value as CanalIngreso | "",
                        }))
                      }
                    >
                      <option value="">Todos los canales</option>
                      <option value="VIRTUAL">Virtual</option>
                      <option value="PRESENCIAL">Presencial</option>
                    </select>
                  </div>

                  <div className={styles.field}>
                    <span className={styles.fieldLabel}>Fechas de ingreso</span>
                    <div className={styles.dateGrid}>
                      <label className={styles.field}>
                        <span className={styles.dateSubLabel}>Desde</span>
                        <input
                          type="date"
                          className={styles.fieldInput}
                          value={draftFilters.fechaDesde}
                          onChange={(event) => {
                            setDraftError(null);
                            setDraftFilters((prev) => ({
                              ...prev,
                              fechaDesde: event.target.value,
                            }));
                          }}
                        />
                      </label>
                      <label className={styles.field}>
                        <span className={styles.dateSubLabel}>Hasta</span>
                        <input
                          type="date"
                          className={styles.fieldInput}
                          value={draftFilters.fechaHasta}
                          onChange={(event) => {
                            setDraftError(null);
                            setDraftFilters((prev) => ({
                              ...prev,
                              fechaHasta: event.target.value,
                            }));
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <label className={styles.checkboxRow}>
                    <input
                      type="checkbox"
                      checked={draftFilters.soloCriticos}
                      onChange={(event) =>
                        setDraftFilters((prev) => ({
                          ...prev,
                          soloCriticos: event.target.checked,
                        }))
                      }
                    />
                    <span>Solo alertas críticas de Silencio Positivo (&gt;90% / &lt;24 h)</span>
                  </label>

                  {draftError && (
                    <p className={styles.fieldError} role="alert">
                      {draftError}
                    </p>
                  )}

                  <div className={styles.popoverFooter}>
                    <button
                      type="button"
                      className={styles.btnResetDraft}
                      onClick={() => {
                        setDraftError(null);
                        setDraftFilters({
                          unidad: "",
                          procedimiento: "",
                          canal: "",
                          fechaDesde: "",
                          fechaHasta: "",
                          soloCriticos: false,
                        });
                      }}
                    >
                      Limpiar
                    </button>

                    <div className={styles.popoverActions}>
                      <button
                        type="button"
                        className={styles.btnOutlineSm}
                        onClick={() => setFilterOpen(false)}
                      >
                        Cerrar
                      </button>
                      <button
                        type="button"
                        className={styles.btnApply}
                        onClick={handleApplyAdvancedFilters}
                      >
                        Aplicar filtros
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Chips de filtros activos */}
        {hasAnyFilter && (
          <div className={styles.chipsBar} aria-label="Filtros activos">
            {soloCriticos && (
              <span className={`${styles.chip} ${styles.chipCritico}`}>
                Solo críticos (Silencio Positivo)
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label="Quitar filtro solo críticos"
                  onClick={() =>
                    updateUrlParams({ solo_criticos: null }, { resetPage: true })
                  }
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </span>
            )}
            {urlQ.trim() && (
              <span className={styles.chip}>
                Búsqueda: &ldquo;{urlQ.trim()}&rdquo;
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label="Quitar búsqueda"
                  onClick={() => {
                    setSearchDraft({ base: "", value: "" });
                    updateUrlParams({ q: null }, { resetPage: true });
                  }}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </span>
            )}
            {estado && (
              <span className={styles.chip}>
                Estado: {ESTADOS_OPCIONES.find((o) => o.value === estado)?.label ?? estado}
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label="Quitar filtro estado"
                  onClick={() => updateUrlParams({ estado: null }, { resetPage: true })}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </span>
            )}
            {selectedUnidadLabel && (
              <span className={styles.chip}>
                Dependencia: {selectedUnidadLabel}
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label="Quitar filtro dependencia"
                  onClick={() => updateUrlParams({ unidad: null }, { resetPage: true })}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </span>
            )}
            {procedimiento && (
              <span className={styles.chip}>
                Procedimiento: {procedimiento}
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label="Quitar filtro procedimiento"
                  onClick={() =>
                    updateUrlParams({ procedimiento: null }, { resetPage: true })
                  }
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </span>
            )}
            {canal && (
              <span className={styles.chip}>
                Canal: {canal === "VIRTUAL" ? "Virtual" : "Presencial"}
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label="Quitar filtro canal"
                  onClick={() => updateUrlParams({ canal: null }, { resetPage: true })}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </span>
            )}
            {(fechaDesde || fechaHasta) && (
              <span className={styles.chip}>
                Fechas: {fechaDesde || "…"} → {fechaHasta || "…"}
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label="Quitar filtro fechas"
                  onClick={() =>
                    updateUrlParams(
                      { fecha_desde: null, fecha_hasta: null },
                      { resetPage: true }
                    )
                  }
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </span>
            )}
            <button
              type="button"
              className={styles.clearAllBtn}
              onClick={handleClearAllFilters}
            >
              Limpiar todos
            </button>
          </div>
        )}

        {/* Contenido de la bandeja: error / skeleton / vacío / tabla */}
        {error ? (
          <div className={styles.stateBox} role="alert">
            <span className={`${styles.stateIcon} ${styles.stateIconError}`} aria-hidden="true">
              <AlertTriangle size={22} />
            </span>
            <h2>No se pudo cargar la bandeja de expedientes</h2>
            <p>{error}</p>
            <button
              type="button"
              className={styles.btnPrimary}
              onClick={handleRefreshAll}
            >
              <RefreshCw size={15} aria-hidden="true" /> Reintentar
            </button>
          </div>
        ) : isLoading && !data ? (
          <div className={styles.tableWrap} role="status" aria-label="Cargando expedientes">
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Expediente</th>
                  <th>Administrado / DNI</th>
                  <th>Procedimiento</th>
                  <th>Dependencia</th>
                  <th>Plazo</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 6 }, (_, idx) => (
                  <tr key={idx}>
                    <td>
                      <div className={styles.skeletonBar} style={{ width: 132 }} />
                    </td>
                    <td>
                      <div className={styles.skeletonBar} style={{ width: 165 }} />
                    </td>
                    <td>
                      <div className={styles.skeletonBar} style={{ width: 150 }} />
                    </td>
                    <td>
                      <div className={styles.skeletonBar} style={{ width: 135 }} />
                    </td>
                    <td>
                      <div className={styles.skeletonBar} style={{ width: 96 }} />
                    </td>
                    <td>
                      <div className={styles.skeletonBar} style={{ width: 92 }} />
                    </td>
                    <td>
                      <div className={styles.skeletonBar} style={{ width: 78 }} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : items.length === 0 ? (
          <div className={styles.stateBox}>
            <span className={styles.stateIcon} aria-hidden="true">
              <FileSearch size={24} />
            </span>
            <h2>
              {hasAnyFilter
                ? "No encontramos expedientes con esos filtros"
                : "Aún no hay expedientes registrados"}
            </h2>
            <p>
              {hasAnyFilter
                ? "Prueba ajustando la búsqueda o limpiando los filtros avanzados para ver toda la bandeja."
                : "Cuando ingresen trámites virtuales o registres una solicitud presencial en ventanilla aparecerán aquí."}
            </p>
            {hasAnyFilter ? (
              <button
                type="button"
                className={styles.btnOutlineSm}
                onClick={handleClearAllFilters}
              >
                Limpiar filtros
              </button>
            ) : (
              <Link href="/dashboard/presencial" className={styles.btnPrimary}>
                <Plus size={16} aria-hidden="true" /> Registrar primera solicitud manual
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Expediente</th>
                    <th>Administrado / DNI</th>
                    <th>Procedimiento</th>
                    <th>Dependencia</th>
                    <th>Plazo</th>
                    <th>Estado</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody style={isLoading ? { opacity: 0.65 } : undefined}>
                  {items.map((item) => {
                    const plazo = getPlazoPresentation(item);
                    const detailHref = `/dashboard/expedientes/${encodeURIComponent(
                      item.numero_expediente
                    )}`;
                    const resuelto =
                      item.estado === "APROBADO" || item.estado === "RECHAZADO";
                    const actionLabel = item.es_alerta_critica
                      ? "Dictamen"
                      : resuelto
                        ? "Resolución"
                        : "Revisar";
                    const actionClass = item.es_alerta_critica
                      ? `${styles.actionLink} ${styles.actionDictamen}`
                      : resuelto
                        ? `${styles.actionLink} ${styles.actionNeutral}`
                        : styles.actionLink;

                    return (
                      <tr
                        key={item.numero_expediente}
                        className={item.es_alerta_critica ? styles.rowCritica : undefined}
                      >
                        <td>
                          <div className={styles.expCell}>
                            <Link
                              href={detailHref}
                              className={`${styles.expLink} ${
                                item.es_alerta_critica ? styles.expLinkCritico : ""
                              }`}
                            >
                              {item.numero_expediente}
                            </Link>
                            <span className={styles.cellSub}>
                              {formatDateShort(item.fecha_ingreso)}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className={styles.adminCell}>
                            <span className={styles.adminName}>
                              {item.nombre_administrado}
                            </span>
                            <span className={styles.cellSub}>
                              DNI {item.dni_administrado}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className={styles.procCell}>
                            <span className={styles.procCodeRow}>
                              <span className={styles.procCode}>
                                {item.procedimiento.codigo}
                              </span>
                              <span
                                className={`${styles.canalTag} ${
                                  item.canal_ingreso === "VIRTUAL"
                                    ? styles.canalVirtual
                                    : ""
                                }`}
                              >
                                {item.canal_ingreso === "VIRTUAL"
                                  ? "Virtual"
                                  : "Presencial"}
                              </span>
                            </span>
                            <span
                              className={styles.procDenom}
                              title={item.procedimiento.denominacion}
                            >
                              {item.procedimiento.denominacion}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className={styles.depCell}>
                            {item.unidad_actual?.nombre || "Sin dependencia"}
                          </div>
                        </td>

                        <td>
                          <div className={styles.plazoCell}>
                            <span
                              className={`${styles.plazoPrimary} ${
                                plazo.tone === "critico"
                                  ? styles.plazoCritico
                                  : plazo.tone === "warn"
                                    ? styles.plazoWarn
                                    : plazo.tone === "muted"
                                      ? styles.plazoMuted
                                      : ""
                              }`}
                            >
                              {plazo.primary}
                            </span>
                            <span className={styles.cellSub}>{plazo.secondary}</span>
                          </div>
                        </td>

                        <td>
                          <div className={styles.estadoStack}>
                            <span
                              className={`${styles.badge} ${getEstadoBadgeClass(
                                item.estado
                              )}`}
                            >
                              {item.estado_label}
                            </span>
                            {item.es_alerta_critica && (
                              <span
                                className={`${styles.badge} ${styles.badgeAlertaPlazo}`}
                                title={item.motivo_alerta}
                              >
                                Alerta de plazo
                              </span>
                            )}
                          </div>
                        </td>

                        <td>
                          <Link href={detailHref} className={actionClass}>
                            <span>{actionLabel}</span>
                            <ArrowRight size={14} aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer de paginación */}
            <div className={styles.paginationBar}>
              <span className={styles.paginationInfo}>
                Mostrando <strong>{startItem}</strong>–<strong>{endItem}</strong> de{" "}
                <strong>{totalCount}</strong>{" "}
                {totalCount === 1 ? "expediente" : "expedientes"}
              </span>

              <nav
                className={styles.paginationControls}
                aria-label="Paginación de expedientes"
              >
                <button
                  type="button"
                  className={styles.pageBtn}
                  disabled={currentPage <= 1 || isLoading}
                  onClick={() =>
                    updateUrlParams({ page: String(currentPage - 1) })
                  }
                >
                  <ChevronLeft size={14} aria-hidden="true" /> Anterior
                </button>

                {getPageNumbers(currentPage, totalPages).map((entry, idx) =>
                  entry === "..." ? (
                    <span key={`ellipsis-${idx}`} className={styles.pageEllipsis}>
                      …
                    </span>
                  ) : (
                    <button
                      key={entry}
                      type="button"
                      className={`${styles.pageBtn} ${
                        entry === currentPage ? styles.pageBtnActive : ""
                      }`}
                      aria-current={entry === currentPage ? "page" : undefined}
                      disabled={isLoading}
                      onClick={() => updateUrlParams({ page: String(entry) })}
                    >
                      {entry}
                    </button>
                  )
                )}

                <button
                  type="button"
                  className={styles.pageBtn}
                  disabled={currentPage >= totalPages || isLoading}
                  onClick={() =>
                    updateUrlParams({ page: String(currentPage + 1) })
                  }
                >
                  Siguiente <ChevronRight size={14} aria-hidden="true" />
                </button>
              </nav>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
