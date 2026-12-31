"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  Clock,
  Loader2,
  RotateCcw,
  X,
} from "lucide-react";
import type { DocumentoAdjunto } from "@/types/solicitudes";
import styles from "./ModalesDictamen.module.css";

export type ModalDictamenTipo =
  | null
  | "confirmar-aprobar"
  | "exito-aprobado"
  | "confirmar-observar"
  | "exito-observado"
  | "confirmar-rechazar"
  | "exito-rechazado"
  | "confirmar-restablecer"
  | "confirmar-marcar-conformes";

interface DocumentoObservadoResumen {
  documento: DocumentoAdjunto;
  titulo: string;
}

interface ModalesDictamenProps {
  tipo: ModalDictamenTipo;
  numeroExpediente: string;
  observados: readonly DocumentoObservadoResumen[];
  fechaLimiteSubsanacion: string | null;
  submitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConfirmAprobar: (comentario: string) => Promise<void>;
  onConfirmObservar: (comentario: string) => Promise<void>;
  onConfirmRechazar: (comentario: string) => Promise<void>;
  onConfirmRestablecer: () => Promise<void>;
  onConfirmMarcarConformes: () => Promise<void>;
}

function formatDateTimeLima(iso: string | null): string {
  if (!iso) return "48 horas hábiles desde la notificación";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ModalesDictamen({
  tipo,
  numeroExpediente,
  observados,
  fechaLimiteSubsanacion,
  submitting,
  errorMessage,
  onClose,
  onConfirmAprobar,
  onConfirmObservar,
  onConfirmRechazar,
  onConfirmRestablecer,
  onConfirmMarcarConformes,
}: ModalesDictamenProps) {
  const [comentario, setComentario] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!tipo) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [tipo, submitting, onClose]);

  if (!tipo) return null;

  const displayError = localError || errorMessage;

  function handleSafeClose() {
    if (submitting) return;
    setComentario("");
    setLocalError(null);
    onClose();
  }

  async function handleSubmitRechazar() {
    const limpio = comentario.trim();
    if (!limpio) {
      setLocalError("El sustento técnico es obligatorio para rechazar el expediente.");
      return;
    }
    setLocalError(null);
    await onConfirmRechazar(limpio);
    setComentario("");
  }

  async function handleSubmitAprobar() {
    setLocalError(null);
    await onConfirmAprobar(comentario.trim());
    setComentario("");
  }

  async function handleSubmitObservar() {
    setLocalError(null);
    await onConfirmObservar(comentario.trim());
    setComentario("");
  }

  return (
    <div
      className={styles.backdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleSafeClose();
        }
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-dictamen-titulo"
      >
        {/* 1. Confirmar Aprobación */}
        {tipo === "confirmar-aprobar" && (
          <>
            <div className={styles.iconRow}>
              <span className={`${styles.iconBadge} ${styles.iconSuccess}`} aria-hidden="true">
                <Check size={20} strokeWidth={2.5} />
              </span>
              <button
                type="button"
                className={styles.closeBtn}
                disabled={submitting}
                onClick={handleSafeClose}
                aria-label="Cerrar modal"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <h2 id="modal-dictamen-titulo" className={styles.title}>
              Confirmar aprobación
            </h2>
            <p className={styles.description}>
              Todos los requisitos documentales están conformes. Al confirmar, el expediente{" "}
              <strong>{numeroExpediente}</strong> pasará a estado <strong>Aprobado</strong> y
              se completará la trazabilidad hasta Etapa 5.
            </p>
            <div className={styles.field}>
              <label htmlFor="dictamen-aprobar-comentario" className={styles.fieldLabel}>
                Nota de dictamen o resolución (opcional)
              </label>
              <textarea
                id="dictamen-aprobar-comentario"
                className={styles.textarea}
                placeholder="Ej. Documentación verificada conforme al Compendio TUPA UNSAAC."
                value={comentario}
                onChange={(event) => setComentario(event.target.value)}
                disabled={submitting}
              />
            </div>
            {displayError && (
              <div className={styles.errorBox} role="alert">
                {displayError}
              </div>
            )}
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.btnCancel}
                disabled={submitting}
                onClick={handleSafeClose}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={submitting}
                onClick={() => void handleSubmitAprobar()}
              >
                {submitting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                <span>Aprobar expediente</span>
              </button>
            </div>
          </>
        )}

        {/* 2. Éxito: Expediente aprobado */}
        {tipo === "exito-aprobado" && (
          <>
            <div className={styles.iconRow}>
              <span className={`${styles.iconBadge} ${styles.iconSuccess}`} aria-hidden="true">
                <Check size={20} strokeWidth={2.5} />
              </span>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={handleSafeClose}
                aria-label="Cerrar modal"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <h2 id="modal-dictamen-titulo" className={styles.title}>
              Expediente aprobado
            </h2>
            <p className={styles.description}>
              Se registró la aprobación del expediente <strong>{numeroExpediente}</strong> y se
              actualizó la trazabilidad oficial para notificación al administrado.
            </p>
            <div className={styles.footer}>
              <Link href="/dashboard" className={styles.btnCancel} onClick={handleSafeClose}>
                Ir a expedientes
              </Link>
              <button type="button" className={styles.btnPrimary} onClick={handleSafeClose}>
                Volver a la revisión
              </button>
            </div>
          </>
        )}

        {/* 3. Confirmar Enviar Observaciones (48h) */}
        {tipo === "confirmar-observar" && (
          <>
            <div className={styles.iconRow}>
              <span className={`${styles.iconBadge} ${styles.iconWarn}`} aria-hidden="true">
                <AlertTriangle size={20} />
              </span>
              <button
                type="button"
                className={styles.closeBtn}
                disabled={submitting}
                onClick={handleSafeClose}
                aria-label="Cerrar modal"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <h2 id="modal-dictamen-titulo" className={styles.title}>
              Enviar observaciones
            </h2>
            <p className={styles.description}>
              Las observaciones guardadas se incluirán en el requerimiento de subsanación del
              expediente <strong>{numeroExpediente}</strong>:
            </p>

            <ul className={styles.obsList}>
              {observados.map(({ documento, titulo }) => (
                <li key={documento.id} className={styles.obsItem}>
                  <strong>{titulo}</strong>
                  <span>{documento.observacion_evaluador || "Documento observado"}</span>
                </li>
              ))}
            </ul>

            <div className={styles.slaCallout}>
              <Clock size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                El sistema habilitará automáticamente una ventana legal de{" "}
                <strong>48 horas hábiles</strong> (excluyendo fines de semana y feriados) para
                que el administrado subsane desde su portal.
              </span>
            </div>

            <div className={styles.field}>
              <label htmlFor="dictamen-observar-comentario" className={styles.fieldLabel}>
                Indicaciones generales para el administrado (opcional)
              </label>
              <textarea
                id="dictamen-observar-comentario"
                className={styles.textarea}
                placeholder="Ej. Adjunte los documentos corregidos en formato PDF legible."
                value={comentario}
                onChange={(event) => setComentario(event.target.value)}
                disabled={submitting}
              />
            </div>

            {displayError && (
              <div className={styles.errorBox} role="alert">
                {displayError}
              </div>
            )}

            <div className={styles.footer}>
              <button
                type="button"
                className={styles.btnCancel}
                disabled={submitting}
                onClick={handleSafeClose}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={submitting}
                onClick={() => void handleSubmitObservar()}
              >
                {submitting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                <span>Enviar observaciones</span>
              </button>
            </div>
          </>
        )}

        {/* 4. Éxito: Observaciones enviadas */}
        {tipo === "exito-observado" && (
          <>
            <div className={styles.iconRow}>
              <span className={`${styles.iconBadge} ${styles.iconSuccess}`} aria-hidden="true">
                <Check size={20} strokeWidth={2.5} />
              </span>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={handleSafeClose}
                aria-label="Cerrar modal"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <h2 id="modal-dictamen-titulo" className={styles.title}>
              Observaciones enviadas
            </h2>
            <p className={styles.description}>
              Se registró el requerimiento de subsanación del expediente{" "}
              <strong>{numeroExpediente}</strong>. El administrado ya puede cargar los reemplazos
              desde su bandeja de seguimiento.
            </p>
            <div className={styles.deadlineResult}>
              <strong>Plazo límite de subsanación (48 h hábiles):</strong>{" "}
              {formatDateTimeLima(fechaLimiteSubsanacion)}
            </div>
            <div className={styles.footer}>
              <Link href="/dashboard" className={styles.btnCancel} onClick={handleSafeClose}>
                Ir a expedientes
              </Link>
              <button type="button" className={styles.btnPrimary} onClick={handleSafeClose}>
                Volver a la revisión
              </button>
            </div>
          </>
        )}

        {/* 5. Confirmar Rechazo (sustento obligatorio) */}
        {tipo === "confirmar-rechazar" && (
          <>
            <div className={styles.iconRow}>
              <span className={`${styles.iconBadge} ${styles.iconDanger}`} aria-hidden="true">
                <AlertTriangle size={20} />
              </span>
              <button
                type="button"
                className={styles.closeBtn}
                disabled={submitting}
                onClick={handleSafeClose}
                aria-label="Cerrar modal"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <h2 id="modal-dictamen-titulo" className={styles.title}>
              Rechazar expediente
            </h2>
            <p className={styles.description}>
              Confirma el rechazo definitivo del expediente <strong>{numeroExpediente}</strong>.
              El trámite quedará finalizado y el motivo quedará registrado en la trazabilidad.
            </p>
            <div className={styles.field}>
              <label htmlFor="dictamen-rechazar-comentario" className={styles.fieldLabel}>
                Sustento técnico / base normativa del rechazo *
              </label>
              <textarea
                id="dictamen-rechazar-comentario"
                className={styles.textarea}
                placeholder="Describe el incumplimiento normativo o causal del rechazo…"
                value={comentario}
                onChange={(event) => {
                  setLocalError(null);
                  setComentario(event.target.value);
                }}
                disabled={submitting}
                required
              />
            </div>
            {displayError && (
              <div className={styles.errorBox} role="alert">
                {displayError}
              </div>
            )}
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.btnCancel}
                disabled={submitting}
                onClick={handleSafeClose}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.btnDanger}
                disabled={submitting}
                onClick={() => void handleSubmitRechazar()}
              >
                {submitting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                <span>Confirmar rechazo</span>
              </button>
            </div>
          </>
        )}

        {/* 6. Éxito: Expediente rechazado */}
        {tipo === "exito-rechazado" && (
          <>
            <div className={styles.iconRow}>
              <span className={`${styles.iconBadge} ${styles.iconDanger}`} aria-hidden="true">
                <Check size={20} strokeWidth={2.5} />
              </span>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={handleSafeClose}
                aria-label="Cerrar modal"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <h2 id="modal-dictamen-titulo" className={styles.title}>
              Expediente rechazado
            </h2>
            <p className={styles.description}>
              Se registró el rechazo del expediente <strong>{numeroExpediente}</strong> y se
              notificó el sustento técnico en el historial del administrado.
            </p>
            <div className={styles.footer}>
              <Link href="/dashboard" className={styles.btnCancel} onClick={handleSafeClose}>
                Ir a expedientes
              </Link>
              <button type="button" className={styles.btnDanger} onClick={handleSafeClose}>
                Volver a la revisión
              </button>
            </div>
          </>
        )}

        {/* 7. Confirmar Marcar todos conformes (cuando existen observaciones guardadas) */}
        {tipo === "confirmar-marcar-conformes" && (
          <>
            <div className={styles.iconRow}>
              <span className={`${styles.iconBadge} ${styles.iconWarn}`} aria-hidden="true">
                <AlertTriangle size={20} />
              </span>
              <button
                type="button"
                className={styles.closeBtn}
                disabled={submitting}
                onClick={handleSafeClose}
                aria-label="Cerrar modal"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <h2 id="modal-dictamen-titulo" className={styles.title}>
              Marcar todos conformes
            </h2>
            <p className={styles.description}>
              Se quitarán las observaciones guardadas y se cerrarán los campos abiertos de este
              checklist para el expediente <strong>{numeroExpediente}</strong>.
            </p>
            {displayError && (
              <div className={styles.errorBox} role="alert">
                {displayError}
              </div>
            )}
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.btnCancel}
                disabled={submitting}
                onClick={handleSafeClose}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={submitting}
                onClick={() => void onConfirmMarcarConformes()}
              >
                {submitting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                <span>Marcar todos conformes</span>
              </button>
            </div>
          </>
        )}

        {/* 8. Confirmar Restablecer checklist */}
        {tipo === "confirmar-restablecer" && (
          <>
            <div className={styles.iconRow}>
              <span className={`${styles.iconBadge} ${styles.iconWarn}`} aria-hidden="true">
                <RotateCcw size={19} />
              </span>
              <button
                type="button"
                className={styles.closeBtn}
                disabled={submitting}
                onClick={handleSafeClose}
                aria-label="Cerrar modal"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <h2 id="modal-dictamen-titulo" className={styles.title}>
              Restablecer checklist
            </h2>
            <p className={styles.description}>
              Todos los documentos del expediente <strong>{numeroExpediente}</strong> volverán a
              estado <strong>Pendiente</strong> y se limpiarán las observaciones abiertas antes
              del dictamen final.
            </p>
            {displayError && (
              <div className={styles.errorBox} role="alert">
                {displayError}
              </div>
            )}
            <div className={styles.footer}>
              <button
                type="button"
                className={styles.btnCancel}
                disabled={submitting}
                onClick={handleSafeClose}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={submitting}
                onClick={() => void onConfirmRestablecer()}
              >
                {submitting && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                <span>Confirmar restablecimiento</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
