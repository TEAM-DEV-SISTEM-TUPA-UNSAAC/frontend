import type { ProcedimientoDetalle, RequisitoTUPA } from "@/types/catalogo";

export type Paso = 1 | 2 | 3 | 4;

export interface SesionSolicitante {
  id: string | number;
  dni: string;
  correo?: string;
}

export interface IdentidadReniec {
  validado: boolean;
  nombres: string;
  apellidos: string;
}

export interface ProgramaDestino {
  valor: string;
  nombre: string;
}

export interface ContactoSolicitud {
  correo: string;
  celular: string;
  carrera: string;
}

export interface BorradorSolicitud {
  paso: 1 | 2;
  confirmados: number[];
  contacto: ContactoSolicitud;
}

export interface ComprobanteSolicitud {
  operacion: string;
  fecha: string;
  archivo: File | null;
}

export const ARCHIVO_PDF = ".pdf,application/pdf";
export const ARCHIVO_VOUCHER = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

export function requiereSilabos(requisito: RequisitoTUPA) {
  const texto = `${requisito.descripcion} ${requisito.nota_aclaratoria}`;
  return /\bsilabos?\b/i.test(texto.normalize("NFD").replace(/\p{M}/gu, ""));
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return !!valor && typeof valor === "object";
}

export function leerBorrador(
  clave: string,
  requisitos: readonly RequisitoTUPA[],
  correo: string,
): BorradorSolicitud {
  const vacio: BorradorSolicitud = {
    paso: 1,
    confirmados: [],
    contacto: { correo, celular: "", carrera: "" },
  };

  try {
    const texto = sessionStorage.getItem(clave);
    if (!texto) return vacio;
    const datos: unknown = JSON.parse(texto);
    if (!esObjeto(datos) || !esObjeto(datos.contacto)) return vacio;

    const idsGuardados = Array.isArray(datos.confirmados) ? datos.confirmados : [];
    const confirmados = requisitos.filter(({ id }) => idsGuardados.includes(id)).map(({ id }) => id);
    const paso = confirmados.length === requisitos.length && datos.paso === 2 ? 2 : 1;
    const { correo: correoGuardado, celular, carrera } = datos.contacto;
    return {
      paso,
      confirmados,
      contacto: {
        correo: typeof correoGuardado === "string" ? correoGuardado : correo,
        celular: typeof celular === "string" ? celular : "",
        carrera: typeof carrera === "string" ? carrera : "",
      },
    };
  } catch {
    return vacio;
  }
}

export function guardarBorrador(clave: string, borrador: BorradorSolicitud) {
  try {
    sessionStorage.setItem(clave, JSON.stringify(borrador));
  } catch {
    // El formulario sigue disponible si el navegador deshabilita el almacenamiento.
  }
}

export function limpiarBorrador(clave: string) {
  try {
    sessionStorage.removeItem(clave);
  } catch {
    // El envío ya fue confirmado.
  }
}

export function validarContacto(contacto: ContactoSolicitud, programas: readonly ProgramaDestino[]) {
  const errores: Partial<Record<keyof ContactoSolicitud, string>> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contacto.correo.trim())) {
    errores.correo = "Ingresa un correo electrónico válido.";
  }
  if (!/^\d{9}$/.test(contacto.celular)) {
    errores.celular = "Ingresa los 9 dígitos de tu celular.";
  }
  if (programas.length > 0 && !programas.some(({ valor }) => valor === contacto.carrera)) {
    errores.carrera = "Selecciona tu carrera o programa de destino.";
  }
  return errores;
}

interface DatosEnvio {
  procedimiento: ProcedimientoDetalle;
  dni: string;
  identidad: IdentidadReniec;
  contacto: ContactoSolicitud;
  archivos: Readonly<Partial<Record<number, File>>>;
  comprobante: ComprobanteSolicitud;
  observaciones: string;
  firma: string;
}

export function prepararSolicitud({
  procedimiento, dni, identidad, contacto, archivos, comprobante, observaciones, firma,
}: DatosEnvio) {
  const payload = new FormData();
  payload.set("procedimiento_codigo", procedimiento.codigo);
  payload.set("dni_administrado", dni);
  payload.set("nombre_administrado", `${identidad.nombres} ${identidad.apellidos}`.trim());
  payload.set("correo_administrado", contacto.correo.trim());
  payload.set("telefono_administrado", contacto.celular);
  if (contacto.carrera) payload.set("carrera_destino", contacto.carrera);
  payload.set("observaciones_solicitante", observaciones.trim());
  payload.set("declaracion_jurada_aceptada", "true");
  payload.set("firma_simulada_en", firma);

  for (const { id } of procedimiento.requisitos) {
    const archivo = archivos[id];
    if (archivo) payload.set(`requisito_${id}`, archivo);
  }

  if (!procedimiento.es_gratuito && comprobante.archivo) {
    payload.set("numero_operacion_pago", comprobante.operacion.trim());
    payload.set("fecha_pago", comprobante.fecha);
    payload.set("voucher", comprobante.archivo);
  }
  return payload;
}
