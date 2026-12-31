import { ApiError, getApiBaseUrl } from "@/lib/api";
import type { PaginatedResponse } from "@/types/catalogo";
import type {
  ConsultaRapidaPayload,
  ConsultaRapidaSeguimiento,
  DocumentoDescargado,
  EstadoExpediente,
  ExpedienteDetalle,
  ExpedienteResumen,
} from "@/types/solicitudes";

const DEFAULT_TIMEOUT_MS = 15000;
const UPLOAD_TIMEOUT_MS = 60000;

const ACCESS_STORAGE_KEYS = [
  "tupa_access_token",
  "access_token",
  "tupa.access",
] as const;

const REFRESH_STORAGE_KEYS = [
  "tupa_refresh_token",
  "refresh_token",
  "tupa.refresh",
] as const;

const BUNDLE_STORAGE_KEYS = [
  "tupa_auth_tokens",
  "tupa_auth_session",
  "auth_tokens",
] as const;

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readTokenFromBundle(field: "access" | "refresh"): string | null {
  if (typeof window === "undefined") return null;
  for (const key of BUNDLE_STORAGE_KEYS) {
    try {
      const raw = window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      if (!raw) continue;
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) continue;
      const direct = parsed[field];
      if (typeof direct === "string" && direct.trim()) return direct.trim();
      const nestedTokens = parsed.tokens;
      if (isRecord(nestedTokens) && typeof nestedTokens[field] === "string" && nestedTokens[field].trim()) {
        return nestedTokens[field].trim();
      }
    } catch {
      // Ignora entradas corruptas o almacenamiento bloqueado.
    }
  }
  return null;
}

export function getStoredAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  for (const key of ACCESS_STORAGE_KEYS) {
    try {
      const value = window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      if (value && value.trim()) return value.trim();
    } catch {
      // Almacenamiento no disponible.
    }
  }
  return readTokenFromBundle("access");
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  for (const key of REFRESH_STORAGE_KEYS) {
    try {
      const value = window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
      if (value && value.trim()) return value.trim();
    } catch {
      // Almacenamiento no disponible.
    }
  }
  return readTokenFromBundle("refresh");
}

function persistRefreshedAccessToken(access: string): void {
  if (typeof window === "undefined") return;
  try {
    for (const key of ACCESS_STORAGE_KEYS) {
      if (window.localStorage.getItem(key) !== null) {
        window.localStorage.setItem(key, access);
        return;
      }
      if (window.sessionStorage.getItem(key) !== null) {
        window.sessionStorage.setItem(key, access);
        return;
      }
    }
    for (const key of BUNDLE_STORAGE_KEYS) {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed: unknown = JSON.parse(raw);
      if (!isRecord(parsed)) continue;
      if (typeof parsed.access === "string") {
        window.localStorage.setItem(key, JSON.stringify({ ...parsed, access }));
        return;
      }
      if (isRecord(parsed.tokens) && typeof parsed.tokens.access === "string") {
        window.localStorage.setItem(
          key,
          JSON.stringify({ ...parsed, tokens: { ...parsed.tokens, access } })
        );
        return;
      }
    }
    window.localStorage.setItem("tupa_access_token", access);
  } catch {
    // Si el navegador restringe almacenamiento, continúa usando el token en memoria.
  }
}

async function tryRefreshAccessToken(): Promise<string | null> {
  const refresh = getStoredRefreshToken();
  if (!refresh) return null;

  try {
    const response = await fetch(`${getApiBaseUrl()}/auth/refresh/`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh }),
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    if (isRecord(data) && typeof data.access === "string" && data.access.trim()) {
      const nextToken = data.access.trim();
      persistRefreshedAccessToken(nextToken);
      return nextToken;
    }
    return null;
  } catch {
    return null;
  }
}

