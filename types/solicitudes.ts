// ============================================================================
// Contratos TypeScript alineados al Backend Django (/api/v1/solicitudes/*)
// ============================================================================

import type { UnidadResponsableResumen } from "@/types/catalogo";

export type EstadoExpediente =
  | "REGISTRADO"
  | "EN_CALIFICACION"
  | "OBSERVADO"
  | "SUBSANADO"
  | "APROBADO"
  | "RECHAZADO";

export type EstadoDocumento =
  | "PENDIENTE"
  | "CONFORME"
  | "OBSERVADO"
  | "NO_CUMPLE";

export type TipoAdjunto = "REQUISITO" | "VOUCHER" | "ANEXO";

export type CanalIngreso = "VIRTUAL" | "PRESENCIAL";

export type EstadoEtapaTimeline = "COMPLETADA" | "ACTUAL" | "PENDIENTE";

export interface ProcedimientoExpediente {
  codigo: string;
  denominacion: string;
}

export interface DocumentoAdjunto {
  id: number;
  requisito_id: number | null;
  tipo_adjunto: TipoAdjunto;
  nombre_original: string;
  tamano_bytes: number;
  folio_inicio: number | null;
  folio_fin: number | null;
  rango_folios: string;
  estado_calificacion: EstadoDocumento;
  observacion_evaluador: string;
  version: number;
  url_descarga: string | null;
}

export interface DocumentoFoliadoPublico {
  id: number;
  requisito_id: number | null;
  tipo_adjunto: TipoAdjunto;
  nombre_original: string;
  tamano_bytes: number;
  folio_inicio: number | null;
  folio_fin: number | null;
  rango_folios: string;
  estado_calificacion: EstadoDocumento;
  url_descarga: string | null;
}

export interface EventoTrazabilidad {
  id: number;
  etapa: number;
  estado_resultante: EstadoExpediente;
  titulo: string;
  descripcion: string;
  creado_en: string;
}

export interface EtapaTimeline {
  etapa: number;
  titulo: string;
  estado: EstadoEtapaTimeline;
  fecha: string | null;
}

export interface ExpedienteResumen {
  numero_expediente: string;
  procedimiento: ProcedimientoExpediente;
  estado: EstadoExpediente;
  fecha_ingreso: string;
  fecha_limite_legal: string | null;
  fecha_resolucion: string | null;
  plazo_dias_habiles: number;
  dias_transcurridos: number;
  requiere_subsanacion: boolean;
  fecha_limite_subsanacion: string | null;
  resumen_observacion: string;
}

export interface ExpedienteDetalle extends ExpedienteResumen {
  clave_seguridad: string | null;
  canal_ingreso: CanalIngreso;
  dni_administrado: string;
  nombre_administrado: string;
  correo_administrado: string;
  telefono_administrado: string;
  carrera_destino: string;
  monto_pagado: string | null;
  numero_operacion_pago: string;
  fecha_pago: string | null;
  voucher_verificado: boolean;
  observaciones_solicitante: string;
  aclaracion_ciudadano: string;
  unidad_actual: UnidadResponsableResumen | null;
  total_folios: number;
  etapa_actual: number;
  documentos: DocumentoAdjunto[];
  trazabilidad: EventoTrazabilidad[];
}

export interface ConsultaRapidaPayload {
  numero_expediente: string;
  clave_seguridad: string;
}

export interface ConsultaRapidaSeguimiento {
  numero_expediente: string;
  procedimiento: ProcedimientoExpediente;
  estado: EstadoExpediente;
  fecha_ingreso: string;
  fecha_resolucion: string | null;
  plazo_dias_habiles: number;
  dias_transcurridos: number;
  fecha_limite_legal: string | null;
  unidad_actual: UnidadResponsableResumen | null;
  etapa_actual: number;
  total_folios: number;
  documentos: DocumentoFoliadoPublico[];
  timeline: EtapaTimeline[];
}

export interface MisSolicitudesQueryParams {
  grupo?: "en_curso" | "historial";
  estado?: EstadoExpediente;
  page?: number;
  page_size?: number;
}

export interface DocumentoDescargado {
  blob: Blob;
  contentType: string;
  filename: string;
}
