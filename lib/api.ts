import type {
  CatalogoKPIs,
  CatalogoQueryParams,
  OpcionesFiltro,
  PaginatedResponse,
  ProcedimientoDetalle,
  ProcedimientoResumen,
} from "@/types/catalogo";

const DEFAULT_API_BASE_URL = "http://localhost:8000/api/v1";
const DEFAULT_TIMEOUT_MS = 10000;

export function getApiBaseUrl(): string {
  const internal = typeof window === "undefined" ? process.env.CATALOGO_API_INTERNAL_URL?.trim() : undefined;
  const base = internal || process.env.NEXT_PUBLIC_API_URL?.trim() || DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, "");
}

export class ApiError extends Error {
  status: number;
  detail: string;
  fieldErrors?: Record<string, string[]>;

  constructor(
    status: number,
    message: string,
    detail?: string,
    fieldErrors?: Record<string, string[]>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail ?? message;
    this.fieldErrors = fieldErrors;
  }
}

function buildQueryString(params: CatalogoQueryParams): string {
  const search = new URLSearchParams();

  if (params.q && params.q.trim()) {
    search.set("q", params.q.trim());
  }
  if (params.categoria && params.categoria.length > 0) {
    search.set("categoria", params.categoria.join(","));
  }
  if (params.grupo_portal && params.grupo_portal.length > 0) {
    search.set("grupo_portal", params.grupo_portal.join(","));
  }
  if (params.tipo && params.tipo.length > 0) {
    search.set("tipo", params.tipo.join(","));
  }
  if (typeof params.canal_virtual === "boolean") {
    search.set("canal_virtual", String(params.canal_virtual));
  }
  if (params.modalidad && params.modalidad.length > 0) {
    search.set("modalidad", params.modalidad.join(","));
  }
  if (params.plazo && params.plazo.length > 0) {
    search.set("plazo", params.plazo.join(","));
  }
  if (params.pago && params.pago.length > 0) {
    search.set("pago", params.pago.join(","));
  }
  if (typeof params.gratuito === "boolean") {
    search.set("gratuito", String(params.gratuito));
  }
  if (params.silencio && params.silencio.length > 0) {
    search.set("silencio", params.silencio.join(","));
  }
  if (params.evaluacion && params.evaluacion.length > 0) {
    search.set("evaluacion", params.evaluacion.join(","));
  }
  if (params.unidad && params.unidad.length > 0) {
    search.set("unidad", params.unidad.join(","));
  }
  if (params.ordering && params.ordering.trim()) {
    search.set("ordering", params.ordering.trim());
  }
  if (typeof params.page === "number" && params.page > 0) {
    search.set("page", String(params.page));
  }
  if (typeof params.page_size === "number" && params.page_size > 0) {
    search.set("page_size", String(params.page_size));
  }

  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

interface FetchOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  cache?: RequestCache;
}

async function apiFetch<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const { signal: externalSignal, timeoutMs = DEFAULT_TIMEOUT_MS, cache } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  try {
    const response = await fetch(`${getApiBaseUrl()}${path}`, {
      method: "GET",
      cache,
      headers: {
        Accept: "application/json",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = `Error HTTP ${response.status}`;
      try {
        const errorBody = (await response.json()) as { detail?: string };
        if (errorBody?.detail) {
          detail = errorBody.detail;
        }
      } catch {
        // Sin cuerpo JSON legible
      }
      throw new ApiError(response.status, detail, detail);
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof DOMException && error.name === "AbortError") {
      if (externalSignal?.aborted) {
        throw error;
      }
      throw new ApiError(408, "La solicitud al servidor excedió el tiempo de espera.");
    }
    throw new ApiError(
      0,
      "No se pudo conectar con el servidor del Portal TUPA. Verifica que el backend esté activo."
    );
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export async function getProcedimientos(
  params: CatalogoQueryParams = {},
  options: FetchOptions = {}
): Promise<PaginatedResponse<ProcedimientoResumen>> {
  const queryString = buildQueryString(params);
  return apiFetch<PaginatedResponse<ProcedimientoResumen>>(
    `/catalogo/procedimientos/${queryString}`,
    options
  );
}

export async function getProcedimientoByCodigo(
  codigo: string,
  options: FetchOptions = {}
): Promise<ProcedimientoDetalle> {
  return apiFetch<ProcedimientoDetalle>(
    `/catalogo/procedimientos/${encodeURIComponent(codigo.trim())}/`,
    options
  );
}

export async function getCatalogoKPIs(options: FetchOptions = {}): Promise<CatalogoKPIs> {
  return apiFetch<CatalogoKPIs>("/catalogo/kpis/", { ...options, cache: "no-store" });
}

export async function getCatalogoFiltros(
  options: FetchOptions = {}
): Promise<OpcionesFiltro> {
  return apiFetch<OpcionesFiltro>("/catalogo/filtros/", options);
}
