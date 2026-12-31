import {
  ApiError,
  apiRequest,
  getApiBaseUrl,
  parseApiErrorPayload,
} from "@/lib/api";
import type { FetchOptions, HttpMethod } from "@/lib/api";
import { getStoredAccessToken, refreshAccessToken } from "@/lib/auth";
import type {
  AdminAuditoriaQueryParams,
  AdminCatalogoPaginatedResponse,
  AdminCatalogoQueryParams,
  AdminExpedientesQueryParams,
  AdminExportarCsvQueryParams,
  AdminProcedimientoCreatePayload,
  AdminProcedimientoDetalle,
  AdminProcedimientoUpdatePayload,
  AdminReportesQueryParams,
  AdminReportesResponse,
  AdminRequisito,
  AdminRequisitoCreatePayload,
  AdminRequisitoUpdatePayload,
  AlertasCriticasResponse,
  ArchivoDescargado,
  AuditoriaEvento,
  CalificarDocumentoPayload,
  EmitirDictamenPayload,
  ExpedienteAdminDetalle,
  ExpedienteAdminListItem,
} from "@/types/admin";
import type { PaginatedResponse, SedePresentacion } from "@/types/catalogo";
import type { DocumentoAdjunto } from "@/types/solicitudes";

const DEFAULT_TIMEOUT_MS = 15000;
const UPLOAD_TIMEOUT_MS = 60000;

function adminRequest<T>(
  path: string,
  options: FetchOptions & {
    method?: HttpMethod;
    body?: unknown;
    fallbackErrorMessage?: string;
  } = {}
): Promise<T> {
  return apiRequest<T>(path, {
    ...options,
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    accessToken: getStoredAccessToken(),
    onUnauthorizedRefresh: () => refreshAccessToken(),
  });
}

function appendMultiParam(
  search: URLSearchParams,
  key: string,
  value: string | number | readonly (string | number)[] | undefined
): void {
  if (value === undefined) return;
  if (Array.isArray(value)) {
    const cleaned = value
      .map((item) => String(item).trim())
      .filter((item) => item.length > 0);
    if (cleaned.length > 0) {
      search.set(key, cleaned.join(","));
    }
    return;
  }
  const single = String(value).trim();
  if (single.length > 0) {
    search.set(key, single);
  }
}

