import type { RequisitoTUPA } from "@/types/catalogo";
import type {
  DocumentoAdjunto,
  EstadoDocumento,
  EstadoEtapaTimeline,
  EstadoExpediente,
  ExpedienteDetalle,
} from "@/types/solicitudes";

export interface EtapaSeguimiento {
  etapa: number;
  etiquetaPaso: string;
  titulo: string;
  estado: EstadoEtapaTimeline;
  observada: boolean;
  rechazada: boolean;
  fecha: string | null;
  descripcion: string;
}

const ETAPAS_BASE: ReadonlyArray<{
  etapa: number;
  titulo: string;
  descripcionDefault: string;
}> = [
  {
    etapa: 1,
    titulo: "Registro y Recepción Digital",
    descripcionDefault: "Expediente ingresado y numerado en la Mesa de Partes Digital UNSAAC.",
  },
  {
    etapa: 2,
    titulo: "Revisión Documental y Foliación",
    descripcionDefault: "Verificación formal de requisitos obligatorios, folios y comprobante de pago.",
  },
  {
    etapa: 3,
    titulo: "Evaluación de Idoneidad",
    descripcionDefault: "Calificación técnica y académica por la unidad orgánica competente.",
  },
  {
    etapa: 4,
    titulo: "Emisión de Dictamen o Resolución",
    descripcionDefault: "Elaboración y visación de la resolución o constancia administrativa.",
  },
  {
    etapa: 5,
    titulo: "Notificación y Resultados",
    descripcionDefault: "Publicación del resultado oficial y notificación al casillero del administrado.",
  },
];

const fmtFechaHora = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "America/Lima",
});

const fmtFechaCorta = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Lima",
});

const fmtFechaLarga = new Intl.DateTimeFormat("es-PE", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Lima",
});

