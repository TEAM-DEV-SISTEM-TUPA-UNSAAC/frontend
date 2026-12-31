import type {
  ModalidadAtencion,
  PaginatedResponse,
  ProcedimientoDetalle,
  ProcedimientoResumen,
  RequisitoTUPA,
  SilencioAdministrativo,
  TipoTramite,
} from "@/types/catalogo";

export interface AdminCatalogoKPIs {
  total: number;
  activos: number;
  canal_virtual: number;
  presenciales: number;
  gratuitos: number;
  en_borrador: number;
}

export interface AdminRequisito extends RequisitoTUPA {
  procedimiento_codigo: string;
  creado_en: string;
  actualizado_en: string;
}

export interface AdminProcedimientoResumen extends ProcedimientoResumen {
  activo: boolean;
  creado_en: string;
  actualizado_en: string;
}

export interface AdminProcedimientoDetalle
  extends Omit<ProcedimientoDetalle, "requisitos"> {
  activo: boolean;
  creado_en: string;
  actualizado_en: string;
  requisitos: AdminRequisito[];
}

export interface AdminProcedimientosPaginados
  extends PaginatedResponse<AdminProcedimientoResumen> {
  kpis: AdminCatalogoKPIs;
}

export interface AdminCatalogoQueryParams {
  q?: string;
  tipo?: TipoTramite | "";
  unidad?: number | "";
  silencio?: SilencioAdministrativo | "";
  canal_virtual?: boolean | null;
  activo?: boolean | null;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface CrearProcedimientoPayload {
  codigo: string;
  tipo: TipoTramite;
  categoria: number;
  unidad_responsable: number;
  denominacion: string;
  descripcion: string;
  monto_principal: string;
  es_gratuito: boolean;
  conceptos_pago: string;
  plazo_dias_habiles: number;
  silencio_administrativo: SilencioAdministrativo;
  canal_virtual: boolean;
  modalidad: ModalidadAtencion;
  base_legal: string;
  activo: boolean;
}

export type ActualizarProcedimientoPayload = Partial<
  Omit<CrearProcedimientoPayload, "codigo">
>;

export interface CrearRequisitoPayload {
  orden?: number | null;
  descripcion: string;
  es_obligatorio: boolean;
  nota_aclaratoria: string;
}

export type ActualizarRequisitoPayload = Partial<CrearRequisitoPayload>;
