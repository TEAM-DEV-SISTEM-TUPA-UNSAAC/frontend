// ============================================================================
// Contratos TypeScript alineados al Backend Django (/api/v1/auth/* y /identidad/*)
// ============================================================================

import type { UnidadResponsableResumen } from "@/types/catalogo";

export type RolUsuario = "CIUDADANO" | "OPERADOR" | "EVALUADOR" | "ADMIN";

export type TipoDocumentoIdentidad = "DNI" | "CE" | "PASAPORTE";

export interface UsuarioPerfil {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  nombre_completo: string;
  rol: RolUsuario;
  rol_label: string;
  tipo_documento: TipoDocumentoIdentidad;
  numero_documento: string;
  telefono: string;
  unidad_responsable: UnidadResponsableResumen | null;
  es_personal: boolean;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface AuthSessionResponse extends AuthTokens {
  user: UsuarioPerfil;
}

export interface RefreshTokenResponse {
  access: string;
  refresh?: string;
}

export interface LoginCiudadanoPayload {
  tipo_documento?: TipoDocumentoIdentidad;
  numero_documento: string;
  password: string;
}

export interface RegistroCiudadanoPayload {
  tipo_documento?: TipoDocumentoIdentidad;
  numero_documento: string;
  nombres: string;
  apellidos: string;
  email: string;
  telefono?: string;
  password: string;
}

export interface LoginPersonalPayload {
  email: string;
  password: string;
}

export interface LogoutResponse {
  detail: string;
}

export interface ReniecSimuladoResponse {
  validado: boolean;
  modo: "simulacion" | string;
  dni: string;
  nombres: string;
  apellidos: string;
}