function buildAdminExpedientesQuery(params: AdminExpedientesQueryParams): string {
  const search = new URLSearchParams();
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  if (params.estado) search.set("estado", params.estado);
  if (typeof params.unidad === "number" && params.unidad > 0) {
    search.set("unidad", String(params.unidad));
  }
  if (params.procedimiento && params.procedimiento.trim()) {
    search.set("procedimiento", params.procedimiento.trim().toUpperCase());
  }
  if (params.canal) search.set("canal", params.canal);
  if (params.fecha_desde && params.fecha_desde.trim()) {
    search.set("fecha_desde", params.fecha_desde.trim());
  }
  if (params.fecha_hasta && params.fecha_hasta.trim()) {
    search.set("fecha_hasta", params.fecha_hasta.trim());
  }
  if (params.solo_criticos) {
    search.set("solo_criticos", "true");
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

function buildAdminCatalogoQuery(params: AdminCatalogoQueryParams): string {
  const search = new URLSearchParams();
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  appendMultiParam(search, "tipo", params.tipo);
  appendMultiParam(search, "unidad", params.unidad);
  appendMultiParam(search, "categoria", params.categoria);
  appendMultiParam(search, "silencio", params.silencio);
  appendMultiParam(search, "modalidad", params.modalidad);
  if (typeof params.canal_virtual === "boolean") {
    search.set("canal_virtual", String(params.canal_virtual));
  }
  if (typeof params.gratuito === "boolean") {
    search.set("gratuito", String(params.gratuito));
  }
  if (typeof params.activo === "boolean") {
    search.set("activo", String(params.activo));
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

function buildAdminReportesQuery(params: AdminExportarCsvQueryParams): string {
  const search = new URLSearchParams();
  if (params.fecha_desde && params.fecha_desde.trim()) {
    search.set("fecha_desde", params.fecha_desde.trim());
  }
  if (params.fecha_hasta && params.fecha_hasta.trim()) {
    search.set("fecha_hasta", params.fecha_hasta.trim());
  }
  if (typeof params.unidad === "number" && params.unidad > 0) {
    search.set("unidad", String(params.unidad));
  }
  if (params.estado) search.set("estado", params.estado);
  if (params.canal) search.set("canal", params.canal);
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

function buildAdminAuditoriaQuery(params: AdminAuditoriaQueryParams): string {
  const search = new URLSearchParams();
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  if (params.numero_expediente && params.numero_expediente.trim()) {
    search.set("numero_expediente", params.numero_expediente.trim().toUpperCase());
  }
  if (params.estado_resultante) {
    search.set("estado_resultante", params.estado_resultante);
  }
  if (typeof params.unidad === "number" && params.unidad > 0) {
    search.set("unidad", String(params.unidad));
  }
  if (params.fecha_desde && params.fecha_desde.trim()) {
    search.set("fecha_desde", params.fecha_desde.trim());
  }
  if (params.fecha_hasta && params.fecha_hasta.trim()) {
    search.set("fecha_hasta", params.fecha_hasta.trim());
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

async function downloadAdminBlob(
  path: string,
  fallbackFilename: string,
  fallbackContentType: string,
  acceptHeader: string,
  options: FetchOptions = {}
): Promise<ArchivoDescargado> {
  const initialToken = getStoredAccessToken();
  const url = `${getApiBaseUrl()}${path}`;

  async function attempt(
    token: string | null,
    allowRefresh: boolean
  ): Promise<ArchivoDescargado> {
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

    const headers: Record<string, string> = { Accept: acceptHeader };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    try {
      const response = await fetch(url, {
        method: "GET",
        headers,
        cache: "no-store",
        signal: controller.signal,
      });

      if (response.status === 401 && token && allowRefresh) {
        const refreshed = await refreshAccessToken();
        if (refreshed) {
          return attempt(refreshed, false);
        }
      }

      if (!response.ok) {
        let parsedBody: unknown = null;
        try {
          parsedBody = await response.json();
        } catch {
          // Respuesta de error sin JSON
        }
        const { detail, fieldErrors } = parseApiErrorPayload(
          response.status,
          parsedBody,
          "No se pudo completar la descarga solicitada."
        );
        throw new ApiError(response.status, detail, detail, fieldErrors);
      }

      const rawBlob = await response.blob();
      const filename = extractFilenameFromHeader(
        response.headers.get("Content-Disposition"),
        fallbackFilename
      );
      const rawType = (
        response.headers.get("Content-Type") ||
        rawBlob.type ||
        fallbackContentType
      ).trim();
      const contentType = rawType || fallbackContentType;
      const typedBlob =
        rawBlob.type === contentType
          ? rawBlob
          : new Blob([rawBlob], { type: contentType });

      return { blob: typedBlob, contentType, filename };
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof DOMException && error.name === "AbortError") {
        if (options.signal?.aborted) throw error;
        throw new ApiError(408, "La descarga excedió el tiempo de espera.");
      }
      throw new ApiError(0, "No se pudo conectar con el servidor para realizar la descarga.");
    } finally {
      clearTimeout(timeoutId);
      if (options.signal) {
        options.signal.removeEventListener("abort", onExternalAbort);
      }
    }
  }

  return attempt(initialToken, true);
}

export function triggerBrowserDownload(archivo: ArchivoDescargado): void {
  if (typeof window === "undefined") return;
  const objectUrl = URL.createObjectURL(archivo.blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = archivo.filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

// ============================================================================
// 1. Bandeja Operativa, Alertas Críticas, Sedes y Registro Presencial (S4-01)
// ============================================================================

export async function getAdminExpedientes(
  params: AdminExpedientesQueryParams = {},
  options: FetchOptions = {}
): Promise<PaginatedResponse<ExpedienteAdminListItem>> {
  const qs = buildAdminExpedientesQuery(params);
  return adminRequest<PaginatedResponse<ExpedienteAdminListItem>>(
    `/admin/expedientes/${qs}`,
    {
      ...options,
      method: "GET",
      fallbackErrorMessage: "No se pudo cargar la bandeja de expedientes.",
    }
  );
}

export async function getAlertasCriticas(
  options: FetchOptions = {}
): Promise<AlertasCriticasResponse> {
  return adminRequest<AlertasCriticasResponse>("/admin/alertas-criticas/", {
    ...options,
    method: "GET",
    fallbackErrorMessage: "No se pudieron consultar las alertas críticas de plazo.",
  });
}

export async function getAdminSedes(
  options: FetchOptions = {}
): Promise<SedePresentacion[]> {
  return adminRequest<SedePresentacion[]>("/admin/sedes/", {
    ...options,
    method: "GET",
    fallbackErrorMessage: "No se pudo cargar el listado de sedes y filiales.",
  });
}

export async function registrarExpedientePresencial(
  formData: FormData,
  options: FetchOptions = {}
): Promise<ExpedienteAdminDetalle> {
  return adminRequest<ExpedienteAdminDetalle>("/admin/expedientes/presencial/", {
    ...options,
    method: "POST",
    body: formData,
    timeoutMs: options.timeoutMs ?? UPLOAD_TIMEOUT_MS,
    fallbackErrorMessage: "No se pudo registrar la solicitud presencial.",
  });
}

// ============================================================================
// 2. Calificación Documental, Dictamen 48h y ZIP Foliado (S4-02)
// ============================================================================

export async function calificarDocumento(
  codigo: string,
  docId: number,
  payload: CalificarDocumentoPayload,
  options: FetchOptions = {}
): Promise<DocumentoAdjunto> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  return adminRequest<DocumentoAdjunto>(
    `/admin/expedientes/${cleanCodigo}/documentos/${docId}/calificar/`,
    {
      ...options,
      method: "PATCH",
      body: payload,
      fallbackErrorMessage: "No se pudo guardar la calificación del documento.",
    }
  );
}

export async function marcarTodosConformes(
  codigo: string,
  options: FetchOptions = {}
): Promise<ExpedienteAdminDetalle> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  return adminRequest<ExpedienteAdminDetalle>(
    `/admin/expedientes/${cleanCodigo}/marcar-conformes/`,
    {
      ...options,
      method: "POST",
      fallbackErrorMessage: "No se pudieron marcar los documentos como conformes.",
    }
  );
}

export async function restablecerCalificacion(
  codigo: string,
  options: FetchOptions = {}
): Promise<ExpedienteAdminDetalle> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  return adminRequest<ExpedienteAdminDetalle>(
    `/admin/expedientes/${cleanCodigo}/restablecer-calificacion/`,
    {
      ...options,
      method: "POST",
      fallbackErrorMessage: "No se pudo restablecer la calificación del checklist.",
    }
  );
}

export async function emitirDictamen(
  codigo: string,
  payload: EmitirDictamenPayload,
  options: FetchOptions = {}
): Promise<ExpedienteAdminDetalle> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  return adminRequest<ExpedienteAdminDetalle>(
    `/admin/expedientes/${cleanCodigo}/dictamen/`,
    {
      ...options,
      method: "POST",
      body: payload,
      fallbackErrorMessage: "No se pudo emitir el dictamen del expediente.",
    }
  );
}

export async function descargarExpedienteZip(
  codigo: string,
  options: FetchOptions = {}
): Promise<ArchivoDescargado> {
  const cleanRaw = codigo.trim().toUpperCase();
  const cleanCodigo = encodeURIComponent(cleanRaw);
  return downloadAdminBlob(
    `/admin/expedientes/${cleanCodigo}/descargar-zip/`,
    `${cleanRaw}_foliado.zip`,
    "application/zip",
    "application/zip, application/octet-stream, application/json",
    options
  );
}

// ============================================================================
// 3. Gestión Normativa del Catálogo TUPA (S4-03)
// ============================================================================

export async function getAdminCatalogo(
  params: AdminCatalogoQueryParams = {},
  options: FetchOptions = {}
): Promise<AdminCatalogoPaginatedResponse> {
  const qs = buildAdminCatalogoQuery(params);
  return adminRequest<AdminCatalogoPaginatedResponse>(
    `/admin/catalogo/procedimientos/${qs}`,
    {
      ...options,
      method: "GET",
      fallbackErrorMessage: "No se pudo cargar el catálogo administrativo TUPA.",
    }
  );
}

export async function getProcedimientoAdmin(
  codigo: string,
  options: FetchOptions = {}
): Promise<AdminProcedimientoDetalle> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  return adminRequest<AdminProcedimientoDetalle>(
    `/admin/catalogo/procedimientos/${cleanCodigo}/`,
    {
      ...options,
      method: "GET",
      fallbackErrorMessage: "No se pudo cargar el detalle del procedimiento.",
    }
  );
}

export async function crearProcedimientoAdmin(
  payload: AdminProcedimientoCreatePayload,
  options: FetchOptions = {}
): Promise<AdminProcedimientoDetalle> {
  return adminRequest<AdminProcedimientoDetalle>(
    "/admin/catalogo/procedimientos/",
    {
      ...options,
      method: "POST",
      body: payload,
      fallbackErrorMessage: "No se pudo crear el procedimiento TUPA.",
    }
  );
}

export async function actualizarProcedimientoAdmin(
  codigo: string,
  payload: AdminProcedimientoUpdatePayload,
  options: FetchOptions = {}
): Promise<AdminProcedimientoDetalle> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  return adminRequest<AdminProcedimientoDetalle>(
    `/admin/catalogo/procedimientos/${cleanCodigo}/`,
    {
      ...options,
      method: "PATCH",
      body: payload,
      fallbackErrorMessage: "No se pudo actualizar el procedimiento TUPA.",
    }
  );
}

export async function getRequisitosAdmin(
  codigo: string,
  options: FetchOptions = {}
): Promise<AdminRequisito[]> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  return adminRequest<AdminRequisito[]>(
    `/admin/catalogo/procedimientos/${cleanCodigo}/requisitos/`,
    {
      ...options,
      method: "GET",
      fallbackErrorMessage: "No se pudieron cargar los requisitos del procedimiento.",
    }
  );
}

export async function crearRequisitoAdmin(
  codigo: string,
  payload: AdminRequisitoCreatePayload,
  options: FetchOptions = {}
): Promise<AdminRequisito> {
  const cleanCodigo = encodeURIComponent(codigo.trim().toUpperCase());
  return adminRequest<AdminRequisito>(
    `/admin/catalogo/procedimientos/${cleanCodigo}/requisitos/`,
    {
      ...options,
      method: "POST",
      body: payload,
      fallbackErrorMessage: "No se pudo agregar el requisito.",
    }
  );
}

export async function actualizarRequisitoAdmin(
  requisitoId: number,
  payload: AdminRequisitoUpdatePayload,
  options: FetchOptions = {}
): Promise<AdminRequisito> {
  return adminRequest<AdminRequisito>(
    `/admin/catalogo/requisitos/${requisitoId}/`,
    {
      ...options,
      method: "PATCH",
      body: payload,
      fallbackErrorMessage: "No se pudo actualizar el requisito.",
    }
  );
}

export async function eliminarRequisitoAdmin(
  requisitoId: number,
  options: FetchOptions = {}
): Promise<void> {
  await adminRequest<void>(`/admin/catalogo/requisitos/${requisitoId}/`, {
    ...options,
    method: "DELETE",
    fallbackErrorMessage: "No se pudo eliminar el requisito.",
  });
}

// ============================================================================
// 4. Reportes/KPIs Reales, Bitácora de Auditoría y Exportación CSV (S4-04)
// ============================================================================

export async function getAdminReportes(
  params: AdminReportesQueryParams = {},
  options: FetchOptions = {}
): Promise<AdminReportesResponse> {
  const qs = buildAdminReportesQuery(params);
  return adminRequest<AdminReportesResponse>(`/admin/reportes/${qs}`, {
    ...options,
    method: "GET",
    fallbackErrorMessage: "No se pudieron cargar los reportes y métricas operativas.",
  });
}

export async function getAdminAuditoria(
  params: AdminAuditoriaQueryParams = {},
  options: FetchOptions = {}
): Promise<PaginatedResponse<AuditoriaEvento>> {
  const qs = buildAdminAuditoriaQuery(params);
  return adminRequest<PaginatedResponse<AuditoriaEvento>>(
    `/admin/auditoria/${qs}`,
    {
      ...options,
      method: "GET",
      fallbackErrorMessage: "No se pudo cargar el historial de auditoría.",
    }
  );
}

export async function descargarReporteCsv(
  params: AdminExportarCsvQueryParams = {},
  options: FetchOptions = {}
): Promise<ArchivoDescargado> {
  const qs = buildAdminReportesQuery(params);
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return downloadAdminBlob(
    `/admin/reportes/exportar-csv/${qs}`,
    `reporte-tupa-${today}.csv`,
    "text/csv; charset=utf-8",
    "text/csv, application/json",
    options
  );
}
