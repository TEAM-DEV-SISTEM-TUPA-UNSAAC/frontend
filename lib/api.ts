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

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export function getApiBaseUrl(): string {
  const internal =
    typeof window === "undefined"
      ? process.env.CATALOGO_API_INTERNAL_URL?.trim()
      : undefined;
  const base =
    internal || process.env.NEXT_PUBLIC_API_URL?.trim() || DEFAULT_API_BASE_URL;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractStringList(value: unknown): string[] {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(value)) {
    return value
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .map((item) => item.trim());
  }
  return [];
}

export function parseApiErrorPayload(
  status: number,
  body: unknown,
  fallbackMessage?: string
): { detail: string; fieldErrors?: Record<string, string[]> } {
  const fallback =
    fallbackMessage ||
    (status === 401
      ? "Tu sesión no es válida o ha expirado. Inicia sesión nuevamente."
      : status === 403
        ? "No tienes permisos para realizar esta acción."
        : status === 404
          ? "El recurso solicitado no fue encontrado."
          : status === 429
            ? "Has realizado demasiadas solicitudes. Espera un momento y vuelve a intentarlo."
            : `Error HTTP ${status}`);

  if (Array.isArray(body)) {
    const messages = extractStringList(body);
    return { detail: messages[0] || fallback };
  }

  if (!isRecord(body)) {
    return { detail: fallback };
  }

  let detail =
    typeof body.detail === "string" && body.detail.trim() ? body.detail.trim() : "";

  const nonFieldErrors = extractStringList(body.non_field_errors);
  if (!detail && nonFieldErrors.length > 0) {
    detail = nonFieldErrors[0];
  }

  const fieldErrors: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(body)) {
    if (key === "detail" || key === "non_field_errors") continue;
    const messages = extractStringList(value);
    if (messages.length > 0) {
      fieldErrors[key] = messages;
    }
  }

  const hasFieldErrors = Object.keys(fieldErrors).length > 0;
  if (!detail && hasFieldErrors) {
    const firstKey = Object.keys(fieldErrors)[0];
    detail = fieldErrors[firstKey][0];
  }

  return {
    detail: detail || fallback,
    fieldErrors: hasFieldErrors ? fieldErrors : undefined,
  };
}

export interface FetchOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  cache?: RequestCache;
}

export interface ApiRequestOptions extends FetchOptions {
  method?: HttpMethod;
  body?: unknown;
  headers?: Record<string, string>;
  accessToken?: string | null;
  onUnauthorizedRefresh?: () => Promise<string | null>;
  fallbackErrorMessage?: string;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    method = "GET",
    body,
    headers: customHeaders,
    accessToken,
    onUnauthorizedRefresh,
    fallbackErrorMessage,
    signal: externalSignal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    cache,
  } = options;

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const serializedBody: BodyInit | undefined =
    body === undefined || body === null
      ? undefined
      : isFormData || typeof body === "string"
        ? body
        : JSON.stringify(body);

  async function execute(
    token: string | null | undefined,
    allowRefresh: boolean
  ): Promise<T> {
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

    const headers: Record<string, string> = {
      Accept: "application/json",
      ...customHeaders,
    };
    if (serializedBody !== undefined && !isFormData && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const url = /^https?:\/\//i.test(path) ? path : `${getApiBaseUrl()}${path}`;

    try {
      const response = await fetch(url, {
        method,
        cache,
        headers,
        body: serializedBody,
        signal: controller.signal,
      });

      if (response.status === 401 && token && allowRefresh && onUnauthorizedRefresh) {
        const refreshed = await onUnauthorizedRefresh();
        if (refreshed) {
          return execute(refreshed, false);
        }
      }

      if (!response.ok) {
        let parsedBody: unknown = null;
        try {
          parsedBody = await response.json();
        } catch {
          // Sin cuerpo JSON legible
        }
        const { detail, fieldErrors } = parseApiErrorPayload(
          response.status,
          parsedBody,
          fallbackErrorMessage
        );
        throw new ApiError(response.status, detail, detail, fieldErrors);
      }

      if (response.status === 204) {
        return undefined as T;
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

  return execute(accessToken, true);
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

export async function getProcedimientos(
  params: CatalogoQueryParams = {},
  options: FetchOptions = {}
): Promise<PaginatedResponse<ProcedimientoResumen>> {
  const queryString = buildQueryString(params);
  return apiRequest<PaginatedResponse<ProcedimientoResumen>>(
    `/catalogo/procedimientos/${queryString}`,
    options
  );
}

export async function getProcedimientoByCodigo(
  codigo: string,
  options: FetchOptions = {}
): Promise<ProcedimientoDetalle> {
  return apiRequest<ProcedimientoDetalle>(
    `/catalogo/procedimientos/${encodeURIComponent(codigo.trim())}/`,
    options
  );
}

export async function getCatalogoKPIs(options: FetchOptions = {}): Promise<CatalogoKPIs> {
  return apiRequest<CatalogoKPIs>("/catalogo/kpis/", { ...options, cache: "no-store" });
}

export async function getCatalogoFiltros(
  options: FetchOptions = {}
): Promise<OpcionesFiltro> {
  return apiRequest<OpcionesFiltro>("/catalogo/filtros/", options);
}
