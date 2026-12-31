// ============================================================================
// Contratos TypeScript estrictos del Backoffice Administrativo (/api/v1/admin/*)
// Alineados al Backend Django Sprint 4 (S4-01, S4-02, S4-03, S4-04) — 0 `any`
// ============================================================================

import type { RolUsuario } from "@/types/auth";
import type {
  ModalidadAtencion,
  PaginatedResponse,
  ProcedimientoDetalle,
  ProcedimientoResumen,
  SedePresentacion,
  SilencioAdministrativo,
  TipoTramite,
  UnidadResponsableResumen,
} from "@/types/catalogo";
import type {
  CanalIngreso,
  DocumentoDescargado,
  EstadoDocumento,
  EstadoExpediente,
  ExpedienteDetalle,
} from "@/types/solicitudes";

export type NivelUrgenciaPlazo = "NORMAL" | "CRITICO" | "HOY" | "VENCIDO";

export type AccionDictamen = "APROBAR" | "OBSERVAR" | "RECHAZAR";

export type ArchivoDescargado = DocumentoDescargado;

// ----------------------------------------------------------------------------
// 1. Bandeja Operativa, Alertas Críticas de Silencio Positivo y Presencial
// ----------------------------------------------------------------------------

export interface ProcedimientoAdminResumen {
  codigo: string;
  denominacion: string;
  tipo: TipoTramite;
  plazo_dias_habiles: number;
  silencio_administrativo: SilencioAdministrativo;
  silencio_administrativo_label: string;
  modalidad: ModalidadAtencion;
  modalidad_label: string;
}

export interface ExpedienteAdminListItem {
  numero_expediente: string;
  procedimiento: ProcedimientoAdminResumen;
  canal_ingreso: CanalIngreso;
  sede_recepcion: SedePresentacion | null;
  dni_administrado: string;
  nombre_administrado: string;
  correo_administrado: string;
  telefono_administrado: string;
  unidad_actual: UnidadResponsableResumen | null;
  estado: EstadoExpediente;
  estado_label: string;
  fecha_ingreso: string;
  fecha_limite_legal: string | null;
  fecha_limite_subsanacion: string | null;
  fecha_resolucion: string | null;
  total_folios: number;
  monto_pagado: string;
  plazo_dias_habiles: number;
  dias_transcurridos: number;
  dias_restantes: number | null;
  porcentaje_plazo: number;
  es_alerta_critica: boolean;
  nivel_urgencia: NivelUrgenciaPlazo;
  motivo_alerta: string;
  requiere_subsanacion: boolean;
}

export interface AdminExpedientesQueryParams {
  q?: string;
  estado?: EstadoExpediente | "";
  unidad?: number | null;
  procedimiento?: string;
  canal?: CanalIngreso | "";
  fecha_desde?: string;
  fecha_hasta?: string;
  solo_criticos?: boolean;
  page?: number;
  page_size?: number;
}

export interface AlertasCriticasResponse {
  count: number;
  proximo_vencimiento: string | null;
  results: ExpedienteAdminListItem[];
}

export interface ExpedienteAdminDetalle extends ExpedienteDetalle {
  dictamen_tecnico?: string;
  sede_recepcion?: SedePresentacion | null;
}

// ----------------------------------------------------------------------------
// 2. Calificación Documental y Dictamen Final (SLA 48h)
// ----------------------------------------------------------------------------

export interface CalificarDocumentoPayload {
  estado_calificacion: EstadoDocumento;
  observacion_evaluador?: string;
}

export interface EmitirDictamenPayload {
  accion: AccionDictamen;
  comentario?: string;
}

// ----------------------------------------------------------------------------
// 3. Gestión Normativa del Catálogo TUPA (/api/v1/admin/catalogo/*)
// ----------------------------------------------------------------------------

export interface AdminCatalogoKPIs {
  total: number;
  activos: number;
  canal_virtual: number;
  presenciales: number;
  gratuitos: number;
  en_borrador: number;
}

export interface AdminRequisito {
  id: number;
  procedimiento_codigo: string;
  orden: number;
  descripcion: string;
  es_obligatorio: boolean;
  nota_aclaratoria: string;
  creado_en: string;
  actualizado_en: string;
}

export interface AdminProcedimientoListItem extends ProcedimientoResumen {
  activo: boolean;
  creado_en: string;
  actualizado_en: string;
}

export interface AdminProcedimientoDetalle
  extends Omit<ProcedimientoDetalle, "requisitos"> {
  requisitos: AdminRequisito[];
  activo: boolean;
  creado_en: string;
  actualizado_en: string;
}

