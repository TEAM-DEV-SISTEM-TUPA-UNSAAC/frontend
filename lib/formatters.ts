import type {
  GrupoPortalSlug,
  ModalidadAtencion,
  SilencioAdministrativo,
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
