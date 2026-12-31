"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Info,
  Loader2,
  Mail,
  MapPin,
  MessageSquareWarning,
  Phone,
  RotateCcw,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import { useAdminAlertas } from "@/components/Admin/AdminAlertasContext";
import ModalesDictamen from "@/components/Admin/ModalesDictamen";
import type { ModalDictamenTipo } from "@/components/Admin/ModalesDictamen";
import VisorSplitScreen from "@/components/Admin/VisorSplitScreen";
import type { VisorDocumentoItem } from "@/components/Admin/VisorSplitScreen";
import {
  calificarDocumento,
  descargarExpedienteZip,
  emitirDictamen,
  marcarTodosConformes,
  restablecerCalificacion,
  triggerBrowserDownload,
} from "@/lib/adminApi";
import { ApiError, getProcedimientoByCodigo } from "@/lib/api";
import { getExpedienteDetalle } from "@/lib/solicitudesApi";
import type { ExpedienteAdminDetalle } from "@/types/admin";
import type { ProcedimientoDetalle, RequisitoTUPA } from "@/types/catalogo";
import type {
  DocumentoAdjunto,
  EstadoDocumento,
  EstadoExpediente,
} from "@/types/solicitudes";
import styles from "./mesaCalificacion.module.css";

interface MesaCalificacionProps {
  codigo: string;
}

const ESTADO_LABELS: Record<EstadoExpediente, string> = {
  REGISTRADO: "Registrado",
  EN_CALIFICACION: "En Calificación",
  OBSERVADO: "Observado",
  SUBSANADO: "Subsanado",
  APROBADO: "Aprobado",
  RECHAZADO: "Rechazado",
};