function parseErrorResponse(
  status: number,
  body: unknown
): { detail: string; fieldErrors?: Record<string, string[]> } {
  const fallback =
    status === 401
      ? "Debes iniciar sesión o ingresar tu clave de seguridad para acceder a este expediente."
      : status === 403
        ? "No tienes permisos para acceder o modificar este expediente."
        : status === 404
          ? "No se encontró el expediente o la clave de seguridad no es válida."
          : status === 429
            ? "Has realizado demasiados intentos de consulta. Espera un minuto y vuelve a intentarlo."
            : `Error HTTP ${status}`;

  if (!isRecord(body)) {
    return { detail: fallback };
  }

  let detail = typeof body.detail === "string" && body.detail.trim() ? body.detail.trim() : "";
  const fieldErrors: Record<string, string[]> = {};

  for (const [key, value] of Object.entries(body)) {
    if (key === "detail") continue;
    if (Array.isArray(value)) {
      const messages = value
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .map((item) => item.trim());
      if (messages.length > 0) {
        fieldErrors[key] = messages;
      }
    } else if (typeof value === "string" && value.trim()) {
      fieldErrors[key] = [value.trim()];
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

interface InternalFetchConfig extends RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: BodyInit | null;
  contentType?: string;
  accessToken?: string | null;
  retryOnUnauthorized?: boolean;
}

async function fetchJson<T>(url: string, config: InternalFetchConfig = {}): Promise<T> {
  const {
    method = "GET",
    body = null,
    contentType,
    accessToken,
    retryOnUnauthorized = true,
    signal: externalSignal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
  } = config;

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
  };
  if (contentType) {
    headers["Content-Type"] = contentType;
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  try {
    const response = await fetch(url, {
      method,
      headers,
      body,
      cache: "no-store",
      signal: controller.signal,
    });

    if (response.status === 401 && accessToken && retryOnUnauthorized) {
      const refreshed = await tryRefreshAccessToken();
      if (refreshed) {
        return fetchJson<T>(url, {
          ...config,
          accessToken: refreshed,
          retryOnUnauthorized: false,
        });
      }
    }

    if (!response.ok) {
      let parsedBody: unknown = null;
      try {
        parsedBody = await response.json();
      } catch {
        // Sin cuerpo JSON legible.
      }
      const { detail, fieldErrors } = parseErrorResponse(response.status, parsedBody);
      throw new ApiError(response.status, detail, detail, fieldErrors);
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
      "No se pudo conectar con el servidor del Portal TUPA. Verifica tu conexión o que el backend esté activo."
    );
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export interface MisSolicitudesParams {
  grupo?: "en_curso" | "historial";
  estado?: EstadoExpediente;
  page?: number;
  page_size?: number;
}

export async function getMisSolicitudes(
  params: MisSolicitudesParams = {},
  options: RequestOptions = {}
): Promise<PaginatedResponse<ExpedienteResumen>> {
  const search = new URLSearchParams();
  if (params.grupo) search.set("grupo", params.grupo);
  if (params.estado) search.set("estado", params.estado);
  if (params.page && params.page > 0) search.set("page", String(params.page));
  if (params.page_size && params.page_size > 0) search.set("page_size", String(params.page_size));
  const qs = search.toString();
  const path = `${getApiBaseUrl()}/mis-solicitudes/${qs ? `?${qs}` : ""}`;
  return fetchJson<PaginatedResponse<ExpedienteResumen>>(path, {
    ...options,
    accessToken: getStoredAccessToken(),
  });
}

export async function getExpedienteDetalle(
  codigo: string,
  clave?: string,
  options: RequestOptions = {}
): Promise<ExpedienteDetalle> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  const cleanClave = clave?.trim() ?? "";
  const token = getStoredAccessToken();

  // Si existe sesión activa, intentamos primero autenticado para recibir datos completos
  // (incluyendo clave_seguridad). Si falla con 401/403 y hay clave explícita, reintentamos anónimo.
  if (token) {
    try {
      return await fetchJson<ExpedienteDetalle>(
        `${getApiBaseUrl()}/solicitudes/${cleanCodigo}/`,
        {
          ...options,
          accessToken: token,
        }
      );
    } catch (error) {
      if (
        cleanClave &&
        error instanceof ApiError &&
        (error.status === 401 || error.status === 403)
      ) {
        return fetchJson<ExpedienteDetalle>(
          `${getApiBaseUrl()}/solicitudes/${cleanCodigo}/?clave=${encodeURIComponent(cleanClave)}`,
          {
            ...options,
            accessToken: null,
            retryOnUnauthorized: false,
          }
        );
      }
      throw error;
    }
  }

  const query = cleanClave ? `?clave=${encodeURIComponent(cleanClave)}` : "";
  return fetchJson<ExpedienteDetalle>(
    `${getApiBaseUrl()}/solicitudes/${cleanCodigo}/${query}`,
    {
      ...options,
      accessToken: null,
      retryOnUnauthorized: false,
    }
  );
}

export async function consultaRapidaExpediente(
  payload: ConsultaRapidaPayload,
  options: RequestOptions = {}
): Promise<ConsultaRapidaSeguimiento> {
  return fetchJson<ConsultaRapidaSeguimiento>(
    `${getApiBaseUrl()}/solicitudes/consulta-rapida/`,
    {
      ...options,
      method: "POST",
      contentType: "application/json",
      body: JSON.stringify(payload),
      accessToken: null,
      retryOnUnauthorized: false,
    }
  );
}

export async function subsanarExpediente(
  codigo: string,
  formData: FormData,
  options: RequestOptions = {}
): Promise<ExpedienteDetalle> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  return fetchJson<ExpedienteDetalle>(
    `${getApiBaseUrl()}/solicitudes/${cleanCodigo}/subsanar/`,
    {
      ...options,
      method: "POST",
      body: formData,
      accessToken: getStoredAccessToken(),
      timeoutMs: options.timeoutMs ?? UPLOAD_TIMEOUT_MS,
    }
  );
}

function resolveDocumentUrl(urlDescarga: string, clave?: string): string {
  const apiBase = getApiBaseUrl();
  let resolved: URL;

  if (/^https?:\/\//i.test(urlDescarga)) {
    resolved = new URL(urlDescarga);
  } else {
    const origin = new URL(apiBase).origin;
    const normalizedPath = urlDescarga.startsWith("/") ? urlDescarga : `/${urlDescarga}`;
    resolved = new URL(normalizedPath, origin);
  }

  if (clave && clave.trim()) {
    resolved.searchParams.set("clave", clave.trim());
  }
  return resolved.toString();
}

function inferContentType(filename: string, headerType: string | null): string {
  const normalized = (headerType ?? "").split(";")[0].trim().toLowerCase();
  if (normalized && normalized !== "application/octet-stream") {
    return normalized;
  }
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  return "application/octet-stream";
}

function extractFilenameFromHeader(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }
  const basicMatch = header.match(/filename="?([^";]+)"?/i);
  if (basicMatch?.[1]) {
    return basicMatch[1];
  }
  return fallback;
}

