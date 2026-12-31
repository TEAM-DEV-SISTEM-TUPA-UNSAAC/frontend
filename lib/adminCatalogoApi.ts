import { apiRequest } from "@/lib/api";
import type { FetchOptions } from "@/lib/api";
import { getStoredAccessToken, refreshAccessToken } from "@/lib/auth";
import type {
  ActualizarProcedimientoPayload,
  ActualizarRequisitoPayload,
  AdminCatalogoQueryParams,
  AdminProcedimientoDetalle,
  AdminProcedimientosPaginados,
  AdminRequisito,
  CrearProcedimientoPayload,
  CrearRequisitoPayload,
} from "@/types/adminCatalogo";

const DEFAULT_TIMEOUT_MS = 15000;

function buildAdminCatalogoQuery(params: AdminCatalogoQueryParams): string {
  const search = new URLSearchParams();
  if (params.q && params.q.trim()) search.set("q", params.q.trim());
  if (params.tipo) search.set("tipo", params.tipo);
  if (typeof params.unidad === "number" && params.unidad > 0) {
    search.set("unidad", String(params.unidad));
  }
  if (params.silencio) search.set("silencio", params.silencio);
  if (typeof params.canal_virtual === "boolean") {
    search.set("canal_virtual", String(params.canal_virtual));
  }
  if (typeof params.activo === "boolean") {
    search.set("activo", String(params.activo));
  }
  if (params.ordering && params.ordering.trim()) {
    search.set("ordering", params.ordering.trim());
  }
  if (params.page && params.page > 0) search.set("page", String(params.page));
  if (params.page_size && params.page_size > 0) {
    search.set("page_size", String(params.page_size));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function getAdminProcedimientos(
  params: AdminCatalogoQueryParams = {},
  options: FetchOptions = {}
): Promise<AdminProcedimientosPaginados> {
  const query = buildAdminCatalogoQuery(params);
  return apiRequest<AdminProcedimientosPaginados>(
    `/admin/catalogo/procedimientos/${query}`,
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

export async function getAdminProcedimientoByCodigo(
  codigo: string,
  options: FetchOptions = {}
): Promise<AdminProcedimientoDetalle> {
  const clean = encodeURIComponent(codigo.trim().toUpperCase());
  return apiRequest<AdminProcedimientoDetalle>(
    `/admin/catalogo/procedimientos/${clean}/`,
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

export async function crearAdminProcedimiento(
  payload: CrearProcedimientoPayload,
  options: FetchOptions = {}
): Promise<AdminProcedimientoDetalle> {
  return apiRequest<AdminProcedimientoDetalle>("/admin/catalogo/procedimientos/", {
    ...options,
    method: "POST",
    body: payload,
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    accessToken: getStoredAccessToken(),
    onUnauthorizedRefresh: () => refreshAccessToken(),
  });
}

export async function actualizarAdminProcedimiento(
  codigo: string,
  payload: ActualizarProcedimientoPayload,
  options: FetchOptions = {}
): Promise<AdminProcedimientoDetalle> {
  const clean = encodeURIComponent(codigo.trim().toUpperCase());
  return apiRequest<AdminProcedimientoDetalle>(
    `/admin/catalogo/procedimientos/${clean}/`,
    {
      ...options,
      method: "PATCH",
      body: payload,
      cache: "no-store",
      timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      accessToken: getStoredAccessToken(),
      onUnauthorizedRefresh: () => refreshAccessToken(),
    }
  );
}

export async function crearAdminRequisito(
  codigoProcedimiento: string,
  payload: CrearRequisitoPayload,
  options: FetchOptions = {}
): Promise<AdminRequisito> {
  const clean = encodeURIComponent(codigoProcedimiento.trim().toUpperCase());
  return apiRequest<AdminRequisito>(
    `/admin/catalogo/procedimientos/${clean}/requisitos/`,
    {
      ...options,
      method: "POST",
      body: payload,
      cache: "no-store",
      timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
      accessToken: getStoredAccessToken(),
      onUnauthorizedRefresh: () => refreshAccessToken(),
    }
  );
}

export async function actualizarAdminRequisito(
  requisitoId: number,
  payload: ActualizarRequisitoPayload,
  options: FetchOptions = {}
): Promise<AdminRequisito> {
  return apiRequest<AdminRequisito>(`/admin/catalogo/requisitos/${requisitoId}/`, {
    ...options,
    method: "PATCH",
    body: payload,
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    accessToken: getStoredAccessToken(),
    onUnauthorizedRefresh: () => refreshAccessToken(),
  });
}

export async function eliminarAdminRequisito(
  requisitoId: number,
  options: FetchOptions = {}
): Promise<void> {
  return apiRequest<void>(`/admin/catalogo/requisitos/${requisitoId}/`, {
    ...options,
    method: "DELETE",
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    accessToken: getStoredAccessToken(),
    onUnauthorizedRefresh: () => refreshAccessToken(),
  });
}
