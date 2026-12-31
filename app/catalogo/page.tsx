"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Download,
  Home,
  Info,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
  Zap,
} from "lucide-react";
import type {
  CatalogoFiltrosState,
  CatalogoQueryParams,
  EvaluacionAlias,
  GrupoPortalSlug,
  ModalidadAtencion,
  OpcionesFiltro,
  PaginatedResponse,
  PagoRango,
  PlazoRango,
  ProcedimientoResumen,
  SilencioAdministrativo,
  TipoTramite,
} from "@/types/catalogo";
import { ApiError, getCatalogoFiltros, getProcedimientos } from "@/lib/api";
import { GRUPOS_PORTAL_FALLBACK, normalizeGrupoPortalParam } from "@/lib/formatters";
import ProcedimientoCard from "@/components/Catalogo/ProcedimientoCard";
import FiltrosAvanzadosModal from "@/components/Catalogo/FiltrosAvanzadosModal";
import styles from "./catalogo.module.css";

const PAGE_SIZE = 12;

const EMPTY_FILTROS: CatalogoFiltrosState = {
  q: "",
  gruposPortal: [],
  categorias: [],
  tipos: [],
  canalVirtual: null,
  modalidades: [],
  plazos: [],
  pagos: [],
  gratuito: null,
  silencios: [],
  evaluaciones: [],
  unidades: [],
  page: 1,
};

const VALID_TIPOS = new Set<TipoTramite>(["PA", "PE"]);
const VALID_MODALIDADES = new Set<ModalidadAtencion>(["VIRTUAL", "PRESENCIAL", "MIXTO"]);
const VALID_PLAZOS = new Set<PlazoRango>(["inmediato", "2a5", "mayor5"]);
const VALID_PAGOS = new Set<PagoRango>(["gratuito", "hasta_50", "50_a_100", "mas_100"]);
const VALID_SILENCIOS = new Set<SilencioAdministrativo>([
  "POSITIVO",
  "NEGATIVO",
  "AUTOMATICA",
  "NO_APLICA",
]);
const VALID_EVALUACIONES = new Set<EvaluacionAlias>([
  "inmediata",
  "regular",
  "positivo",
  "servicio",
]);

