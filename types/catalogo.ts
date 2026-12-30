// ============================================================================
// Contratos oficiales alineados al Backend Django (/api/v1/catalogo/*)
// ============================================================================

export type GrupoPortalSlug =
  | "admision"
  | "grados"
  | "certificados"
  | "posgrado"
  | "administrativo";

export type TipoTramite = "PA" | "PE";

export type ModalidadAtencion = "VIRTUAL" | "PRESENCIAL" | "MIXTO";

export type SilencioAdministrativo =
  | "POSITIVO"
  | "NEGATIVO"
  | "AUTOMATICA"
  | "NO_APLICA";

export type PlazoRango = "inmediato" | "2a5" | "mayor5";

export type PagoRango = "gratuito" | "hasta_50" | "50_a_100" | "mas_100";

export type EvaluacionAlias = "inmediata" | "regular" | "positivo" | "servicio";

export interface CategoriaResumen {
  id: number;
  nombre: string;
  slug: string;
  grupo_portal: GrupoPortalSlug;
  grupo_portal_label: string;
}

export interface CategoriaConConteo extends CategoriaResumen {
  count: number;
}

export interface GrupoPortalResumen {
  slug: GrupoPortalSlug;
  nombre: string;
  count: number;
}

export interface GrupoPortalConCategorias extends GrupoPortalResumen {
  categorias: CategoriaConConteo[];
}

export interface UnidadResponsableResumen {
  id: number;
  nombre: string;
  sigla: string;
}

export interface ProcedimientoResumen {
  id: number;
  codigo: string;
  tipo: TipoTramite;
  tipo_label: string;
  denominacion: string;
  categoria: CategoriaResumen;
  unidad_responsable: UnidadResponsableResumen;
  monto_principal: number;
  es_gratuito: boolean;
  plazo_dias_habiles: number;
  canal_virtual: boolean;
  portal_tramite: boolean;
  modalidad: ModalidadAtencion;
  modalidad_label: string;
  silencio_administrativo: SilencioAdministrativo;
  silencio_administrativo_label: string;
  n_requisitos: number;
}

export interface RequisitoTUPA {
  id: number;
  orden: number;
  descripcion: string;
  es_obligatorio: boolean;
  nota_aclaratoria: string;
}

export interface SedePresentacion {
  id: number;
  nombre: string;
  unidad_presentacion: string;
  ubicacion: string;
  direccion: string;
  es_filial: boolean;
}

export interface ProcedimientoDetalle extends ProcedimientoResumen {
  descripcion: string;
  conceptos_pago: string;
  base_legal: string;
  pagina_pdf: number | null;
  requisitos: RequisitoTUPA[];
  sedes_presentacion: SedePresentacion[];
}

export interface PaginatedResponse<T> {
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface CatalogoKPIs {
  total_procedimientos: number;
  total_requisitos: number;
  canal_virtual_count: number;
  presencial_count: number;
  gratuitos_count: number;
  aprobacion_automatica_count: number;
  servicios_exclusivos_count: number;
  plazo_promedio_dias: number;
  categorias_principales: GrupoPortalConCategorias[];
  procedimientos_frecuentes: ProcedimientoResumen[];
}

export interface OpcionesFiltro {
  categorias: CategoriaConConteo[];
  grupos_portal: GrupoPortalResumen[];
  unidades_responsables: UnidadResponsableResumen[];
}

export interface CatalogoQueryParams {
  q?: string;
  categoria?: string[];
  grupo_portal?: GrupoPortalSlug[];
  tipo?: TipoTramite[];
  canal_virtual?: boolean;
  modalidad?: ModalidadAtencion[];
  plazo?: PlazoRango[];
  pago?: PagoRango[];
  gratuito?: boolean;
  silencio?: SilencioAdministrativo[];
  evaluacion?: EvaluacionAlias[];
  unidad?: number[];
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface CatalogoFiltrosState {
  q: string;
  gruposPortal: GrupoPortalSlug[];
  categorias: string[];
  tipos: TipoTramite[];
  canalVirtual: boolean | null;
  modalidades: ModalidadAtencion[];
  plazos: PlazoRango[];
  pagos: PagoRango[];
  gratuito: boolean | null;
  silencios: SilencioAdministrativo[];
  evaluaciones: EvaluacionAlias[];
  unidades: number[];
  page: number;
}

// ============================================================================
// Tipos legados mantenidos temporalmente por compatibilidad con data/mockProcedimientos.ts
// ============================================================================

/** @deprecated Usar GrupoPortalSlug */
export type CategoriaId =
  | "todas"
  | "admision"
  | "grados"
  | "certificados"
  | "administrativo";

/** @deprecated Usar ModalidadAtencion */
export type ModalidadCanal = "virtual" | "presencial" | "mixto";

/** @deprecated Usar SilencioAdministrativo */
export type CalificacionLegal = "automatica" | "negativo" | "positivo";

/** @deprecated Usar ProcedimientoResumen */
export interface ProcedimientoTUPA {
  id: string;
  codigo: string;
  categoria: CategoriaId;
  categoriaNombre: string;
  titulo: string;
  tipoTramite: TipoTramite;
  modalidad: ModalidadCanal;
  modalidadEtiqueta: string;
  badgeTipo: "virtual" | "evaluacion" | "automatica" | "mixto" | "exclusivo" | "alumno";
  oficina: string;
  descripcion?: string;
  metaInfo?: string;
  derechoPago: number;
  esTarifaPorFolio?: boolean;
  plazoDias: number;
  plazoTexto: string;
  requisitosCount: number;
  calificacion: CalificacionLegal;
  botonPrincipalTipo: "iniciar" | "generar" | "ficha" | "requisitos" | "guia" | "procedimiento";
}
