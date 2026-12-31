"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Cpu,
  Download,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import {
  descargarReporteCsv,
  getAdminReportes,
  triggerBrowserDownload,
} from "@/lib/adminApi";
import { ApiError, getCatalogoFiltros } from "@/lib/api";
import type {
  AdminReportesQueryParams,
  AdminReportesResponse,
} from "@/types/admin";
import type { UnidadResponsableResumen } from "@/types/catalogo";
import styles from "./reportes.module.css";

function getInitials(nombre: string): string {
  const parts = nombre.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "OP").toUpperCase();
}

function formatDateTimeShort(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ReportesEstadisticas() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const fechaDesde = searchParams.get("fecha_desde") ?? "";
  const fechaHasta = searchParams.get("fecha_hasta") ?? "";
  const rawUnidad = searchParams.get("unidad") ?? "";
  const unidadNum = /^\d+$/.test(rawUnidad) ? Number(rawUnidad) : null;

  const [unidades, setUnidades] = useState<UnidadResponsableResumen[]>([]);
  const [reporte, setReporte] = useState<AdminReportesResponse | null>(null);
  const [fetchState, setFetchState] = useState<{
    key: string;
    loading: boolean;
    error: string | null;
  }>({ key: "", loading: true, error: null });
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const rangoInvalido = Boolean(fechaDesde && fechaHasta && fechaDesde > fechaHasta);

  const updateParams = useCallback(
    (updates: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (!value) {
          next.delete(key);
        } else {
          next.set(key, value);
        }
      }
      const qs = next.toString();
      router.replace(qs ? `/dashboard/reportes?${qs}` : "/dashboard/reportes", {
        scroll: false,
      });
    },
    [router, searchParams]
  );

  // Cargar catálogo de unidades orgánicas para filtro
  useEffect(() => {
    const controller = new AbortController();
    async function loadUnidades() {
      try {
        const res = await getCatalogoFiltros({ signal: controller.signal });
        if (!controller.signal.aborted) {
          setUnidades(res.unidades_responsables);
        }
      } catch {
        // Degradación silenciosa si falla el selector auxiliar
      }
    }
    void loadUnidades();
    return () => controller.abort();
  }, []);

  const queryParams = useMemo<AdminReportesQueryParams>(
    () => ({
      fecha_desde: fechaDesde || undefined,
      fecha_hasta: fechaHasta || undefined,
      unidad: unidadNum,
    }),
    [fechaDesde, fechaHasta, unidadNum]
  );

  const requestKey = useMemo(
    () => `${JSON.stringify(queryParams)}#${refreshNonce}`,
    [queryParams, refreshNonce]
  );

  // Cargar reportes/KPIs reales desde Django
  useEffect(() => {
    if (rangoInvalido) return;
    const controller = new AbortController();

    async function loadReportes() {
      try {
        const res = await getAdminReportes(queryParams, {
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setReporte(res);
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
                : "No se pudieron cargar las métricas operativas.",
          });
        }
      }
    }

    void loadReportes();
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

  const hasFilters = Boolean(fechaDesde || fechaHasta || unidadNum);

  async function handleExportarCsv() {
    if (rangoInvalido || exportingCsv) return;
    setExportingCsv(true);
    setExportError(null);
    try {
      const archivo = await descargarReporteCsv(queryParams);
      triggerBrowserDownload(archivo);
    } catch (err) {
      setExportError(
        err instanceof ApiError
          ? err.detail
          : "No se pudo descargar el reporte CSV."
      );
    } finally {
      setExportingCsv(false);
    }
  }

  const kpis = reporte?.kpis;
  const distribucion = reporte?.distribucion_dependencias ?? [];
  const canales = reporte?.resumen_canales;
  const movimientos = reporte?.ultimos_movimientos ?? [];

  return (
    <div className={styles.page}>
      {/* Cabecera */}
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>Reportes y estadísticas</h1>
          <p className={styles.subtitle}>
            Indicadores operativos en tiempo real, distribución por dependencia y bitácora de auditoría.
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

          <button
            type="button"
            className={styles.btnExport}
            disabled={exportingCsv || rangoInvalido}
            onClick={() => void handleExportarCsv()}
          >
            {exportingCsv ? (
              <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            ) : (
              <Download size={15} aria-hidden="true" />
            )}
            <span>Exportar reporte (CSV)</span>
          </button>
        </div>
      </header>

      {/* Filtros de período y dependencia */}
      <section className={styles.filterCard} aria-label="Filtros de reporte">
        <div className={styles.filterRow}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Desde</span>
            <input
              type="date"
              className={styles.input}
              value={fechaDesde}
              onChange={(event) =>
                updateParams({ fecha_desde: event.target.value || null })
              }
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Hasta</span>
            <input
              type="date"
              className={styles.input}
              value={fechaHasta}
              onChange={(event) =>
                updateParams({ fecha_hasta: event.target.value || null })
              }
            />
          </label>

          <label className={`${styles.field} ${styles.fieldGrow}`}>
            <span className={styles.fieldLabel}>Unidad orgánica / Dependencia</span>
            <select
              className={styles.select}
              value={unidadNum ? String(unidadNum) : ""}
              onChange={(event) =>
                updateParams({ unidad: event.target.value || null })
              }
            >
              <option value="">Todas las dependencias UNSAAC</option>
              {unidades.map((unidad) => (
                <option key={unidad.id} value={String(unidad.id)}>
                  {unidad.nombre}
                  {unidad.sigla ? ` (${unidad.sigla})` : ""}
                </option>
              ))}
            </select>
          </label>

          {hasFilters && (
            <button
              type="button"
              className={styles.btnClearFilters}
              onClick={() => router.replace("/dashboard/reportes", { scroll: false })}
            >
              <X size={14} aria-hidden="true" /> Limpiar filtros
            </button>
          )}
        </div>

        {rangoInvalido && (
          <div className={styles.inlineAlert} role="alert">
            <span>La fecha final no puede ser anterior a la fecha inicial.</span>
          </div>
        )}

        {exportError && (
          <div className={styles.inlineAlert} role="alert">
            <span>{exportError}</span>
            <button
              type="button"
              onClick={() => setExportError(null)}
              aria-label="Ocultar error de exportación"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {error ? (
        <section className={styles.errorState} role="alert">
          <AlertTriangle size={28} className="text-rose-600" aria-hidden="true" />
          <h2>No se pudieron cargar los reportes</h2>
          <p>{error}</p>
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={() => setRefreshNonce((n) => n + 1)}
          >
            <RefreshCw size={14} aria-hidden="true" /> Reintentar
          </button>
        </section>
      ) : (
        <>
          {/* 5 Tarjetas KPI reales */}
          <section className={styles.kpiGrid} aria-label="Indicadores clave de gestión">
            {isLoading && !kpis ? (
              Array.from({ length: 5 }, (_, idx) => (
                <div key={idx} className={styles.kpiCard} role="status" aria-label="Cargando indicador">
                  <div className={styles.skeletonBar} style={{ width: "42%", height: 26 }} />
                  <div className={styles.skeletonBar} style={{ width: "75%", marginTop: 8 }} />
                  <div className={styles.skeletonBar} style={{ width: "58%", height: 11, marginTop: 4 }} />
                </div>
              ))
            ) : (
              <>
                <article className={styles.kpiCard}>
                  <span className={styles.kpiValue}>{kpis?.pendientes_admision ?? 0}</span>
                  <span className={styles.kpiLabel}>Pendientes de admisión</span>
                  <span className={styles.kpiSub}>
                    {kpis?.pendientes_virtuales ?? 0} por canal virtual
                  </span>
                </article>

                <article className={styles.kpiCard}>
                  <span className={styles.kpiValue}>{kpis?.en_calificacion ?? 0}</span>
                  <span className={styles.kpiLabel}>En calificación</span>
                  <span className={styles.kpiSub}>
                    {kpis?.alertas_silencio_positivo ?? 0} en alerta de S. Positivo
                  </span>
                </article>

                <article className={styles.kpiCard}>
                  <span className={styles.kpiValue}>{kpis?.observados ?? 0}</span>
                  <span className={styles.kpiLabel}>Observados</span>
                  <span className={styles.kpiSub}>Subsanación máx. 48 h hábiles</span>
                </article>

                <article className={styles.kpiCard}>
                  <span className={styles.kpiValue}>{kpis?.verificados_aprobados ?? 0}</span>
                  <span className={styles.kpiLabel}>Verificados / Aprobados</span>
                  <span className={styles.kpiSub}>
                    {kpis && kpis.resueltos_total > 0
                      ? `${kpis.eficiencia_a_tiempo_pct}% de cumplimiento · ${kpis.rechazados} rechazados`
                      : "Sin resoluciones en el período"}
                  </span>
                </article>

                <article
                  className={`${styles.kpiCard} ${
                    (kpis?.por_vencer_24h ?? 0) > 0 ? styles.kpiCardUrgent : ""
                  }`}
                >
                  <span
                    className={`${styles.kpiValue} ${
                      (kpis?.por_vencer_24h ?? 0) > 0 ? styles.kpiValueUrgent : ""
                    }`}
                  >
                    {kpis?.por_vencer_24h ?? 0}
                  </span>
                  <span className={styles.kpiLabel}>Por vencer (&lt;24 h)</span>
                  <span className={styles.kpiSub}>Requieren dictamen inmediato</span>
                  {(kpis?.por_vencer_24h ?? 0) > 0 && (
                    <Link
                      href="/dashboard?solo_criticos=true"
                      className={styles.kpiActionLink}
                    >
                      Atender en bandeja <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  )}
                </article>
              </>
            )}
          </section>

          {/* Grid Analítico: Distribución por Dependencia + Bitácora Operativa */}
          <div className={styles.analyticsGrid}>
            {/* Izquierda: Distribución por Dependencia + Eficiencia + Canales */}
            <section className={styles.panelCard} aria-label="Distribución por dependencia">
              <div className={styles.panelHead}>
                <div>
                  <h2 className={styles.panelTitle}>Distribución por Dependencia</h2>
                  <p className={styles.panelSub}>
                    Carga registrada en el período ({kpis?.total_expedientes ?? 0}{" "}
                    {(kpis?.total_expedientes ?? 0) === 1 ? "expediente" : "expedientes"})
                  </p>
                </div>
                <span className={styles.panelIcon} aria-hidden="true">
                  <BarChart3 size={17} />
                </span>
              </div>

              {isLoading && !reporte ? (
                <div className="flex flex-col gap-3">
                  {Array.from({ length: 4 }, (_, idx) => (
                    <div key={idx} className={styles.skeletonBar} style={{ height: 22 }} />
                  ))}
                </div>
              ) : distribucion.length === 0 ? (
                <div className={styles.emptyInner}>
                  No existen expedientes registrados para los filtros seleccionados.
                </div>
              ) : (
                <ul className={styles.distList}>
                  {distribucion.map((dep, idx) => (
                    <li
                      key={dep.unidad_id ?? `sin-unidad-${idx}`}
                      className={styles.distItem}
                    >
                      <div className={styles.distRow}>
                        <span className={styles.distName} title={dep.nombre}>
                          {dep.nombre}
                          {dep.sigla && (
                            <span className={styles.distSigla}>({dep.sigla})</span>
                          )}
                        </span>
                        <span className={styles.distMetric}>
                          {dep.porcentaje}% ({dep.cantidad} exp.)
                        </span>
                      </div>
                      <div
                        className={styles.barTrack}
                        role="progressbar"
                        aria-valuenow={Math.round(dep.porcentaje)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={`${dep.nombre}: ${dep.porcentaje}%`}
                      >
                        <div
                          className={`${styles.barFill} ${
                            idx === 1
                              ? styles.barFillSecondary
                              : idx >= 2
                                ? styles.barFillMuted
                                : ""
                          }`}
                          style={{ width: `${Math.min(100, dep.porcentaje)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {/* Eficiencia de despacho global */}
              <div className={styles.efficiencyCard}>
                <div className={styles.efficiencyLeft}>
                  <span className={styles.efficiencyTitle}>
                    Eficiencia de despacho global
                  </span>
                  <span className={styles.efficiencyCaption}>
                    {kpis && kpis.resueltos_total > 0
                      ? `${kpis.resueltos_a_tiempo} de ${kpis.resueltos_total} expedientes resueltos dentro del plazo legal`
                      : "Se calcula sobre expedientes aprobados o rechazados en el período"}
                  </span>
                </div>
                <strong className={styles.efficiencyValue}>
                  {kpis?.eficiencia_a_tiempo_pct ?? 0}% a tiempo
                </strong>
              </div>

              {/* Comparativa Virtual vs Presencial */}
              <div className={styles.channelBox}>
                <div className={styles.channelHeader}>
                  <span>Comparativa por canal de ingreso</span>
                  <span>{kpis?.total_expedientes ?? 0} total</span>
                </div>
                <div className={styles.channelStackedBar} aria-hidden="true">
                  <div
                    className={styles.channelVirtualSeg}
                    style={{ width: `${canales?.virtual_pct ?? 0}%` }}
                  />
                  <div
                    className={styles.channelPresencialSeg}
                    style={{ width: `${canales?.presencial_pct ?? 0}%` }}
                  />
                </div>
                <div className={styles.channelLegend}>
                  <span className={styles.legendItem}>
                    <span className={styles.legendDotVirtual} aria-hidden="true" />
                    <strong>Virtual:</strong> {canales?.virtual ?? 0} ({canales?.virtual_pct ?? 0}%)
                  </span>
                  <span className={styles.legendItem}>
                    <span className={styles.legendDotPresencial} aria-hidden="true" />
                    <strong>Presencial:</strong> {canales?.presencial ?? 0} (
                    {canales?.presencial_pct ?? 0}%)
                  </span>
                </div>
              </div>
            </section>

            {/* Derecha: Bitácora de Despacho Operativo (últimos 5 movimientos) */}
            <section className={styles.panelCard} aria-label="Bitácora de despacho operativo">
              <div className={styles.panelHead}>
                <div>
                  <h2 className={styles.panelTitle}>Bitácora de Despacho Operativo</h2>
                  <p className={styles.panelSub}>
                    Últimos 5 movimientos registrados en tiempo real
                  </p>
                </div>
                <span className={styles.panelIcon} aria-hidden="true">
                  <Activity size={17} />
                </span>
              </div>

              {isLoading && !reporte ? (
                <div className="flex flex-col gap-3">
                  {Array.from({ length: 4 }, (_, idx) => (
                    <div key={idx} className={styles.skeletonBar} style={{ height: 42 }} />
                  ))}
                </div>
              ) : movimientos.length === 0 ? (
                <div className={styles.emptyInner}>
                  Aún no se registran eventos de trazabilidad para este período.
                </div>
              ) : (
                <ul className={styles.auditList}>
                  {movimientos.map((mov) => {
                    const esSistema = mov.operador === null;
                    return (
                      <li key={mov.id} className={styles.auditItem}>
                        <span
                          className={`${styles.auditAvatar} ${
                            esSistema ? styles.auditAvatarSystem : ""
                          }`}
                          aria-hidden="true"
                        >
                          {esSistema ? (
                            <Cpu size={15} />
                          ) : (
                            getInitials(mov.operador_nombre)
                          )}
                        </span>

                        <div className={styles.auditBody}>
                          <p className={styles.auditHeadline}>
                            <strong>{mov.operador_nombre}</strong> · {mov.titulo}
                          </p>
                          <div className={styles.auditMeta}>
                            <Link
                              href={`/dashboard/expedientes/${encodeURIComponent(
                                mov.expediente_numero
                              )}`}
                              className={styles.auditExpLink}
                            >
                              {mov.expediente_numero}
                            </Link>
                            <span aria-hidden="true">·</span>
                            <span>{mov.unidad_sigla || mov.unidad_nombre || "TUPA"}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDateTimeShort(mov.creado_en)}</span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <Link href="/dashboard/actividad" className={styles.auditFullLink}>
                <span>Ver historial completo de auditoría</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </section>
          </div>
        </>
      )}

      {/* Nota normativa del Compendio TUPA UNSAAC */}
      <section className={styles.normativaCard} aria-label="Marco normativo TUPA UNSAAC">
        <h2 className={styles.normativaTitle}>
          <BookOpenCheck size={17} className="text-blue-700" aria-hidden="true" />
          <span>Compendio TUPA UNSAAC — Marco Normativo Digital</span>
        </h2>
        <p className={styles.normativaText}>
          Toda calificación documental, cálculo de eficiencia y control de vencimientos
          observa las disposiciones del Texto Único Ordenado de la Ley N.º 27444 (Ley del
          Procedimiento Administrativo General). Los plazos máximos se computan en días
          hábiles administrativos excluyendo fines de semana y feriados oficiales del Perú
          y Cusco.
        </p>
        <p className={styles.normativaFoot}>
          Los archivos CSV exportados incluyen codificación UTF-8 BOM para apertura directa
          en Excel y protección automática contra inyección de fórmulas.
        </p>
      </section>
    </div>
  );
}
