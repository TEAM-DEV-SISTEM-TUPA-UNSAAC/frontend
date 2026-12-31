import type {
  GrupoPortalSlug,
  ModalidadAtencion,
  SilencioAdministrativo,
  TipoTramite,
} from "@/types/catalogo";

export function formatTasaSoles(monto: number, esGratuito: boolean): string {
  if (esGratuito || monto <= 0) {
    return "Gratuito (S/ 0.00)";
  }
  return `S/ ${monto.toFixed(2)}`;
}

export function formatPlazoDias(dias: number): string {
  if (dias === 1) {
    return "1 día hábil";
  }
  return `${dias} días hábiles`;
}

export function formatRequisitosCount(count: number): string {
  if (count === 1) {
    return "1 requisito";
  }
  return `${count} requisitos`;
}

export function formatMonto(monto: number, esGratuito: boolean): string {
  if (esGratuito || monto <= 0) {
    return "Gratuito";
  }
  return `S/ ${monto.toFixed(2)}`;
}

export function formatPlazo(dias: number): string {
  return formatPlazoDias(dias);
}

export function formatModalidadBadge(modalidad: ModalidadAtencion): string {
  switch (modalidad) {
    case "VIRTUAL":
      return "Virtual Habilitado";
    case "PRESENCIAL":
      return "Presencial Obligatorio";
    case "MIXTO":
      return "Virtual y Presencial";
  }
}

export function formatSilencioAdministrativo(
  silencio: SilencioAdministrativo,
): string {
  switch (silencio) {
    case "POSITIVO":
      return "Silencio positivo";
    case "NEGATIVO":
      return "Silencio negativo";
    case "AUTOMATICA":
      return "Aprobación automática";
    case "NO_APLICA":
      return "No aplica (servicio)";
  }
}

export function formatTipoTramite(tipo: TipoTramite): string {
  return tipo === "PA" ? "Procedimiento administrativo" : "Servicio exclusivo";
}

export function pluralize(
  cantidad: number,
  singular: string,
  plural: string,
): string {
  return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

export function getModalidadBadgeLabel(
  canalVirtual: boolean,
  modalidad: ModalidadAtencion
): string {
  if (canalVirtual) {
    return modalidad === "MIXTO" ? "Virtual / Mixto" : "Virtual Habilitado";
  }
  if (modalidad === "MIXTO") {
    return "Trámite Mixto / Presencial";
  }
  return "Presencial Obligatorio";
}

export function getSilencioCiudadanoLabel(silencio: SilencioAdministrativo): string {
  switch (silencio) {
    case "AUTOMATICA":
      return "Emisión Inmediata";
    case "POSITIVO":
      return "Evaluación previa (silencio positivo)";
    case "NEGATIVO":
      return "Evaluación Regular (con resolución)";
    case "NO_APLICA":
      return "Servicio en Exclusividad";
  }
}

export const GRUPOS_PORTAL_FALLBACK: Array<{ slug: GrupoPortalSlug; nombre: string }> = [
  { slug: "admision", nombre: "Admisión y Convalidación" },
  { slug: "grados", nombre: "Grados y Títulos" },
  { slug: "certificados", nombre: "Certificados y Constancias" },
  { slug: "posgrado", nombre: "Posgrado" },
  { slug: "administrativo", nombre: "Administrativo e Institucional" },
];

const LEGACY_GRUPO_MAP: Record<string, GrupoPortalSlug> = {
  admision: "admision",
  grados: "grados",
  certificados: "certificados",
  certificaciones: "certificados",
  posgrado: "posgrado",
  administrativo: "administrativo",
  docentes: "administrativo",
};

export function normalizeGrupoPortalParam(value: string): GrupoPortalSlug | null {
  const key = value.trim().toLowerCase();
  return LEGACY_GRUPO_MAP[key] ?? null;
}