function splitParam(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function parseSearchParams(searchParams: URLSearchParams): CatalogoFiltrosState {
  const q = searchParams.get("q") ?? "";

  const gruposSet = new Set<GrupoPortalSlug>();
  for (const val of splitParam(searchParams.get("grupo_portal"))) {
    const normalized = normalizeGrupoPortalParam(val);
    if (normalized) gruposSet.add(normalized);
  }

  const categorias: string[] = [];
  for (const val of splitParam(searchParams.get("categoria"))) {
    const legacyGrupo = normalizeGrupoPortalParam(val);
    if (legacyGrupo) {
      gruposSet.add(legacyGrupo);
    } else if (val.toLowerCase() !== "todas") {
      categorias.push(val);
    }
  }

  const tipos = splitParam(searchParams.get("tipo"))
    .map((t) => t.toUpperCase() as TipoTramite)
    .filter((t) => VALID_TIPOS.has(t));

  const rawCanal = searchParams.get("canal_virtual")?.toLowerCase();
  const canalVirtual =
    rawCanal === "true" ? true : rawCanal === "false" ? false : null;

  const modalidades = splitParam(searchParams.get("modalidad"))
    .map((m) => m.toUpperCase() as ModalidadAtencion)
    .filter((m) => VALID_MODALIDADES.has(m));

  const plazos = splitParam(searchParams.get("plazo"))
    .map((p) => p.toLowerCase() as PlazoRango)
    .filter((p) => VALID_PLAZOS.has(p));

  const pagos = splitParam(searchParams.get("pago"))
    .map((p) => p.toLowerCase() as PagoRango)
    .filter((p) => VALID_PAGOS.has(p));

  const rawGratuito = searchParams.get("gratuito")?.toLowerCase();
  const gratuito =
    rawGratuito === "true" ? true : rawGratuito === "false" ? false : null;

  const silencios = splitParam(searchParams.get("silencio"))
    .map((s) => s.toUpperCase() as SilencioAdministrativo)
    .filter((s) => VALID_SILENCIOS.has(s));

  const evaluaciones = splitParam(searchParams.get("evaluacion"))
    .map((e) => e.toLowerCase() as EvaluacionAlias)
    .filter((e) => VALID_EVALUACIONES.has(e));

  const unidades = splitParam(searchParams.get("unidad"))
    .map((u) => Number(u))
    .filter((u) => Number.isInteger(u) && u > 0);

  const parsedPage = Number(searchParams.get("page") ?? "1");
  const page = Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  return {
    q,
    gruposPortal: Array.from(gruposSet),
    categorias,
    tipos,
    canalVirtual,
    modalidades,
    plazos,
    pagos,
    gratuito,
    silencios,
    evaluaciones,
    unidades,
    page,
  };
}

function buildUrlSearchParams(state: CatalogoFiltrosState): URLSearchParams {
  const params = new URLSearchParams();

  if (state.q.trim()) params.set("q", state.q.trim());
  if (state.gruposPortal.length > 0) params.set("grupo_portal", state.gruposPortal.join(","));
  if (state.categorias.length > 0) params.set("categoria", state.categorias.join(","));
  if (state.tipos.length > 0) params.set("tipo", state.tipos.join(","));
  if (state.canalVirtual !== null) params.set("canal_virtual", String(state.canalVirtual));
  if (state.modalidades.length > 0) params.set("modalidad", state.modalidades.join(","));
  if (state.plazos.length > 0) params.set("plazo", state.plazos.join(","));
  if (state.pagos.length > 0) params.set("pago", state.pagos.join(","));
  if (state.gratuito !== null) params.set("gratuito", String(state.gratuito));
  if (state.silencios.length > 0) params.set("silencio", state.silencios.join(","));
  if (state.evaluaciones.length > 0) params.set("evaluacion", state.evaluaciones.join(","));
  if (state.unidades.length > 0) params.set("unidad", state.unidades.join(","));
  if (state.page > 1) params.set("page", String(state.page));

  return params;
}

function toApiQueryParams(state: CatalogoFiltrosState): CatalogoQueryParams {
  return {
    q: state.q.trim() || undefined,
    grupo_portal: state.gruposPortal.length > 0 ? state.gruposPortal : undefined,
    categoria: state.categorias.length > 0 ? state.categorias : undefined,
    tipo: state.tipos.length > 0 ? state.tipos : undefined,
    canal_virtual: state.canalVirtual !== null ? state.canalVirtual : undefined,
    modalidad: state.modalidades.length > 0 ? state.modalidades : undefined,
    plazo: state.plazos.length > 0 ? state.plazos : undefined,
    pago: state.pagos.length > 0 ? state.pagos : undefined,
    gratuito: state.gratuito !== null ? state.gratuito : undefined,
    silencio: state.silencios.length > 0 ? state.silencios : undefined,
    evaluacion: state.evaluaciones.length > 0 ? state.evaluaciones : undefined,
    unidad: state.unidades.length > 0 ? state.unidades : undefined,
    page: state.page,
    page_size: PAGE_SIZE,
  };
}

function countActiveFilters(state: CatalogoFiltrosState): number {
  let count = 0;
  count += state.gruposPortal.length;
  count += state.categorias.length;
  count += state.tipos.length;
  if (state.canalVirtual !== null) count += 1;
  count += state.modalidades.length;
  count += state.plazos.length;
  count += state.pagos.length;
  if (state.gratuito !== null && !state.pagos.includes("gratuito")) count += 1;
  count += state.silencios.length;
  count += state.evaluaciones.length;
  count += state.unidades.length;
  return count;
}

function getPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  if (current > 3) pages.push("ellipsis");

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }

  if (current < total - 2) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

interface ActiveChip {
  key: string;
  label: string;
  onRemove: () => void;
}

function CatalogoContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchParamsString = searchParams.toString();

  const filtros = useMemo(
    () => parseSearchParams(new URLSearchParams(searchParamsString)),
    [searchParamsString]
  );

  const [searchInput, setSearchInput] = useState(filtros.q);
  const [prevUrlQuery, setPrevUrlQuery] = useState(filtros.q);
  if (filtros.q !== prevUrlQuery) {
    setPrevUrlQuery(filtros.q);
    setSearchInput(filtros.q);
  }

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [opciones, setOpciones] = useState<OpcionesFiltro | null>(null);
  const [data, setData] = useState<PaginatedResponse<ProcedimientoResumen> | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pageOutOfRange, setPageOutOfRange] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const resultsTopRef = useRef<HTMLDivElement | null>(null);

  const updateFiltros = useCallback(
    (next: CatalogoFiltrosState) => {
      const nextParams = buildUrlSearchParams(next);
      const nextQs = nextParams.toString();
      if (nextQs === searchParamsString) return;
      router.replace(nextQs ? `${pathname}?${nextQs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParamsString]
  );

  // Debounce del buscador (300ms)
  useEffect(() => {
    const trimmedInput = searchInput.trim();
    const trimmedUrl = filtros.q.trim();
    if (trimmedInput === trimmedUrl) return;

    const timer = setTimeout(() => {
      updateFiltros({ ...filtros, q: trimmedInput, page: 1 });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchInput, filtros, updateFiltros]);

  // Cargar metadatos dinámicos del modal de filtros una vez
  useEffect(() => {
    const controller = new AbortController();
    getCatalogoFiltros({ signal: controller.signal })
      .then((res) => setOpciones(res))
      .catch(() => {
        // El modal usa grupos fallback si falla la carga de opciones
      });
    return () => controller.abort();
  }, []);

  // Consultar procedimientos reales desde Django
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const fetchCatalogo = async () => {
      setLoading(true);
      setErrorMessage(null);
      setPageOutOfRange(false);
      try {
        const response = await getProcedimientos(toApiQueryParams(filtros), {
          signal: controller.signal,
        });
        if (!active) return;
        setData(response);
      } catch (err) {
        if (!active) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (err instanceof ApiError && err.status === 404 && filtros.page > 1) {
          setPageOutOfRange(true);
          return;
        }
        const msg =
          err instanceof ApiError
            ? err.message
            : "Ocurrió un problema inesperado al cargar el catálogo.";
        setErrorMessage(msg);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchCatalogo();

    return () => {
      active = false;
      controller.abort();
    };
  }, [filtros, retryCounter]);

  const activeFilterCount = useMemo(() => countActiveFilters(filtros), [filtros]);
  const isTodosActive = activeFilterCount === 0 && filtros.q.trim() === "";
  const isVirtualPillActive = filtros.canalVirtual === true;
  const isGratuitoPillActive =
    filtros.gratuito === true || filtros.pagos.includes("gratuito");
  const isGradosPillActive = filtros.gruposPortal.includes("grados");
  const isAdmisionPillActive = filtros.gruposPortal.includes("admision");

  const handleClearAll = useCallback(() => {
    setSearchInput("");
    updateFiltros(EMPTY_FILTROS);
  }, [updateFiltros]);

  const handleToggleVirtualPill = () => {
    updateFiltros({
      ...filtros,
      canalVirtual: filtros.canalVirtual === true ? null : true,
      page: 1,
    });
  };

  const handleToggleGratuitoPill = () => {
    const currentlyActive = isGratuitoPillActive;
    updateFiltros({
      ...filtros,
      gratuito: currentlyActive ? null : true,
      pagos: [],
      page: 1,
    });
  };

  const handleToggleGrupoPill = (slug: GrupoPortalSlug) => {
    const exists = filtros.gruposPortal.includes(slug);
    updateFiltros({
      ...filtros,
      gruposPortal: exists
        ? filtros.gruposPortal.filter((g) => g !== slug)
        : [...filtros.gruposPortal, slug],
      page: 1,
    });
  };

  const handlePageChange = (nextPage: number) => {
    if (!data || nextPage < 1 || nextPage > data.total_pages || nextPage === filtros.page) {
      return;
    }
    updateFiltros({ ...filtros, page: nextPage });
    resultsTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleDownloadPdf = () => {
    setToastMessage("El compendio oficial TUPA en PDF estará disponible próximamente.");
    setTimeout(() => setToastMessage(null), 3200);
  };

  // Chips removibles para filtros avanzados activos
  const activeChips = useMemo<ActiveChip[]>(() => {
    const chips: ActiveChip[] = [];

    const grupoLabelMap = new Map<GrupoPortalSlug, string>(
      GRUPOS_PORTAL_FALLBACK.map((g) => [g.slug, g.nombre])
    );
    opciones?.grupos_portal.forEach((g) => grupoLabelMap.set(g.slug, g.nombre));

    const unidadLabelMap = new Map<number, string>(
      (opciones?.unidades_responsables ?? []).map((u) => [u.id, u.nombre])
    );

    if (filtros.q.trim()) {
      chips.push({
        key: "q",
        label: `Búsqueda: "${filtros.q.trim()}"`,
        onRemove: () => {
          setSearchInput("");
          updateFiltros({ ...filtros, q: "", page: 1 });
        },
      });
    }

    filtros.gruposPortal.forEach((g) => {
      chips.push({
        key: `grupo-${g}`,
        label: grupoLabelMap.get(g) ?? g,
        onRemove: () =>
          updateFiltros({
            ...filtros,
            gruposPortal: filtros.gruposPortal.filter((item) => item !== g),
            page: 1,
          }),
      });
    });

    filtros.categorias.forEach((c) => {
      chips.push({
        key: `cat-${c}`,
        label: `Categoría: ${c}`,
        onRemove: () =>
          updateFiltros({
            ...filtros,
            categorias: filtros.categorias.filter((item) => item !== c),
            page: 1,
          }),
      });
    });

    if (filtros.canalVirtual !== null) {
      chips.push({
        key: "canal-virtual",
        label: filtros.canalVirtual ? "Canal Virtual Habilitado" : "Presencial Obligatorio",
        onRemove: () => updateFiltros({ ...filtros, canalVirtual: null, page: 1 }),
      });
    }

    filtros.modalidades.forEach((m) => {
      const label =
        m === "VIRTUAL"
          ? "Modalidad Virtual"
          : m === "MIXTO"
            ? "Modalidad Mixta"
            : "Presencial Obligatorio";
      chips.push({
        key: `mod-${m}`,
        label,
        onRemove: () =>
          updateFiltros({
            ...filtros,
            modalidades: filtros.modalidades.filter((item) => item !== m),
            page: 1,
          }),
      });
    });

    filtros.tipos.forEach((t) => {
      chips.push({
        key: `tipo-${t}`,
        label: t === "PA" ? "Procedimiento (PA)" : "Servicio Exclusivo (PE)",
        onRemove: () =>
          updateFiltros({
            ...filtros,
            tipos: filtros.tipos.filter((item) => item !== t),
            page: 1,
          }),
      });
    });

    const plazoLabels: Record<PlazoRango, string> = {
      inmediato: "Plazo: Inmediato (1 día)",
      "2a5": "Plazo: 2 a 5 días",
      mayor5: "Plazo: Mayor a 5 días",
    };
    filtros.plazos.forEach((p) => {
      chips.push({
        key: `plazo-${p}`,
        label: plazoLabels[p],
        onRemove: () =>
          updateFiltros({
            ...filtros,
            plazos: filtros.plazos.filter((item) => item !== p),
            page: 1,
          }),
      });
    });

    const pagoLabels: Record<PagoRango, string> = {
      gratuito: "Gratuitos (S/ 0.00)",
      hasta_50: "Hasta S/ 50.00",
      "50_a_100": "S/ 50.01 a S/ 100.00",
      mas_100: "Más de S/ 100.00",
    };
    filtros.pagos.forEach((p) => {
      chips.push({
        key: `pago-${p}`,
        label: pagoLabels[p],
        onRemove: () =>
          updateFiltros({
            ...filtros,
            pagos: filtros.pagos.filter((item) => item !== p),
            gratuito: p === "gratuito" ? null : filtros.gratuito,
            page: 1,
          }),
      });
    });

    if (filtros.gratuito === true && !filtros.pagos.includes("gratuito")) {
      chips.push({
        key: "gratuito",
        label: "Gratuitos (S/ 0.00)",
        onRemove: () => updateFiltros({ ...filtros, gratuito: null, page: 1 }),
      });
    }

    const evalLabels: Record<EvaluacionAlias, string> = {
      inmediata: "Emisión Inmediata",
      regular: "Evaluación Regular",
      positivo: "Silencio Positivo",
      servicio: "Servicio en Exclusividad",
    };
    filtros.evaluaciones.forEach((ev) => {
      chips.push({
        key: `eval-${ev}`,
        label: evalLabels[ev],
        onRemove: () =>
          updateFiltros({
            ...filtros,
            evaluaciones: filtros.evaluaciones.filter((item) => item !== ev),
            page: 1,
          }),
      });
    });

    const silencioLabels: Record<SilencioAdministrativo, string> = {
      POSITIVO: "Sin respuesta: aprobado",
      NEGATIVO: "Sin respuesta: denegado",
      AUTOMATICA: "Aprobación automática",
      NO_APLICA: "No aplica (servicio)",
    };
    filtros.silencios.forEach((s) => {
      chips.push({
        key: `sil-${s}`,
        label: silencioLabels[s],
        onRemove: () =>
          updateFiltros({
            ...filtros,
            silencios: filtros.silencios.filter((item) => item !== s),
            page: 1,
          }),
      });
    });

    filtros.unidades.forEach((u) => {
      chips.push({
        key: `unidad-${u}`,
        label: unidadLabelMap.get(u) ?? `Dependencia #${u}`,
        onRemove: () =>
          updateFiltros({
            ...filtros,
            unidades: filtros.unidades.filter((item) => item !== u),
            page: 1,
          }),
      });
    });

    return chips;
  }, [filtros, opciones, updateFiltros]);

  const totalCount = data?.count ?? 0;
  const totalPages = data?.total_pages ?? 1;
  const currentPage = data?.page ?? filtros.page;
  const pageNumbers = useMemo(
    () => getPageNumbers(currentPage, totalPages),
    [currentPage, totalPages]
  );

  return (
    <div className={styles.pageContainer}>
      {/* ================================================================
          1. ENCABEZADO DEL CATÁLOGO
          ================================================================ */}
      <header className={styles.headerSection}>
        <nav className={styles.breadcrumbs} aria-label="Ruta de navegación">
          <Link href="/" className={styles.breadcrumbLink}>
            <Home size={13} />
            <span>Inicio</span>
          </Link>
          <ChevronRight size={13} />
          <span className={styles.breadcrumbActive}>Catálogo TUPA</span>
        </nav>

        <div className={styles.badgeRow}>
          <span className={styles.badgeVigente}>COMPENDIO VIGENTE</span>
          <span className={styles.badgeActualizado}>
            <span className={styles.blueBullet} />
            Actualizado con R.U. N° 0842-2024-UNSAAC
          </span>
        </div>

        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.title}>Catálogo de Procedimientos y Servicios TUPA</h1>
            <p className={styles.description}>
              Explore y filtre los trámites institucionales aprobados, clasificados según
              requisitos, costos y canales de atención de la comunidad antoniana y
              ciudadanía.
            </p>
          </div>

          <button
            type="button"
            className={styles.downloadPdfBtn}
            onClick={handleDownloadPdf}
          >
            <Download size={16} />
            <span>Descargar TUPA Completo (PDF)</span>
          </button>
        </div>
      </header>

      {/* ================================================================
          2. BUSCADOR + PILLS RÁPIDOS + BOTÓN MÁS FILTROS (ANTI-SATURACIÓN)
          ================================================================ */}
      <section className={styles.controlsSection} aria-label="Búsqueda y filtros rápidos">
        <div className={styles.searchBar}>
          <Search size={18} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar por denominación, código o palabra clave (ej. PA51004007, grado, traslado)..."
            className={styles.searchInput}
            aria-label="Buscar procedimiento TUPA"
          />
          {searchInput && (
            <button
              type="button"
              className={styles.clearSearchBtn}
              onClick={() => {
                setSearchInput("");
                updateFiltros({ ...filtros, q: "", page: 1 });
              }}
              aria-label="Limpiar búsqueda"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Desktop Pills + Más Filtros */}
        <div className={styles.pillsToolbar}>
          <div className={styles.pillsList} role="group" aria-label="Filtros rápidos">
            <button
              type="button"
              className={`${styles.pill} ${isTodosActive ? styles.pillActive : ""}`}
              onClick={handleClearAll}
            >
              Todos
            </button>
            <button
              type="button"
              className={`${styles.pill} ${isVirtualPillActive ? styles.pillActive : ""}`}
              onClick={handleToggleVirtualPill}
            >
              <span>Trámites Virtuales</span>
              <Zap
                size={13}
                className={isVirtualPillActive ? styles.pillZapActive : styles.pillZap}
              />
            </button>
            <button
              type="button"
              className={`${styles.pill} ${isGratuitoPillActive ? styles.pillActive : ""}`}
              onClick={handleToggleGratuitoPill}
            >
              Gratuitos (S/ 0.00)
            </button>
            <button
              type="button"
              className={`${styles.pill} ${isGradosPillActive ? styles.pillActive : ""}`}
              onClick={() => handleToggleGrupoPill("grados")}
            >
              Grados y Títulos
            </button>
            <button
              type="button"
              className={`${styles.pill} ${isAdmisionPillActive ? styles.pillActive : ""}`}
              onClick={() => handleToggleGrupoPill("admision")}
            >
              Admisión
            </button>
          </div>

          <button
            type="button"
            className={`${styles.moreFiltersBtn} ${
              activeFilterCount > 0 ? styles.moreFiltersBtnActive : ""
            }`}
            onClick={() => setIsModalOpen(true)}
          >
            <span>Más Filtros (Avanzados)</span>
            {activeFilterCount > 0 ? (
              <span className={styles.filterCountBadge}>{activeFilterCount}</span>
            ) : (
              <Plus size={15} />
            )}
          </button>
        </div>

        {/* Mobile Counter + Filtros Trigger (390px) */}
        <div className={styles.mobileToolbar}>
          <span className={styles.mobileCount} role="status" aria-live="polite">
            {loading ? "Cargando..." : `${totalCount} procedimientos`}
          </span>
          <button
            type="button"
            className={styles.mobileFiltersBtn}
            onClick={() => setIsModalOpen(true)}
          >
            <SlidersHorizontal size={15} />
            <span>Filtros</span>
            {activeFilterCount > 0 && (
              <span className={styles.filterCountBadge}>{activeFilterCount}</span>
            )}
          </button>
        </div>

        {/* Chips activos removibles */}
        {activeChips.length > 0 && (
          <div className={styles.activeChipsBar}>
            <div className={styles.activeChipsList}>
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  className={styles.activeChip}
                  onClick={chip.onRemove}
                  title="Quitar filtro"
                >
                  <span>{chip.label}</span>
                  <X size={13} />
                </button>
              ))}
            </div>
            <button
              type="button"
              className={styles.clearAllLink}
              onClick={handleClearAll}
            >
              Limpiar todo
            </button>
          </div>
        )}
      </section>

      {/* ================================================================
          3. CABECERA DE RESULTADOS Y GRILLA DE TARJETAS
          ================================================================ */}
      <div ref={resultsTopRef} className={styles.resultsHeader}>
        <h2 className={styles.resultsTitle}>Resultados del catálogo</h2>
        <span className={styles.resultsSummary} role="status" aria-live="polite">
          {loading
            ? "Actualizando resultados..."
            : `${totalCount} procedimientos en el catálogo · TUPA 2024`}
        </span>
      </div>

      {/* Estado de Error */}
      {errorMessage && !loading && (
        <div className={styles.stateCard} role="alert">
          <div className={styles.stateIconError}>
            <AlertCircle size={26} />
          </div>
          <h3 className={styles.stateTitle}>No pudimos cargar el catálogo</h3>
          <p className={styles.stateText}>{errorMessage}</p>
          <button
            type="button"
            className={styles.stateActionBtn}
            onClick={() => setRetryCounter((c) => c + 1)}
          >
            <RefreshCw size={15} />
            <span>Reintentar</span>
          </button>
        </div>
      )}

      {/* Estado de página fuera de rango */}
      {!loading && pageOutOfRange && (
        <div className={styles.stateCard} role="alert">
          <div className={styles.stateIconError}>
            <AlertCircle size={26} />
          </div>
          <h3 className={styles.stateTitle}>Página no disponible</h3>
          <p className={styles.stateText}>
            La página solicitada no existe o está fuera de rango. Puedes volver a
            la primera página de resultados.
          </p>
          <button
            type="button"
            className={styles.stateActionBtn}
            onClick={() => updateFiltros({ ...filtros, page: 1 })}
          >
            <Home size={15} />
            <span>Ir a la primera página</span>
          </button>
        </div>
      )}

      {/* Estado de Carga (Skeletons) */}
      {loading && (
        <div className={styles.cardsGrid} aria-busy="true" aria-label="Cargando trámites">
          {Array.from({ length: PAGE_SIZE }).map((_, idx) => (
            <div key={idx} className={styles.skeletonCard}>
              <div className={styles.skeletonRow}>
                <div className={`${styles.skeletonLine} ${styles.skeletonCode}`} />
                <div className={`${styles.skeletonLine} ${styles.skeletonBadge}`} />
              </div>
              <div className={`${styles.skeletonLine} ${styles.skeletonEyebrow}`} />
              <div className={`${styles.skeletonLine} ${styles.skeletonTitle}`} />
              <div className={`${styles.skeletonLine} ${styles.skeletonSubtitle}`} />
              <div className={`${styles.skeletonLine} ${styles.skeletonMeta}`} />
              <div className={`${styles.skeletonLine} ${styles.skeletonCta}`} />
            </div>
          ))}
        </div>
      )}

      {/* Estado Vacío */}
      {!loading && !errorMessage && !pageOutOfRange && data && data.results.length === 0 && (
        <div className={styles.stateCard}>
          <div className={styles.stateIconEmpty}>
            <Search size={26} />
          </div>
          <h3 className={styles.stateTitle}>No se encontraron procedimientos</h3>
          <p className={styles.stateText}>
            No hay trámites que coincidan con tu búsqueda o la combinación de filtros
            seleccionada.
          </p>
          <button
            type="button"
            className={styles.stateActionBtn}
            onClick={handleClearAll}
          >
            Limpiar filtros
          </button>
        </div>
      )}

      {/* Grilla real de tarjetas */}
      {!loading && !errorMessage && !pageOutOfRange && data && data.results.length > 0 && (
        <>
          <div className={styles.cardsGrid}>
            {data.results.map((procedimiento) => (
              <ProcedimientoCard key={procedimiento.codigo} procedimiento={procedimiento} />
            ))}
          </div>

          {/* ============================================================
              4. PAGINACIÓN
              ============================================================ */}
          <nav className={styles.paginationBar} aria-label="Paginación del catálogo">
            <span className={styles.paginationInfo}>
              Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong> (
              {data.page_size} registros por vista)
            </span>

            <div className={styles.paginationControls}>
              <button
                type="button"
                className={styles.pageNavBtn}
                disabled={currentPage <= 1}
                onClick={() => handlePageChange(currentPage - 1)}
                aria-label="Página anterior"
              >
                <ChevronLeft size={16} />
              </button>

              {pageNumbers.map((item, idx) =>
                item === "ellipsis" ? (
                  <span key={`ellipsis-${idx}`} className={styles.pageEllipsis}>
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    className={`${styles.pageBtn} ${
                      item === currentPage ? styles.pageBtnActive : ""
                    }`}
                    onClick={() => handlePageChange(item)}
                    aria-current={item === currentPage ? "page" : undefined}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                className={styles.pageNavBtn}
                disabled={currentPage >= totalPages}
                onClick={() => handlePageChange(currentPage + 1)}
                aria-label="Página siguiente"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </nav>
        </>
      )}

      {/* ================================================================
          5. AVISOS INSTITUCIONALES AL PIE
          ================================================================ */}
      <section className={styles.noticesStack} aria-label="Avisos normativos y orientación">
        <div className={styles.noticeCard}>
          <ShieldCheck size={17} className={styles.noticeIcon} aria-hidden="true" />
          <p className={styles.noticeText}>
            <strong>Aviso de Validez Normativa:</strong> Los procedimientos y tasas
            mostrados corresponden a la codificación oficial inscrita ante el Sistema
            Único de Trámites (SUT - Presidencia del Consejo de Ministros) de la República
            del Perú y ratificados por Consejo Universitario de la UNSAAC.
          </p>
        </div>

        <div className={styles.noticeCard}>
          <Info size={17} className={styles.noticeIcon} aria-hidden="true" />
          <p className={styles.noticeText}>
            <strong>Canal de Orientación:</strong> ¿Dudas sobre el procedimiento adecuado?
            Comuníquese con la Unidad de Atención al Usuario TUPA:{" "}
            <strong>084-232398 anexo 1104</strong>.
          </p>
        </div>
      </section>

      {/* Modal Desktop / Bottom Sheet Mobile */}
      <FiltrosAvanzadosModal
        isOpen={isModalOpen}
        filtros={filtros}
        opciones={opciones}
        onClose={() => setIsModalOpen(false)}
        onApply={updateFiltros}
        onClearAll={handleClearAll}
      />

      {/* Toast discreto */}
      {toastMessage && (
        <div className={styles.toast} role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function CatalogoPage() {
  return (
    <Suspense
      fallback={
        <div className={styles.pageContainer}>
          <div className={styles.cardsGrid}>
            {Array.from({ length: PAGE_SIZE }).map((_, idx) => (
              <div key={idx} className={styles.skeletonCard} />
            ))}
          </div>
        </div>
      }
    >
      <CatalogoContent />
    </Suspense>
  );
}