export interface AdminCatalogoPaginatedResponse
  extends PaginatedResponse<AdminProcedimientoListItem> {
  kpis: AdminCatalogoKPIs;
}

export interface AdminCatalogoQueryParams {
  q?: string;
  tipo?: TipoTramite | TipoTramite[];
  unidad?: number | number[];
  categoria?: string | string[];
  silencio?: SilencioAdministrativo | SilencioAdministrativo[];
  modalidad?: ModalidadAtencion | ModalidadAtencion[];
  canal_virtual?: boolean | null;
  gratuito?: boolean | null;
  activo?: boolean | null;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface AdminProcedimientoCreatePayload {
  codigo: string;
  tipo?: TipoTramite;
  categoria: number;
  unidad_responsable: number;
  denominacion: string;
  descripcion?: string;
  monto_principal?: number | string;
  es_gratuito?: boolean;
  conceptos_pago?: string;
  plazo_dias_habiles?: number;
  silencio_administrativo?: SilencioAdministrativo;
  canal_virtual?: boolean;
  portal_tramite?: boolean;
  modalidad?: ModalidadAtencion;
  sedes_presentacion?: number[];
  pagina_pdf?: number | null;
  base_legal?: string;
  activo?: boolean;
}

export type AdminProcedimientoUpdatePayload = Partial<
  Omit<AdminProcedimientoCreatePayload, "codigo">
>;

export interface AdminRequisitoCreatePayload {
  orden?: number | null;
  descripcion: string;
  es_obligatorio?: boolean;
  nota_aclaratoria?: string;
}

export interface AdminRequisitoUpdatePayload {
  orden?: number;
  descripcion?: string;
  es_obligatorio?: boolean;
  nota_aclaratoria?: string;
}

// ----------------------------------------------------------------------------
// 4. Reportes/KPIs Reales, Bitácora de Auditoría y Exportación CSV
// ----------------------------------------------------------------------------

export interface AdminReportesQueryParams {
  fecha_desde?: string;
  fecha_hasta?: string;
  unidad?: number | null;
}

export interface AdminExportarCsvQueryParams extends AdminReportesQueryParams {
  estado?: EstadoExpediente | "";
  canal?: CanalIngreso | "";
}

export interface AdminReportesKPIs {
  pendientes_admision: number;
  pendientes_virtuales: number;
  en_calificacion: number;
  observados: number;
  verificados_aprobados: number;
  rechazados: number;
  por_vencer_24h: number;
  alertas_silencio_positivo: number;
  total_expedientes: number;
  resueltos_total: number;
  resueltos_a_tiempo: number;
  eficiencia_a_tiempo_pct: number;
}

export interface DistribucionDependenciaItem {
  unidad_id: number | null;
  nombre: string;
  sigla: string;
  cantidad: number;
  porcentaje: number;
}

export interface ResumenCanales {
  virtual: number;
  presencial: number;
  virtual_pct: number;
  presencial_pct: number;
}

export interface OperadorAuditoria {
  id: number;
  username: string;
  nombre_completo: string;
  rol: RolUsuario | "PERSONAL";
  rol_label: string;
}

export interface AuditoriaEvento {
  id: number;
  expediente_numero: string;
  procedimiento_codigo: string;
  procedimiento_denominacion: string;
  unidad_nombre: string;
  unidad_sigla: string;
  etapa: number;
  estado_resultante: EstadoExpediente;
  estado_resultante_label: string;
  titulo: string;
  descripcion: string;
  operador_nombre: string;
  operador_rol: RolUsuario | "PERSONAL" | "SISTEMA";
  operador: OperadorAuditoria | null;
  creado_en: string;
}

export interface AdminReportesFiltrosAplicados {
  fecha_desde: string | null;
  fecha_hasta: string | null;
  unidad: number | null;
}

export interface AdminReportesResponse {
  filtros_aplicados: AdminReportesFiltrosAplicados;
  kpis: AdminReportesKPIs;
  distribucion_dependencias: DistribucionDependenciaItem[];
  resumen_canales: ResumenCanales;
  ultimos_movimientos: AuditoriaEvento[];
}

export interface AdminAuditoriaQueryParams {
  q?: string;
  numero_expediente?: string;
  estado_resultante?: EstadoExpediente | "";
  unidad?: number | null;
  fecha_desde?: string;
  fecha_hasta?: string;
  page?: number;
  page_size?: number;
}