function parseDateValue(value: string | null | undefined): Date | null {
  if (!value) return null;
  const normalized = value.length === 10 ? `${value}T12:00:00Z` : value;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatFechaHoraLima(value: string | null | undefined): string {
  const date = parseDateValue(value);
  if (!date) return "—";
  const parts = fmtFechaHora.formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("day")}/${get("month")}/${get("year")} · ${get("hour")}:${get("minute")} hrs`;
}

export function formatFechaCortaLima(value: string | null | undefined): string {
  const date = parseDateValue(value);
  if (!date) return "—";
  return fmtFechaCorta.format(date);
}

export function formatFechaLargaLima(value: string | null | undefined): string {
  const date = parseDateValue(value);
  if (!date) return "Por determinar";
  const formatted = fmtFechaLarga.format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatArancelExpediente(
  montoPagado: string | null,
  numeroOperacion: string
): string {
  const numeric = montoPagado ? Number.parseFloat(montoPagado) : 0;
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return "Gratuito (S/ 0.00)";
  }
  const base = `S/ ${numeric.toFixed(2)}`;
  const op = numeroOperacion.trim();
  return op ? `${base} (Op. ${op})` : base;
}

export function getEstadoExpedienteMeta(estado: EstadoExpediente): {
  label: string;
  tone: "blue" | "amber" | "green" | "red" | "indigo";
  descripcionCorta: string;
} {
  switch (estado) {
    case "REGISTRADO":
      return {
        label: "Registrado",
        tone: "blue",
        descripcionCorta: "Recepcionado en Mesa de Partes Digital.",
      };
    case "EN_CALIFICACION":
      return {
        label: "En Calificación",
        tone: "blue",
        descripcionCorta: "En revisión documental y evaluación administrativa.",
      };
    case "OBSERVADO":
      return {
        label: "Requiere Subsanación",
        tone: "amber",
        descripcionCorta: "Se emitieron observaciones que deben corregirse dentro del plazo de 48h hábiles.",
      };
    case "SUBSANADO":
      return {
        label: "Subsanado · En Reevaluación",
        tone: "indigo",
        descripcionCorta: "Documentos corregidos recibidos; pendiente de nueva verificación.",
      };
    case "APROBADO":
      return {
        label: "Aprobado / Finalizado",
        tone: "green",
        descripcionCorta: "El trámite concluyó favorablemente.",
      };
    case "RECHAZADO":
      return {
        label: "Rechazado / Improcedente",
        tone: "red",
        descripcionCorta: "El trámite concluyó sin aprobación.",
      };
  }
}

export function getEstadoDocumentoMeta(estado: EstadoDocumento): {
  label: string;
  tone: "slate" | "green" | "amber" | "red";
} {
  switch (estado) {
    case "PENDIENTE":
      return { label: "En revisión", tone: "slate" };
    case "CONFORME":
      return { label: "Verificado", tone: "green" };
    case "OBSERVADO":
      return { label: "Observado", tone: "amber" };
    case "NO_CUMPLE":
      return { label: "No cumple", tone: "red" };
  }
}

export function buildTimelineEtapas(expediente: ExpedienteDetalle): EtapaSeguimiento[] {
  const actual = Math.max(1, Math.min(5, expediente.etapa_actual || 1));
  const resuelto = expediente.estado === "APROBADO" || expediente.estado === "RECHAZADO";

  const eventoPorEtapa = new Map<number, { fecha: string; titulo: string; descripcion: string }>();
  for (const evento of expediente.trazabilidad) {
    eventoPorEtapa.set(evento.etapa, {
      fecha: evento.creado_en,
      titulo: evento.titulo,
      descripcion: evento.descripcion,
    });
  }

  return ETAPAS_BASE.map(({ etapa, titulo, descripcionDefault }) => {
    const evento = eventoPorEtapa.get(etapa);
    let estado: EstadoEtapaTimeline;
    if (resuelto || etapa < actual) {
      estado = "COMPLETADA";
    } else if (etapa === actual) {
      estado = "ACTUAL";
    } else {
      estado = "PENDIENTE";
    }

    let fecha: string | null = null;
    if (etapa <= actual || resuelto) {
      if (evento?.fecha) {
        fecha = evento.fecha;
      } else if (etapa === 1) {
        fecha = expediente.fecha_ingreso;
      } else if (etapa === 5 && expediente.fecha_resolucion) {
        fecha = expediente.fecha_resolucion;
      }
    }

    let descripcion = descripcionDefault;
    if (evento?.descripcion?.trim()) {
      descripcion = evento.descripcion.trim();
    } else if (evento?.titulo?.trim() && etapa <= actual) {
      descripcion = evento.titulo.trim();
    } else if (etapa === 1 && expediente.documentos.length > 0) {
      descripcion = `Expediente ingresado con ${expediente.documentos.length} ${
        expediente.documentos.length === 1 ? "documento adjunto" : "documentos adjuntos"
      } y ${expediente.total_folios || expediente.documentos.length} folios.`;
    } else if (etapa === actual && expediente.unidad_actual?.nombre) {
      descripcion = `${expediente.unidad_actual.nombre} — ${descripcionDefault}`;
    }

    return {
      etapa,
      etiquetaPaso: `PASO 0${etapa}`,
      titulo,
      estado,
      observada: !resuelto && etapa === actual && expediente.estado === "OBSERVADO",
      rechazada: etapa === 5 && expediente.estado === "RECHAZADO",
      fecha,
      descripcion,
    };
  });
}

export function indexRequisitos(
  requisitos: readonly RequisitoTUPA[] | undefined
): ReadonlyMap<number, RequisitoTUPA> {
  const map = new Map<number, RequisitoTUPA>();
  if (!requisitos) return map;
  for (const req of requisitos) {
    map.set(req.id, req);
  }
  return map;
}

export function getDocumentoTitulo(
  doc: DocumentoAdjunto,
  requisitosMap: ReadonlyMap<number, RequisitoTUPA>,
  index: number
): string {
  if (doc.tipo_adjunto === "VOUCHER") {
    return "Comprobante de Pago de Tasa TUPA";
  }
  if (doc.requisito_id !== null) {
    const req = requisitosMap.get(doc.requisito_id);
    if (req) {
      return `${req.orden}. ${req.descripcion}`;
    }
  }
  if (doc.tipo_adjunto === "ANEXO") {
    return `Anexo complementario ${index + 1}`;
  }
  return `Requisito adjunto ${index + 1}`;
}

export function getDocumentoLimiteMb(
  doc: DocumentoAdjunto,
  requisitosMap: ReadonlyMap<number, RequisitoTUPA>
): number {
  if (doc.tipo_adjunto === "VOUCHER") {
    return 10;
  }
  if (doc.requisito_id !== null) {
    const req = requisitosMap.get(doc.requisito_id);
    if (req) {
      const texto = `${req.descripcion} ${req.nota_aclaratoria}`
        .normalize("NFD")
        .replace(/\p{M}/gu, "");
      if (/\bsilabos?\b/i.test(texto)) {
        return 25;
      }
    }
  }
  const normalizedName = doc.nombre_original
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
  if (/\bsilabos?\b/i.test(normalizedName)) {
    return 25;
  }
  return 15;
}

export function formatRangoFolios(doc: DocumentoAdjunto): string {
  if (doc.rango_folios && doc.rango_folios.trim()) {
    return doc.rango_folios.includes("-")
      ? `Folios ${doc.rango_folios}`
      : `Folio ${doc.rango_folios}`;
  }
  if (doc.folio_inicio !== null && doc.folio_fin !== null) {
    return doc.folio_inicio === doc.folio_fin
      ? `Folio ${doc.folio_inicio}`
      : `Folios ${doc.folio_inicio}–${doc.folio_fin}`;
  }
  return "Foliado";
}

export interface TiempoRestanteSubsanacion {
  vencido: boolean;
  urgente: boolean;
  totalMs: number;
  dias: number;
  horas: number;
  minutos: number;
  segundos: number;
  textoCorto: string;
}

export function calcularTiempoRestante(
  fechaLimiteIso: string | null | undefined,
  ahoraMs: number
): TiempoRestanteSubsanacion {
  const fechaLimite = parseDateValue(fechaLimiteIso);
  if (!fechaLimite) {
    return {
      vencido: true,
      urgente: true,
      totalMs: 0,
      dias: 0,
      horas: 0,
      minutos: 0,
      segundos: 0,
      textoCorto: "Plazo no vigente",
    };
  }

  const diff = fechaLimite.getTime() - ahoraMs;
  if (diff <= 0) {
    return {
      vencido: true,
      urgente: true,
      totalMs: 0,
      dias: 0,
      horas: 0,
      minutos: 0,
      segundos: 0,
      textoCorto: "00h 00m 00s",
    };
  }

  const totalSec = Math.floor(diff / 1000);
  const dias = Math.floor(totalSec / 86400);
  const horas = Math.floor((totalSec % 86400) / 3600);
  const minutos = Math.floor((totalSec % 3600) / 60);
  const segundos = totalSec % 60;
  const totalHoras = Math.floor(totalSec / 3600);

  const pad = (n: number) => String(n).padStart(2, "0");
  const textoCorto =
    dias > 0
      ? `${dias}d ${pad(horas)}h ${pad(minutos)}m ${pad(segundos)}s`
      : `${pad(totalHoras)}h ${pad(minutos)}m ${pad(segundos)}s`;

  return {
    vencido: false,
    urgente: diff < 6 * 60 * 60 * 1000,
    totalMs: diff,
    dias,
    horas,
    minutos,
    segundos,
    textoCorto,
  };
}