export async function descargarDocumentoExpediente(
  urlDescarga: string,
  nombreFallback: string,
  clave?: string,
  options: RequestOptions = {}
): Promise<DocumentoDescargado> {
  const token = getStoredAccessToken();
  const cleanClave = clave?.trim() ?? "";

  async function attempt(
    useToken: string | null,
    useClave: string,
    allowRefresh: boolean
  ): Promise<DocumentoDescargado> {
    const targetUrl = resolveDocumentUrl(urlDescarga, useToken ? undefined : useClave);
    const headers: Record<string, string> = {};
    if (useToken) {
      headers.Authorization = `Bearer ${useToken}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? UPLOAD_TIMEOUT_MS
    );
    const onExternalAbort = () => controller.abort();
    if (options.signal) {
      if (options.signal.aborted) {
        controller.abort();
      } else {
        options.signal.addEventListener("abort", onExternalAbort, { once: true });
      }
    }

    try {
      const response = await fetch(targetUrl, {
        method: "GET",
        headers,
        cache: "no-store",
        signal: controller.signal,
      });

      if (response.status === 401 && useToken && allowRefresh) {
        const refreshed = await tryRefreshAccessToken();
        if (refreshed) {
          return attempt(refreshed, useClave, false);
        }
      }

      if ((response.status === 401 || response.status === 403) && useToken && useClave) {
        return attempt(null, useClave, false);
      }

      if (!response.ok) {
        throw new ApiError(
          response.status,
          response.status === 404
            ? "El documento solicitado no se encuentra disponible."
            : "No se pudo descargar el documento del expediente."
        );
      }

      const rawBlob = await response.blob();
      const filename = extractFilenameFromHeader(
        response.headers.get("Content-Disposition"),
        nombreFallback || "documento.pdf"
      );
      const contentType = inferContentType(
        filename,
        response.headers.get("Content-Type") || rawBlob.type
      );
      const typedBlob =
        rawBlob.type === contentType
          ? rawBlob
          : new Blob([rawBlob], { type: contentType });

      return { blob: typedBlob, contentType, filename };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof DOMException && error.name === "AbortError") {
        if (options.signal?.aborted) throw error;
        throw new ApiError(408, "La descarga del documento excedió el tiempo de espera.");
      }
      throw new ApiError(0, "No se pudo conectar con el servidor para obtener el documento.");
    } finally {
      clearTimeout(timeoutId);
      if (options.signal) {
        options.signal.removeEventListener("abort", onExternalAbort);
      }
    }
  }

  return attempt(token, cleanClave, true);
}
