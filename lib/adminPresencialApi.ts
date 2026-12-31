import { apiRequest } from "@/lib/api";
import type { FetchOptions } from "@/lib/api";
import { getStoredAccessToken, refreshAccessToken } from "@/lib/auth";
import type { SedePresentacion } from "@/types/catalogo";
import type { ExpedientePresencialCreado } from "@/types/adminPresencial";

const DEFAULT_TIMEOUT_MS = 15000;
const UPLOAD_TIMEOUT_MS = 60000;

export async function getAdminSedes(
  options: FetchOptions = {}
): Promise<SedePresentacion[]> {
  return apiRequest<SedePresentacion[]>("/admin/sedes/", {
    ...options,
    method: "GET",
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    accessToken: getStoredAccessToken(),
    onUnauthorizedRefresh: () => refreshAccessToken(),
  });
}

export async function registrarExpedientePresencial(
  formData: FormData,
  options: FetchOptions = {}
): Promise<ExpedientePresencialCreado> {
  return apiRequest<ExpedientePresencialCreado>("/admin/expedientes/presencial/", {
    ...options,
    method: "POST",
    body: formData,
    cache: "no-store",
    timeoutMs: options.timeoutMs ?? UPLOAD_TIMEOUT_MS,
    accessToken: getStoredAccessToken(),
    onUnauthorizedRefresh: () => refreshAccessToken(),
  });
}