function getEstadoBadgeClass(estado: EstadoExpediente): string {
  switch (estado) {
    case "REGISTRADO":
      return styles.badgeRegistrado;
    case "EN_CALIFICACION":
      return styles.badgeCalificacion;
    case "OBSERVADO":
      return styles.badgeObservado;
    case "SUBSANADO":
      return styles.badgeSubsanado;
    case "APROBADO":
      return styles.badgeAprobado;
    case "RECHAZADO":
      return styles.badgeRechazado;
  }
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateLima(iso: string | null): string {
  if (!iso) return "—";
  const parts = iso.slice(0, 10).split("-");
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatDateTimeLima(iso: string | null): string {
  if (!iso) return "—";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("es-PE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getInitials(nombre: string): string {
  const parts = nombre.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0]?.slice(0, 2) || "AD").toUpperCase();
}

function getDocumentoTitulo(
  doc: DocumentoAdjunto,
  requisitoMap: Map<number, RequisitoTUPA>
): string {
  if (doc.requisito_id !== null) {
    const req = requisitoMap.get(doc.requisito_id);
    if (req) return req.descripcion;
  }
  if (doc.tipo_adjunto === "VOUCHER") {
    return "Comprobante de Pago de Tasa TUPA (Voucher)";
  }
  if (doc.tipo_adjunto === "ANEXO") {
    return "Expediente Digitalizado / Anexo Documental";
  }
  return doc.nombre_original || "Documento del requisito";
}

export default function MesaCalificacion({ codigo }: MesaCalificacionProps) {
  const cleanCodigo = decodeURIComponent(codigo).trim().toUpperCase();
  const { refreshAlertas } = useAdminAlertas();

  const [expediente, setExpediente] = useState<ExpedienteAdminDetalle | null>(null);
  const [procedimientoDetalle, setProcedimientoDetalle] =
    useState<ProcedimientoDetalle | null>(null);
  const [loadState, setLoadState] = useState<{
    key: string;
    loading: boolean;
    error: string | null;
  }>({ key: "", loading: true, error: null });
  const [reloadNonce, setReloadNonce] = useState(0);

  // Split-Screen Visor state
  const [visorIndex, setVisorIndex] = useState<number | null>(null);

  // Per-document inline observation editor state
  const [obsDocId, setObsDocId] = useState<number | null>(null);
  const [obsTipo, setObsTipo] = useState<"OBSERVADO" | "NO_CUMPLE">("OBSERVADO");
  const [obsDraft, setObsDraft] = useState("");
  const [obsInlineError, setObsInlineError] = useState<string | null>(null);

  // Action states
  const [savingDocId, setSavingDocId] = useState<number | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [zipLoading, setZipLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Modales state
  const [modalTipo, setModalTipo] = useState<ModalDictamenTipo>(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const requestKey = `${cleanCodigo}#${reloadNonce}`;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        const expData = (await getExpedienteDetalle(cleanCodigo, undefined, {
          signal: controller.signal,
        })) as ExpedienteAdminDetalle;
        if (controller.signal.aborted) return;

        setExpediente(expData);
        setLoadState({ key: requestKey, loading: false, error: null });

        try {
          const procData = await getProcedimientoByCodigo(expData.procedimiento.codigo, {
            signal: controller.signal,
          });
          if (!controller.signal.aborted) {
            setProcedimientoDetalle(procData);
          }
        } catch {
          // Si falla el catálogo auxiliar, el checklist degrada limpiamente usando nombres de archivo
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (!controller.signal.aborted) {
          setLoadState({
            key: requestKey,
            loading: false,
            error:
              err instanceof ApiError
                ? err.detail
                : "No se pudo cargar el detalle del expediente solicitado.",
          });
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [cleanCodigo, requestKey]);

  const requisitoMap = useMemo(() => {
    const map = new Map<number, RequisitoTUPA>();
    for (const req of procedimientoDetalle?.requisitos ?? []) {
      map.set(req.id, req);
    }
    return map;
  }, [procedimientoDetalle]);

  const visorItems = useMemo<VisorDocumentoItem[]>(() => {
    if (!expediente) return [];
    return expediente.documentos.map((documento, idx) => ({
      documento,
      titulo: getDocumentoTitulo(documento, requisitoMap),
      ordenLabel: String(idx + 1).padStart(2, "0"),
    }));
  }, [expediente, requisitoMap]);

  const isLoading = loadState.key !== requestKey || loadState.loading;
  const loadError = loadState.key === requestKey ? loadState.error : null;

  if (isLoading && !expediente) {
    return (
      <div className={styles.stateCard} role="status" aria-live="polite">
        <Loader2 size={28} className="animate-spin text-slate-500" aria-hidden="true" />
        <p>Cargando Mesa de Calificación Documental ({cleanCodigo})…</p>
      </div>
    );
  }

  if (loadError || !expediente) {
    return (
      <div className={styles.page}>
        <Link href="/dashboard" className={styles.backLink}>
          <ArrowLeft size={15} aria-hidden="true" /> Volver a expedientes
        </Link>
        <div className={styles.stateCard} role="alert">
          <AlertTriangle size={28} className="text-rose-600" aria-hidden="true" />
          <h2>No se pudo abrir el expediente {cleanCodigo}</h2>
          <p>{loadError || "Verifica que el número de expediente exista y que tu sesión siga activa."}</p>
          <button
            type="button"
            className={styles.btnDecisionAprobar}
            onClick={() => setReloadNonce((n) => n + 1)}
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  const documentos = expediente.documentos;
  const totalDocs = documentos.length;
  const conformesCount = documentos.filter(
    (d) => d.estado_calificacion === "CONFORME"
  ).length;
  const observadosItems = visorItems.filter(
    (item) => item.documento.estado_calificacion === "OBSERVADO"
  );
  const noCumpleCount = documentos.filter(
    (d) => d.estado_calificacion === "NO_CUMPLE"
  ).length;
  const pendientesCount = documentos.filter(
    (d) => d.estado_calificacion === "PENDIENTE"
  ).length;

  const esFinalizado =
    expediente.estado === "APROBADO" || expediente.estado === "RECHAZADO";
  const puedeAprobar = !esFinalizado && (totalDocs === 0 || conformesCount === totalDocs);
  const puedeObservar = !esFinalizado && observadosItems.length >= 1;
  const puedeRestablecer =
    !esFinalizado &&
    totalDocs > 0 &&
    documentos.some(
      (d) => d.estado_calificacion !== "PENDIENTE" || Boolean(d.observacion_evaluador.trim())
    );

  const porcentajePlazo =
    expediente.plazo_dias_habiles > 0
      ? Math.min(
          100,
          Math.round((expediente.dias_transcurridos / expediente.plazo_dias_habiles) * 100)
        )
      : 0;
  const isSplitOpen = visorIndex !== null && visorIndex >= 0 && visorIndex < visorItems.length;

  const montoNumerico = Number(expediente.monto_pagado ?? "0");
  const esGratuito = Number.isNaN(montoNumerico) || montoNumerico <= 0;

  async function handleCalificarDocumento(
    doc: DocumentoAdjunto,
    estadoCalificacion: EstadoDocumento,
    observacion = ""
  ) {
    if (!expediente || esFinalizado) return;
    setSavingDocId(doc.id);
    setActionError(null);
    setObsInlineError(null);

    try {
      const actualizado = await calificarDocumento(expediente.numero_expediente, doc.id, {
        estado_calificacion: estadoCalificacion,
        observacion_evaluador: observacion,
      });

      setExpediente((prev) => {
        if (!prev) return prev;
        const nextDocs = prev.documentos.map((item) =>
          item.id === actualizado.id ? actualizado : item
        );
        const nextVoucherVerificado =
          actualizado.tipo_adjunto === "VOUCHER"
            ? actualizado.estado_calificacion === "CONFORME"
            : prev.voucher_verificado;
        return {
          ...prev,
          voucher_verificado: nextVoucherVerificado,
          documentos: nextDocs,
        };
      });

      if (obsDocId === doc.id) {
        setObsDocId(null);
        setObsDraft("");
      }
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.detail
          : "No se pudo actualizar la calificación del documento.";
      if (obsDocId === doc.id && estadoCalificacion !== "CONFORME") {
        setObsInlineError(msg);
      } else {
        setActionError(msg);
      }
    } finally {
      setSavingDocId(null);
    }
  }

  function handleOpenInlineObservacion(doc: DocumentoAdjunto) {
    if (obsDocId === doc.id) {
      setObsDocId(null);
      setObsInlineError(null);
      return;
    }
    setObsDocId(doc.id);
    setObsTipo(doc.estado_calificacion === "NO_CUMPLE" ? "NO_CUMPLE" : "OBSERVADO");
    setObsDraft(doc.observacion_evaluador || "");
    setObsInlineError(null);
  }

  async function handleSaveInlineObservacion(doc: DocumentoAdjunto) {
    const limpio = obsDraft.trim();
    if (!limpio) {
      setObsInlineError("Ingresa el motivo técnico de la observación antes de guardar.");
      return;
    }
    await handleCalificarDocumento(doc, obsTipo, limpio);
  }

  async function executeMarcarTodosConformes() {
    if (!expediente || esFinalizado) return;
    setBulkLoading(true);
    setModalSubmitting(true);
    setActionError(null);
    setModalError(null);

    try {
      const actualizado = await marcarTodosConformes(expediente.numero_expediente);
      setExpediente(actualizado);
      setObsDocId(null);
      setObsDraft("");
      setModalTipo(null);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.detail
          : "No se pudieron marcar los documentos como conformes.";
      if (modalTipo === "confirmar-marcar-conformes") {
        setModalError(msg);
      } else {
        setActionError(msg);
      }
    } finally {
      setBulkLoading(false);
      setModalSubmitting(false);
    }
  }

  function handleClickMarcarTodosConformes() {
    if (observadosItems.length > 0 || noCumpleCount > 0 || obsDocId !== null) {
      setModalError(null);
      setModalTipo("confirmar-marcar-conformes");
      return;
    }
    void executeMarcarTodosConformes();
  }

  async function handleConfirmRestablecer() {
    if (!expediente || esFinalizado) return;
    setModalSubmitting(true);
    setModalError(null);
    try {
      const actualizado = await restablecerCalificacion(expediente.numero_expediente);
      setExpediente(actualizado);
      setObsDocId(null);
      setObsDraft("");
      setModalTipo(null);
    } catch (err) {
      setModalError(
        err instanceof ApiError
          ? err.detail
          : "No se pudo restablecer la calificación del checklist."
      );
    } finally {
      setModalSubmitting(false);
    }
  }

  async function handleEmitirDictamen(
    accion: "APROBAR" | "OBSERVAR" | "RECHAZAR",
    comentario: string
  ) {
    if (!expediente || esFinalizado) return;
    setModalSubmitting(true);
    setModalError(null);

    try {
      const actualizado = await emitirDictamen(expediente.numero_expediente, {
        accion,
        comentario,
      });
      setExpediente(actualizado);
      setObsDocId(null);
      setObsDraft("");
      void refreshAlertas();

      if (accion === "APROBAR") {
        setModalTipo("exito-aprobado");
      } else if (accion === "OBSERVAR") {
        setModalTipo("exito-observado");
      } else {
        setModalTipo("exito-rechazado");
      }
    } catch (err) {
      setModalError(
        err instanceof ApiError
          ? err.detail
          : "No se pudo registrar el dictamen del expediente."
      );
    } finally {
      setModalSubmitting(false);
    }
  }

  async function handleDescargarZip() {
    if (!expediente) return;
    setZipLoading(true);
    setActionError(null);
    try {
      const archivo = await descargarExpedienteZip(expediente.numero_expediente);
      triggerBrowserDownload(archivo);
    } catch (err) {
      setActionError(
        err instanceof ApiError
          ? err.detail
          : "No se pudo generar la descarga del expediente foliado (.zip)."
      );
    } finally {
      setZipLoading(false);
    }
  }

  const trazabilidadDesc = [...expediente.trazabilidad].reverse();

  return (
    <div className={styles.page}>
      <Link href="/dashboard" className={styles.backLink}>
        <ArrowLeft size={15} aria-hidden="true" /> Volver a bandeja de expedientes
      </Link>

      {/* Cabecera principal */}
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>Expediente N° {expediente.numero_expediente}</h1>
            <span
              className={`${styles.statusBadge} ${getEstadoBadgeClass(expediente.estado)}`}
            >
              {ESTADO_LABELS[expediente.estado]}
            </span>
          </div>

          <div className={styles.metaLine}>
            <span className={styles.metaBlue}>
              Canal {expediente.canal_ingreso === "VIRTUAL" ? "Virtual" : "Presencial"}
            </span>
            <span className={styles.metaDot} aria-hidden="true">
              ·
            </span>
            <span>
              Plazo Legal:{" "}
              <strong>
                Día {expediente.dias_transcurridos} de {expediente.plazo_dias_habiles}
              </strong>{" "}
              (Vence {formatDateLima(expediente.fecha_limite_legal)})
            </span>
            <span className={styles.metaDot} aria-hidden="true">
              ·
            </span>
            <span>Ingreso: {formatDateTimeLima(expediente.fecha_ingreso)}</span>
          </div>
        </div>

        <div className={styles.headerRight}>
          <div className={styles.headerButtons}>
            <button
              type="button"
              className={styles.btnZip}
              disabled={totalDocs === 0 || zipLoading}
              onClick={() => void handleDescargarZip()}
            >
              {zipLoading ? (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <Download size={15} aria-hidden="true" />
              )}
              <span>Descargar Expediente Foliado (ZIP)</span>
            </button>

            {!esFinalizado && totalDocs > 0 && (
              <button
                type="button"
                className={styles.btnConformesAll}
                disabled={bulkLoading || conformesCount === totalDocs}
                onClick={handleClickMarcarTodosConformes}
              >
                {bulkLoading ? (
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCheck size={16} aria-hidden="true" />
                )}
                <span>Marcar Todos Conformes (Checklist Completo)</span>
              </button>
            )}
          </div>
          <span className={styles.folioCaption}>
            Foliación actual: <strong>{expediente.total_folios}</strong>{" "}
            {expediente.total_folios === 1 ? "folio útil" : "folios útiles"}
          </span>
        </div>
      </header>

      {actionError && (
        <div className={styles.toastError} role="alert">
          <span>{actionError}</span>
          <button
            type="button"
            className={styles.toastClose}
            onClick={() => setActionError(null)}
            aria-label="Ocultar mensaje de error"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Banner si el expediente ya fue resuelto */}
      {esFinalizado && (
        <section
          className={`${styles.resolvedBanner} ${
            expediente.estado === "RECHAZADO" ? styles.resolvedBannerRejected : ""
          }`}
          role="status"
        >
          {expediente.estado === "APROBADO" ? (
            <CheckCircle2 size={20} className="shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <XCircle size={20} className="shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div>
            <strong>
              Expediente {expediente.estado === "APROBADO" ? "aprobado" : "rechazado"} el{" "}
              {formatDateTimeLima(expediente.fecha_resolucion)}
            </strong>
            <p>
              {expediente.dictamen_tecnico ||
                "El expediente se encuentra finalizado y ya no admite modificaciones de calificación."}
            </p>
          </div>
        </section>
      )}

      {/* Tarjeta de Procedimiento y Tasa TUPA */}
      <section className={styles.procCard} aria-label="Información del procedimiento TUPA">
        <div className={styles.procInfo}>
          <span className={styles.procKicker}>
            Procedimiento Administrativo TUPA · {expediente.procedimiento.codigo}
          </span>
          <h2 className={styles.procTitle}>{expediente.procedimiento.denominacion}</h2>
          <div className={styles.procMeta}>
            <span>{expediente.unidad_actual?.nombre || "Unidad orgánica asignada"}</span>
            {procedimientoDetalle && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  Silencio administrativo: {procedimientoDetalle.silencio_administrativo_label}
                </span>
              </>
            )}
          </div>
        </div>

        <div className={styles.tasaCard}>
          <span className={styles.tasaLabel}>Tasa TUPA abonada</span>
          <strong className={styles.tasaAmount}>
            {esGratuito ? "Gratuito" : `S/ ${montoNumerico.toFixed(2)}`}
          </strong>
          {!esGratuito && (
            <span className={styles.tasaVoucher}>
              {expediente.numero_operacion_pago
                ? `Voucher ${expediente.numero_operacion_pago}`
                : "Sin número de operación"}
              {expediente.voucher_verificado ? " · Verificado" : ""}
            </span>
          )}
        </div>
      </section>

      {/* Aclaración ciudadana (subsanación o notas del solicitante) */}
      {(expediente.aclaracion_ciudadano || expediente.observaciones_solicitante) && (
        <section className={styles.citizenNoteBox} aria-label="Notas del administrado">
          <Info size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            {expediente.aclaracion_ciudadano && (
              <div style={{ marginBottom: expediente.observaciones_solicitante ? 6 : 0 }}>
                <strong>Aclaración de subsanación del administrado:</strong>
                <span>{expediente.aclaracion_ciudadano}</span>
              </div>
            )}
            {expediente.observaciones_solicitante && (
              <div>
                <strong>Observación ingresada en la solicitud:</strong>
                <span>{expediente.observaciones_solicitante}</span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Espacio de trabajo principal: 2 columnas normales o Split-Screen 40/60 */}
      <div className={`${styles.workspace} ${isSplitOpen ? styles.workspaceSplit : ""}`}>
        {/* Columna izquierda: Checklist por excepción (+ Ficha cuando está Split-Screen) */}
        <div className={styles.leftColumn}>
          <div className={styles.sectionHeader}>
            <div className={styles.sectionTitleGroup}>
              <h2 className={styles.sectionTitle}>Checklist de requisitos documentales</h2>
              <p className={styles.sectionSub}>
                {totalDocs} {totalDocs === 1 ? "documento" : "documentos"} · Revisa los archivos
                foliados y registra solo las excepciones.
              </p>
            </div>

            <div className={styles.counterGroup}>
              <span className={styles.conformesPill}>
                {conformesCount} de {totalDocs} conformes
              </span>
              {observadosItems.length > 0 && (
                <span className={styles.observadosPill}>
                  {observadosItems.length}{" "}
                  {observadosItems.length === 1 ? "observado" : "observados"}
                </span>
              )}
            </div>
          </div>

          {totalDocs === 0 ? (
            <div className={styles.emptyDocs}>
              <FileText size={28} aria-hidden="true" />
              <strong>Sin documentos digitales adjuntos</strong>
              <p>
                Este expediente fue ingresado sin archivos digitalizados. Puedes emitir el
                dictamen directamente desde la barra inferior.
              </p>
            </div>
          ) : (
            <div className={styles.checklist}>
              {visorItems.map((item, idx) => {
                const { documento: doc, titulo, ordenLabel } = item;
                const isPreviewing = isSplitOpen && visorIndex === idx;
                const isEditingObs = obsDocId === doc.id;
                const isSaving = savingDocId === doc.id;
                const sizeText = formatBytes(doc.tamano_bytes);

                const numBoxClass =
                  doc.estado_calificacion === "CONFORME"
                    ? `${styles.docNumberBox} ${styles.docNumberConforme}`
                    : doc.estado_calificacion === "OBSERVADO"
                      ? `${styles.docNumberBox} ${styles.docNumberObservado}`
                      : doc.estado_calificacion === "NO_CUMPLE"
                        ? `${styles.docNumberBox} ${styles.docNumberNoCumple}`
                        : styles.docNumberBox;

                const cardClass = [
                  styles.docCard,
                  isPreviewing ? styles.docCardActive : "",
                  doc.estado_calificacion === "OBSERVADO" ? styles.docCardObservado : "",
                  doc.estado_calificacion === "NO_CUMPLE" ? styles.docCardNoCumple : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <article key={doc.id} className={cardClass}>
                    <div className={styles.docTop}>
                      <div className={styles.docTopLeft}>
                        <span className={numBoxClass} aria-hidden="true">
                          {ordenLabel}
                        </span>
                        <div className={styles.docTitles}>
                          <h3 className={styles.docName}>{titulo}</h3>
                          <div className={styles.fileRow}>
                            <button
                              type="button"
                              className={styles.fileLinkBtn}
                              disabled={!doc.url_descarga}
                              onClick={() => setVisorIndex(idx)}
                            >
                              <FileText size={14} aria-hidden="true" />
                              <span>{doc.nombre_original || "archivo.pdf"}</span>
                            </button>
                            {sizeText && <span>({sizeText})</span>}
                            {doc.version > 1 && (
                              <span className={styles.versionTag}>
                                Subsanado · v{doc.version}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {doc.rango_folios && (
                        <span className={styles.folioPill}>{doc.rango_folios}</span>
                      )}
                    </div>

                    {/* Observación guardada */}
                    {doc.observacion_evaluador && !isEditingObs && (
                      <div
                        className={`${styles.savedObsBox} ${
                          doc.estado_calificacion === "NO_CUMPLE"
                            ? styles.savedObsBoxDanger
                            : ""
                        }`}
                      >
                        <MessageSquareWarning
                          size={15}
                          className="shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div>
                          <strong>
                            {doc.estado_calificacion === "NO_CUMPLE"
                              ? "No cumple:"
                              : "Observación registrada:"}
                          </strong>{" "}
                          {doc.observacion_evaluador}
                        </div>
                      </div>
                    )}

                    {/* Acciones por excepción */}
                    <div className={styles.docActions}>
                      <div className={styles.docActionsLeft}>
                        {!esFinalizado ? (
                          <button
                            type="button"
                            className={`${styles.btnConforme} ${
                              doc.estado_calificacion === "CONFORME"
                                ? styles.btnConformeActive
                                : ""
                            }`}
                            disabled={isSaving || doc.estado_calificacion === "CONFORME"}
                            onClick={() => void handleCalificarDocumento(doc, "CONFORME")}
                          >
                            {isSaving ? (
                              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                            ) : (
                              <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                            )}
                            <span>Conforme</span>
                          </button>
                        ) : (
                          <span
                            className={`${styles.statusBadge} ${
                              doc.estado_calificacion === "CONFORME"
                                ? styles.badgeAprobado
                                : doc.estado_calificacion === "OBSERVADO"
                                  ? styles.badgeObservado
                                  : doc.estado_calificacion === "NO_CUMPLE"
                                    ? styles.badgeRechazado
                                    : styles.badgeRegistrado
                            }`}
                          >
                            {doc.estado_calificacion === "CONFORME"
                              ? "Conforme"
                              : doc.estado_calificacion === "OBSERVADO"
                                ? "Observado"
                                : doc.estado_calificacion === "NO_CUMPLE"
                                  ? "No cumple"
                                  : "Pendiente"}
                          </span>
                        )}
                      </div>

                      <div className={styles.docActionsRight}>
                        <button
                          type="button"
                          className={`${styles.btnPreview} ${
                            isPreviewing ? styles.btnPreviewActive : ""
                          }`}
                          disabled={!doc.url_descarga}
                          onClick={() => setVisorIndex(isPreviewing ? null : idx)}
                        >
                          <Eye size={14} aria-hidden="true" />
                          <span>
                            {isPreviewing ? "Ocultar visor" : "Previsualizar documento"}
                          </span>
                        </button>

                        {!esFinalizado && (
                          <button
                            type="button"
                            className={`${styles.btnObservar} ${
                              isEditingObs ? styles.btnObservarOpen : ""
                            }`}
                            disabled={isSaving}
                            onClick={() => handleOpenInlineObservacion(doc)}
                          >
                            <MessageSquareWarning size={14} aria-hidden="true" />
                            <span>Observar Requisito</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Caja inline de observación técnica (solo al pulsar Observar Requisito) */}
                    {isEditingObs && !esFinalizado && (
                      <div className={styles.inlineObsForm}>
                        <div className={styles.inlineObsModes}>
                          <button
                            type="button"
                            className={`${styles.modeBtn} ${
                              obsTipo === "OBSERVADO" ? styles.modeBtnObsActive : ""
                            }`}
                            onClick={() => setObsTipo("OBSERVADO")}
                          >
                            Observado (Subsanable 48 h)
                          </button>
                          <button
                            type="button"
                            className={`${styles.modeBtn} ${
                              obsTipo === "NO_CUMPLE" ? styles.modeBtnFailActive : ""
                            }`}
                            onClick={() => setObsTipo("NO_CUMPLE")}
                          >
                            No cumple requisito
                          </button>
                        </div>

                        <textarea
                          className={styles.inlineTextarea}
                          placeholder="Indica con claridad qué debe corregir o volver a adjuntar el administrado…"
                          value={obsDraft}
                          onChange={(event) => {
                            setObsInlineError(null);
                            setObsDraft(event.target.value);
                          }}
                          disabled={isSaving}
                          aria-label={`Motivo técnico para ${titulo}`}
                        />

                        {obsInlineError && (
                          <p className={styles.inlineObsError} role="alert">
                            {obsInlineError}
                          </p>
                        )}

                        <div className={styles.inlineObsFooter}>
                          <button
                            type="button"
                            className={styles.btnInlineCancel}
                            disabled={isSaving}
                            onClick={() => {
                              setObsDocId(null);
                              setObsInlineError(null);
                            }}
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            className={styles.btnInlineSave}
                            disabled={isSaving}
                            onClick={() => void handleSaveInlineObservacion(doc)}
                          >
                            {isSaving && (
                              <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                            )}
                            <span>Guardar observación</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {/* Historial de trazabilidad debajo del checklist */}
          {trazabilidadDesc.length > 0 && (
            <section className={styles.sideCard} aria-label="Trazabilidad del expediente">
              <div className={styles.sideCardHead}>
                <span className={styles.sideKicker}>Trazabilidad del expediente</span>
                <span className={styles.folioCaption}>
                  Etapa {expediente.etapa_actual} de 5
                </span>
              </div>
              <ol className={styles.timelineList}>
                {trazabilidadDesc.map((evento) => (
                  <li key={evento.id} className={styles.timelineItem}>
                    <span className={styles.timelineDot} aria-hidden="true" />
                    <div className={styles.timelineContent}>
                      <span className={styles.timelineTitle}>{evento.titulo}</span>
                      {evento.descripcion && (
                        <span className={styles.timelineDesc}>{evento.descripcion}</span>
                      )}
                      <span className={styles.timelineDate}>
                        {formatDateTimeLima(evento.creado_en)} · Etapa {evento.etapa}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>

        {/* Columna derecha: Visor Split-Screen (60%) cuando está activo, o Ficha + Plazos */}
        {isSplitOpen && visorIndex !== null ? (
          <VisorSplitScreen
            items={visorItems}
            activeIndex={visorIndex}
            esFinalizado={esFinalizado}
            savingDocId={savingDocId}
            onSelectIndex={(nextIdx) => setVisorIndex(nextIdx)}
            onClose={() => setVisorIndex(null)}
            onMarcarConforme={(doc) => void handleCalificarDocumento(doc, "CONFORME")}
          />
        ) : (
          <aside className={styles.sideColumn} aria-label="Ficha del administrado y control de plazos">
            {/* Ficha del administrado */}
            <section className={styles.sideCard}>
              <div className={styles.sideCardHead}>
                <span className={styles.sideKicker}>Ficha del administrado</span>
                <span className={styles.reniecBadge}>
                  <ShieldCheck size={13} aria-hidden="true" /> RENIEC Verificado
                </span>
              </div>

              <div className={styles.personRow}>
                <span className={styles.personAvatar} aria-hidden="true">
                  {getInitials(expediente.nombre_administrado)}
                </span>
                <div className={styles.personMeta}>
                  <strong className={styles.personName}>
                    {expediente.nombre_administrado}
                  </strong>
                  <span className={styles.personDni}>DNI {expediente.dni_administrado}</span>
                </div>
              </div>

              {expediente.carrera_destino && (
                <div className={styles.carreraBox}>
                  <span>Carrera profesional / programa</span>
                  <strong>{expediente.carrera_destino}</strong>
                </div>
              )}

              <ul className={styles.contactList}>
                {expediente.correo_administrado && (
                  <li className={styles.contactItem}>
                    <Mail size={15} className="shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{expediente.correo_administrado}</span>
                  </li>
                )}
                {expediente.telefono_administrado && (
                  <li className={styles.contactItem}>
                    <Phone size={15} className="shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{expediente.telefono_administrado}</span>
                  </li>
                )}
                {expediente.sede_recepcion && (
                  <li className={styles.contactItem}>
                    <MapPin size={15} className="shrink-0 text-slate-400" aria-hidden="true" />
                    <span>{expediente.sede_recepcion.nombre}</span>
                  </li>
                )}
              </ul>
            </section>

            {/* Control de Plazos */}
            <section className={styles.sideCard}>
              <div className={styles.sideCardHead}>
                <span className={styles.sideKicker}>Control de plazos</span>
                <span className={styles.folioCaption}>
                  <Clock size={13} className="inline mr-1" aria-hidden="true" />
                  Día {expediente.dias_transcurridos} / {expediente.plazo_dias_habiles}
                </span>
              </div>

              <div className={styles.progressTrack} aria-label={`Avance de plazo ${porcentajePlazo}%`}>
                <div
                  className={`${styles.progressFill} ${
                    porcentajePlazo >= 90
                      ? styles.progressFillDanger
                      : porcentajePlazo >= 70
                        ? styles.progressFillWarn
                        : ""
                  }`}
                  style={{ width: `${porcentajePlazo}%` }}
                />
              </div>

              <div className={styles.plazoStats}>
                <div className={styles.plazoStat}>
                  <span>Fecha límite legal</span>
                  <strong>{formatDateLima(expediente.fecha_limite_legal)}</strong>
                </div>
                <div className={styles.plazoStat}>
                  <span>Plazo TUPA</span>
                  <strong>{expediente.plazo_dias_habiles} días hábiles</strong>
                </div>
              </div>

              {expediente.estado === "OBSERVADO" && expediente.fecha_limite_subsanacion && (
                <div className={styles.subsanacionAlert}>
                  <strong>Subsanación 48 h activa:</strong> el administrado tiene hasta el{" "}
                  <strong>{formatDateTimeLima(expediente.fecha_limite_subsanacion)}</strong>{" "}
                  para cargar documentos corregidos.
                </div>
              )}

              {!esFinalizado && totalDocs > 0 && (
                <button
                  type="button"
                  className={styles.btnResetChecklist}
                  disabled={!puedeRestablecer}
                  onClick={() => {
                    setModalError(null);
                    setModalTipo("confirmar-restablecer");
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Restablecer checklist</span>
                </button>
              )}
            </section>
          </aside>
        )}
      </div>

      {/* Sticky Action Bar Inferior */}
      <div className={styles.stickyBar} role="region" aria-label="Decisión del expediente">
        <div className={styles.stickyBarInner}>
          <div className={styles.stickyLeft}>
            <span className={styles.stickyTitle}>Decisión del expediente</span>
            <span className={styles.stickyMeta}>
              {esFinalizado
                ? `Finalizado (${ESTADO_LABELS[expediente.estado]}) el ${formatDateTimeLima(
                    expediente.fecha_resolucion
                  )}`
                : `${conformesCount} de ${totalDocs} conformes · ${observadosItems.length} observados · ${pendientesCount} pendientes`}
            </span>
          </div>

          <div className={styles.stickyActions}>
            {esFinalizado ? (
              <Link href="/dashboard" className={styles.btnDecisionAprobar}>
                Volver a bandeja
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  className={styles.btnDecisionObservar}
                  disabled={!puedeObservar}
                  title={
                    puedeObservar
                      ? "Enviar observaciones al administrado con plazo de 48h hábiles"
                      : "Marca al menos un documento como Observado para enviar observaciones"
                  }
                  onClick={() => {
                    setModalError(null);
                    setModalTipo("confirmar-observar");
                  }}
                >
                  <MessageSquareWarning size={16} aria-hidden="true" />
                  <span>Observar</span>
                </button>

                <button
                  type="button"
                  className={styles.btnDecisionRechazar}
                  onClick={() => {
                    setModalError(null);
                    setModalTipo("confirmar-rechazar");
                  }}
                >
                  <XCircle size={16} aria-hidden="true" />
                  <span>Rechazar</span>
                </button>

                <button
                  type="button"
                  className={styles.btnDecisionAprobar}
                  disabled={!puedeAprobar}
                  title={
                    puedeAprobar
                      ? "Aprobar expediente y finalizar en Etapa 5"
                      : "Todos los documentos deben estar conformes para aprobar"
                  }
                  onClick={() => {
                    setModalError(null);
                    setModalTipo("confirmar-aprobar");
                  }}
                >
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Aprobar</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Modales de confirmación y resultado */}
      <ModalesDictamen
        tipo={modalTipo}
        numeroExpediente={expediente.numero_expediente}
        observados={observadosItems}
        fechaLimiteSubsanacion={expediente.fecha_limite_subsanacion}
        submitting={modalSubmitting}
        errorMessage={modalError}
        onClose={() => {
          setModalError(null);
          setModalTipo(null);
        }}
        onConfirmAprobar={(comentario) => handleEmitirDictamen("APROBAR", comentario)}
        onConfirmObservar={(comentario) => handleEmitirDictamen("OBSERVAR", comentario)}
        onConfirmRechazar={(comentario) => handleEmitirDictamen("RECHAZAR", comentario)}
        onConfirmRestablecer={handleConfirmRestablecer}
        onConfirmMarcarConformes={executeMarcarTodosConformes}
      />
    </div>
  );
}
