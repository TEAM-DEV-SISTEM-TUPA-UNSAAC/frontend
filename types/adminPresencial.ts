import type { SedePresentacion } from "@/types/catalogo";
import type { ExpedienteDetalle } from "@/types/solicitudes";

export interface ExpedientePresencialCreado extends ExpedienteDetalle {
  sede_recepcion: SedePresentacion | null;
}
