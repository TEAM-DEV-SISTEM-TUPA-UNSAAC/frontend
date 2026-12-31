"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Cpu,
  History,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { getAdminAuditoria } from "@/lib/adminApi";
import { ApiError, getCatalogoFiltros } from "@/lib/api";
import type {
  AdminAuditoriaQueryParams,
  AuditoriaEvento,
} from "@/types/admin";
import type {
  PaginatedResponse,
  UnidadResponsableResumen,
} from "@/types/catalogo";
import type { EstadoExpediente } from "@/types/solicitudes";
import styles from "./actividad.module.css";

const ESTADOS_OPCIONES: ReadonlyArray<{ value: EstadoExpediente | ""; label: string }> = [
  { value: "", label: "Todos los estados" },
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

function getInitials(nombre: string): string {
  const parts = nombre.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "OP").toUpperCase();
}

function formatDateTimeParts(iso: string): { date: string; time: string } {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return { date: iso, time: "" };
  }
  return {
    date: parsed.toLocaleDateString("es-PE", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    time: parsed.toLocaleTimeString("es-PE", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

function getBadgeClass(estado: EstadoExpediente): string {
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

export default function HistorialActividad() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlQ = searchParams.get("q") ?? "";
  const rawEstado = (searchParams.get("estado_resultante") ?? "").toUpperCase();
  const estadoResultante: EstadoExpediente | "" = ESTADOS_VALIDOS.has(rawEstado)
    ? (rawEstado as EstadoExpediente)
    : "";
  const rawUnidad = searchParams.get("unidad") ?? "";
  const unidadNum = /^\d+$/.test(rawUnidad) ? Number(rawUnidad) : null;
  const fechaDesde = searchParams.get("fecha_desde") ?? "";
  const fechaHasta = searchParams.get("fecha_hasta") ?? "";
  const rawPage = Number(searchParams.get("page") ?? "1");
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const rangoInvalido = Boolean(fechaDesde && fechaHasta && fechaDesde > fechaHasta);

  const [searchDraft, setSearchDraft] = useState<{ base: string; value: string }>({
    base: urlQ,
    value: urlQ,
  });
  const searchInput = searchDraft.base === urlQ ? searchDraft.value : urlQ;

  const [unidades, setUnidades] = useState<UnidadResponsableResumen[]>([]);
  const [data, setData] = useState<PaginatedResponse<AuditoriaEvento> | null>(null);
  const [fetchState, setFetchState] = useState<{
    key: string;
    loading: boolean;
    error: string | null;
  }>({ key: "", loading: true, error: null });
  const [refreshNonce, setRefreshNonce] = useState(0);

  const updateParams = useCallback(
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
      router.replace(qs ? `/dashboard/actividad?${qs}` : "/dashboard/actividad", {
        scroll: false,
      });
    },
    [router, searchParams]
  );

  // Debounce de búsqueda hacia URL
  useEffect(() => {
    const trimmedInput = searchInput.trim();
    const trimmedUrl = urlQ.trim();
    if (trimmedInput === trimmedUrl) return;

    const timer = setTimeout(() => {
      updateParams({ q: trimmedInput || null }, { resetPage: true });
    }, 320);
    return () => clearTimeout(timer);
  }, [searchInput, urlQ, updateParams]);

  // Cargar unidades para selector
  useEffect(() => {
    const controller = new AbortController();
    async function loadUnidades() {
      try {
        const res = await getCatalogoFiltros({ signal: controller.signal });
        if (!controller.signal.aborted) {
          setUnidades(res.unidades_responsables);
        }
      } catch {
        // Degradación silenciosa
      }
    }
    void loadUnidades();
    return () => controller.abort();
  }, []);

  const queryParams = useMemo<AdminAuditoriaQueryParams>(
    () => ({
      q: urlQ.trim() || undefined,
      estado_resultante: estadoResultante || undefined,
      unidad: unidadNum,
      fecha_desde: fechaDesde || undefined,
      fecha_hasta: fechaHasta || undefined,
      page,
      page_size: 15,
    }),
    [urlQ, estadoResultante, unidadNum, fechaDesde, fechaHasta, page]
  );

  const requestKey = useMemo(
    () => `${JSON.stringify(queryParams)}#${refreshNonce}`,
    [queryParams, refreshNonce]
  );

  // Cargar auditoría paginada desde Django
  useEffect(() => {
    if (rangoInvalido) return;
    const controller = new AbortController();

    async function loadAuditoria() {
      try {
        const res = await getAdminAuditoria(queryParams, {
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
                : "No se pudo cargar el historial de auditoría.",
          });
        }
      }
    }

    void loadAuditoria();
    return () => controller.abort();
  }, [queryParams, requestKey, rangoInvalido]);

  const isLoading =
    !rangoInvalido && (fetchState.key !== requestKey || fetchState.loading);
  const error =
    rangoInvalido
      ? null
      : fetchState.key === requestKey
        ? fetchState.error
        : null;

  const hasAnyFilter = Boolean(
    urlQ.trim() || estadoResultante || unidadNum || fechaDesde || fechaHasta
  );

  const selectedUnidadLabel = useMemo(() => {
    if (!unidadNum) return null;
    const found = unidades.find((u) => u.id === unidadNum);
    return found ? found.sigla || found.nombre : `Unidad #${unidadNum}`;
  }, [unidadNum, unidades]);

  const items = data?.results ?? [];
  const totalCount = data?.count ?? 0;
  const totalPages = data?.total_pages ?? 1;
  const currentPage = data?.page ?? page;
  const pageSize = data?.page_size ?? 15;
  const startItem = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endItem = Math.min(currentPage * pageSize, totalCount);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>Historial de actividad</h1>
          <p className={styles.subtitle}>
            Bitácora cronológica de auditoría y trazabilidad de despachos sobre los expedientes TUPA.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.btnSecondary}
            disabled={isLoading || rangoInvalido}
            onClick={() => setRefreshNonce((n) => n + 1)}
          >
            <RefreshCw
              size={15}
              className={isLoading ? "animate-spin" : ""}
              aria-hidden="true"
            />
            <span>Actualizar</span>
          </button>

          <Link href="/dashboard/reportes" className={styles.btnReportes}>
            <BarChart3 size={15} aria-hidden="true" />
            <span>Reportes y estadísticas</span>
          </Link>
        </div>
      </header>

      <section className={styles.card} aria-label="Registro paginado de auditoría">
        <div className={styles.toolbar}>
          <div className={styles.toolbarRow}>
            <div className={styles.searchWrap}>
              <Search size={15} className={styles.searchIcon} aria-hidden="true" />
              <input
                type="search"
                className={styles.searchInput}
                placeholder="Buscar por N° expediente, operador, DNI o acción…"
                aria-label="Buscar en bitácora de auditoría"
                value={searchInput}
                onChange={(event) =>
                  setSearchDraft({ base: urlQ, value: event.target.value })
                }
              />
              {searchInput && (
                <button
                  type="button"
                  className={styles.clearBtn}
                  aria-label="Limpiar búsqueda"
                  onClick={() => {
                    setSearchDraft({ base: "", value: "" });
                    updateParams({ q: null }, { resetPage: true });
                  }}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>

            <select
              className={styles.select}
              value={estadoResultante}
              aria-label="Filtrar por estado resultante"
              onChange={(event) =>
                updateParams(
                  { estado_resultante: event.target.value || null },
                  { resetPage: true }
                )
              }
            >
              {ESTADOS_OPCIONES.map((opt) => (
                <option key={opt.value || "todos"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              className={styles.select}
              value={unidadNum ? String(unidadNum) : ""}
              aria-label="Filtrar por dependencia"
              onChange={(event) =>
                updateParams(
                  { unidad: event.target.value || null },
                  { resetPage: true }
                )
              }
            >
              <option value="">Todas las dependencias</option>
              {unidades.map((u) => (
                <option key={u.id} value={String(u.id)}>
                  {u.nombre}
                  {u.sigla ? ` (${u.sigla})` : ""}
                </option>
              ))}
            </select>

            <label className={styles.dateGroup}>
              <span>Desde:</span>
              <input
                type="date"
                className={styles.dateInput}
                value={fechaDesde}
                onChange={(event) =>
                  updateParams(
                    { fecha_desde: event.target.value || null },
                    { resetPage: true }
                  )
                }
              />
            </label>

            <label className={styles.dateGroup}>
              <span>Hasta:</span>
              <input
                type="date"
                className={styles.dateInput}
                value={fechaHasta}
                onChange={(event) =>
                  updateParams(
                    { fecha_hasta: event.target.value || null },
                    { resetPage: true }
                  )
                }
              />
            </label>
          </div>

          {rangoInvalido && (
            <div className={styles.inlineAlert} role="alert">
              La fecha final no puede ser anterior a la fecha inicial.
            </div>
          )}
        </div>

        {/* Chips activos */}
        {hasAnyFilter && (
          <div className={styles.chipsBar} aria-label="Filtros activos">
            {urlQ.trim() && (
              <span className={styles.chip}>
                Búsqueda: &ldquo;{urlQ.trim()}&rdquo;
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label="Quitar búsqueda"
                  onClick={() => {
                    setSearchDraft({ base: "", value: "" });
                    updateParams({ q: null }, { resetPage: true });
                  }}
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </span>
            )}
            {estadoResultante && (
              <span className={styles.chip}>
                Estado:{" "}
                {ESTADOS_OPCIONES.find((o) => o.value === estadoResultante)?.label ??
                  estadoResultante}
                <button
                  type="button"
                  className={styles.chipRemove}
                  aria-label="Quitar filtro estado"
                  onClick={() =>
                    updateParams({ estado_resultante: null }, { resetPage: true })
                  }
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
                  onClick={() => updateParams({ unidad: null }, { resetPage: true })}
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
                    updateParams(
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
              onClick={() => {
                setSearchDraft({ base: "", value: "" });
                router.replace("/dashboard/actividad", { scroll: false });
              }}
            >
              Limpiar filtros
            </button>
          </div>
        )}

        {/* Contenido */}
        {error ? (
          <div className={styles.stateBox} role="alert">
            <AlertTriangle size={26} className="text-rose-600" aria-hidden="true" />
            <h2>No se pudo cargar la bitácora de auditoría</h2>
            <p>{error}</p>
            <button
              type="button"
              className={styles.btnSecondary}
              onClick={() => setRefreshNonce((n) => n + 1)}
            >
              <RefreshCw size={14} aria-hidden="true" /> Reintentar
            </button>
          </div>
        ) : isLoading && !data ? (
          <div className={styles.tableWrap} role="status" aria-label="Cargando historial">
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Fecha y hora</th>
                  <th>Operador / Actor</th>
                  <th>Expediente</th>
                  <th>Movimiento</th>
                  <th>Dependencia</th>
                  <th>Estado resultante</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 6 }, (_, idx) => (
                  <tr key={idx}>
                    {Array.from({ length: 7 }, (__, cIdx) => (
                      <td key={cIdx}>
                        <div className={styles.skeletonBar} style={{ width: "80%" }} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : items.length === 0 ? (
          <div className={styles.stateBox}>
            <History size={28} className="text-slate-400" aria-hidden="true" />
            <h2>
              {hasAnyFilter
                ? "No hay movimientos que coincidan con los filtros"
                : "Aún no hay eventos registrados en la bitácora"}
            </h2>
            <p>
              {hasAnyFilter
                ? "Ajusta los criterios de búsqueda o limpia los filtros para consultar todo el historial."
                : "Cada ingreso, calificación, observación y dictamen de expedientes quedará auditado automáticamente aquí."}
            </p>
          </div>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Fecha y hora</th>
                    <th>Operador / Actor</th>
                    <th>Expediente</th>
                    <th>Movimiento</th>
                    <th>Dependencia</th>
                    <th>Estado resultante</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody style={isLoading ? { opacity: 0.65 } : undefined}>
                  {items.map((evento) => {
                    const { date, time } = formatDateTimeParts(evento.creado_en);
                    const esSistema = evento.operador === null;
                    const detailHref = `/dashboard/expedientes/${encodeURIComponent(
                      evento.expediente_numero
                    )}`;

                    return (
                      <tr key={evento.id}>
                        <td>
                          <div className={styles.dateCell}>
                            <span className={styles.dateMain}>{date}</span>
                            <span className={styles.subText}>{time}</span>
                          </div>
                        </td>

                        <td>
                          <div className={styles.actorCell}>
                            <span
                              className={`${styles.actorAvatar} ${
                                esSistema ? styles.actorAvatarSys : ""
                              }`}
                              aria-hidden="true"
                            >
                              {esSistema ? (
                                <Cpu size={14} />
                              ) : (
                                getInitials(evento.operador_nombre)
                              )}
                            </span>
                            <div className={styles.actorMeta}>
                              <span className={styles.actorName}>
                                {evento.operador_nombre}
                              </span>
                              <span className={styles.rolTag}>
                                {evento.operador?.rol_label || evento.operador_rol}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td>
                          <div className={styles.expCell}>
                            <Link href={detailHref} className={styles.expLink}>
                              {evento.expediente_numero}
                            </Link>
                            <span
                              className={styles.subText}
                              title={evento.procedimiento_denominacion}
                            >
                              {evento.procedimiento_codigo}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className={styles.actionCell}>
                            <span className={styles.actionTitle}>{evento.titulo}</span>
                            {evento.descripcion && (
                              <span className={styles.actionDesc}>
                                {evento.descripcion}
                              </span>
                            )}
                            <span className={styles.subText}>Etapa {evento.etapa} de 5</span>
                          </div>
                        </td>

                        <td>
                          <div className={styles.depCell}>
                            {evento.unidad_nombre || "Sin dependencia"}
                          </div>
                        </td>

                        <td>
                          <span
                            className={`${styles.badge} ${getBadgeClass(
                              evento.estado_resultante
                            )}`}
                          >
                            {evento.estado_resultante_label}
                          </span>
                        </td>

                        <td>
                          <Link href={detailHref} className={styles.detailLink}>
                            <span>Ver</span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className={styles.paginationBar}>
              <span className={styles.paginationInfo}>
                Mostrando <strong>{startItem}</strong>–<strong>{endItem}</strong> de{" "}
                <strong>{totalCount}</strong>{" "}
                {totalCount === 1 ? "movimiento" : "movimientos"}
              </span>

              <nav
                className={styles.paginationControls}
                aria-label="Paginación de auditoría"
              >
                <button
                  type="button"
                  className={styles.pageBtn}
                  disabled={currentPage <= 1 || isLoading}
                  onClick={() => updateParams({ page: String(currentPage - 1) })}
                >
                  <ChevronLeft size={14} aria-hidden="true" /> Anterior
                </button>

                {getPageNumbers(currentPage, totalPages).map((entry, idx) =>
                  entry === "..." ? (
                    <span key={`el-${idx}`} className={styles.pageEllipsis}>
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
                      onClick={() => updateParams({ page: String(entry) })}
                    >
                      {entry}
                    </button>
                  )
                )}

                <button
                  type="button"
                  className={styles.pageBtn}
                  disabled={currentPage >= totalPages || isLoading}
                  onClick={() => updateParams({ page: String(currentPage + 1) })}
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
