import { ApiError, apiRequest, getApiBaseUrl } from "@/lib/api";
import type { FetchOptions } from "@/lib/api";
import { getStoredAccessToken, refreshAccessToken } from "@/lib/auth";
import type { ReniecSimuladoResponse } from "@/types/auth";
import type { PaginatedResponse } from "@/types/catalogo";
import type {
  ConsultaRapidaPayload,
  ConsultaRapidaSeguimiento,
  DocumentoDescargado,
  ExpedienteDetalle,
  ExpedienteResumen,
  MisSolicitudesQueryParams,
} from "@/types/solicitudes";

export { getStoredAccessToken };

const DEFAULT_TIMEOUT_MS = 15000;
const UPLOAD_TIMEOUT_MS = 60000;

export type RequestOptions = FetchOptions;
export type MisSolicitudesParams = MisSolicitudesQueryParams;

export async function consultarReniec(
  dni: string,
  options: RequestOptions = {}
): Promise<ReniecSimuladoResponse> {
  const cleanDni = encodeURIComponent(dni.trim());
  return apiRequest<ReniecSimuladoResponse>(`/identidad/reniec/${cleanDni}/`, {
    ...options,
    method: "GET",
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    accessToken: getStoredAccessToken(),
    onUnauthorizedRefresh: () => refreshAccessToken(),
  });
}

export async function crearSolicitudVirtual(
  formData: FormData,
  options: RequestOptions = {}
): Promise<ExpedienteDetalle> {
  return apiRequest<ExpedienteDetalle>("/solicitudes/", {
    ...options,
    method: "POST",
    body: formData,
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? UPLOAD_TIMEOUT_MS,
    accessToken: getStoredAccessToken(),
    onUnauthorizedRefresh: () => refreshAccessToken(),
  });
}

export async function getMisSolicitudes(
  params: MisSolicitudesQueryParams = {},
  options: RequestOptions = {}
): Promise<PaginatedResponse<ExpedienteResumen>> {
  const search = new URLSearchParams();
  if (params.grupo) search.set("grupo", params.grupo);
  if (params.estado) search.set("estado", params.estado);
  if (params.page && params.page > 0) search.set("page", String(params.page));
  if (params.page_size && params.page_size > 0) {
    search.set("page_size", String(params.page_size));
  }
  const qs = search.toString();

  return apiRequest<PaginatedResponse<ExpedienteResumen>>(
    `/mis-solicitudes/${qs ? `?${qs}` : ""}`,
    {
      ...options,
      method: "GET",
      cache: "no-store",
      timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      accessToken: getStoredAccessToken(),
      onUnauthorizedRefresh: () => refreshAccessToken(),
    }
  );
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
      return await apiRequest<ExpedienteDetalle>(`/solicitudes/${cleanCodigo}/`, {
        ...options,
        method: "GET",
        cache: "no-store",
        timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
        accessToken: token,
        onUnauthorizedRefresh: () => refreshAccessToken(),
        fallbackErrorMessage:
          "No se encontró el expediente o no tienes permisos para consultarlo.",
      });
    } catch (error) {
      if (
        cleanClave &&
        error instanceof ApiError &&
        (error.status === 401 || error.status === 403)
      ) {
        return apiRequest<ExpedienteDetalle>(
          `/solicitudes/${cleanCodigo}/?clave=${encodeURIComponent(cleanClave)}`,
          {
            ...options,
            method: "GET",
            cache: "no-store",
            timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
            accessToken: null,
            fallbackErrorMessage:
              "No se encontró el expediente o la clave de seguridad no es válida.",
          }
        );
      }
      throw error;
    }
  }

  const query = cleanClave ? `?clave=${encodeURIComponent(cleanClave)}` : "";
  return apiRequest<ExpedienteDetalle>(`/solicitudes/${cleanCodigo}/${query}`, {
    ...options,
    method: "GET",
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    accessToken: null,
    fallbackErrorMessage: cleanClave
      ? "No se encontró el expediente o la clave de seguridad no es válida."
      : "Debes iniciar sesión o ingresar tu clave de seguridad para acceder a este expediente.",
  });
}

export async function consultaRapidaExpediente(
  payload: ConsultaRapidaPayload,
  options: RequestOptions = {}
): Promise<ConsultaRapidaSeguimiento> {
  return apiRequest<ConsultaRapidaSeguimiento>("/solicitudes/consulta-rapida/", {
    ...options,
    method: "POST",
    body: payload,
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    accessToken: null,
    fallbackErrorMessage: "El número de expediente o la clave de seguridad no son válidos.",
  });
}

export async function subsanarExpediente(
  codigo: string,
  formData: FormData,
  options: RequestOptions = {}
): Promise<ExpedienteDetalle> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  return apiRequest<ExpedienteDetalle>(`/solicitudes/${cleanCodigo}/subsanar/`, {
    ...options,
    method: "POST",
    body: formData,
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? UPLOAD_TIMEOUT_MS,
    accessToken: getStoredAccessToken(),
    onUnauthorizedRefresh: () => refreshAccessToken(),
  });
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
        const refreshed = await refreshAccessToken();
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
