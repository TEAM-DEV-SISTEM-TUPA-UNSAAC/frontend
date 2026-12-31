"use client";

import { useEffect, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  Stamp,
  X,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import { descargarDocumentoExpediente } from "@/lib/solicitudesApi";
import type { DocumentoAdjunto, EstadoDocumento } from "@/types/solicitudes";
import styles from "./VisorSplitScreen.module.css";

export interface VisorDocumentoItem {
  documento: DocumentoAdjunto;
  titulo: string;
  ordenLabel: string;
}

interface VisorSplitScreenProps {
  items: readonly VisorDocumentoItem[];
  activeIndex: number;
  esFinalizado: boolean;
  savingDocId: number | null;
  onSelectIndex: (nextIndex: number) => void;
  onClose: () => void;
  onMarcarConforme?: (documento: DocumentoAdjunto) => void;
}

interface EstadoCarga {
  key: string;
  estado: "listo" | "error";
  objectUrl: string;
  contentType: string;
  filename: string;
  errorMensaje: string;
}

function getEstadoLabel(estado: EstadoDocumento): { text: string; className: string } {
  switch (estado) {
    case "CONFORME":
      return { text: "Conforme", className: styles.statusConforme };
    case "OBSERVADO":
      return { text: "Observado", className: styles.statusObservado };
    case "NO_CUMPLE":
      return { text: "No cumple", className: styles.statusNoCumple };
    default:
      return { text: "Pendiente", className: styles.statusPendiente };
  }
}

function formatFolioStamp(doc: DocumentoAdjunto): string {
  if (doc.rango_folios) return `UNSAAC · ${doc.rango_folios}`;
  if (doc.folio_inicio !== null && doc.folio_fin !== null) {
    return doc.folio_inicio === doc.folio_fin
      ? `UNSAAC · Folio ${String(doc.folio_inicio).padStart(3, "0")}`
      : `UNSAAC · Folios ${String(doc.folio_inicio).padStart(3, "0")}–${String(
          doc.folio_fin
        ).padStart(3, "0")}`;
  }
  return "UNSAAC · Documento foliado";
}

export default function VisorSplitScreen({
  items,
  activeIndex,
  esFinalizado,
  savingDocId,
  onSelectIndex,
  onClose,
  onMarcarConforme,
}: VisorSplitScreenProps) {
  const current = items[activeIndex];
  const [reloadNonce, setReloadNonce] = useState(0);
  const [carga, setCarga] = useState<EstadoCarga | null>(null);

  const urlDescarga = current?.documento.url_descarga ?? "";
  const nombreOriginal = current?.documento.nombre_original ?? "documento.pdf";
  const docId = current?.documento.id ?? 0;
  const docVersion = current?.documento.version ?? 1;
  const sourceKey = `${docId}:${docVersion}:${urlDescarga}:${reloadNonce}`;

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  useEffect(() => {
    if (!urlDescarga) return;

    const controller = new AbortController();
    let createdUrl = "";

    async function loadDocument() {
      try {
        const { blob, contentType, filename } = await descargarDocumentoExpediente(
          urlDescarga,
          nombreOriginal,
          undefined,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        createdUrl = URL.createObjectURL(blob);
        setCarga({
          key: sourceKey,
          estado: "listo",
          objectUrl: createdUrl,
          contentType,
          filename,
          errorMensaje: "",
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        setCarga({
          key: sourceKey,
          estado: "error",
          objectUrl: "",
          contentType: "",
          filename: nombreOriginal,
          errorMensaje:
            error instanceof ApiError
              ? error.detail
              : "No se pudo cargar el documento foliado para previsualización.",
        });
      }
    }

    void loadDocument();

    return () => {
      controller.abort();
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [urlDescarga, nombreOriginal, sourceKey]);

  if (!current) return null;

  const { documento, titulo, ordenLabel } = current;
  const activeCarga = carga?.key === sourceKey ? carga : null;
  const hasUrl = Boolean(urlDescarga);
  const cargando = hasUrl && !activeCarga;
  const esImagen = activeCarga?.contentType.startsWith("image/") ?? false;
  const esPdf = activeCarga?.contentType === "application/pdf";
  const estadoMeta = getEstadoLabel(documento.estado_calificacion);

  const canPrev = activeIndex > 0;
  const canNext = activeIndex < items.length - 1;
  const isSavingThis = savingDocId === documento.id;

  function handleDownloadIndividual() {
    if (!activeCarga?.objectUrl) return;
    const anchor = document.createElement("a");
    anchor.href = activeCarga.objectUrl;
    anchor.download = activeCarga.filename || nombreOriginal;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  return (
    <div
      className={styles.mobileOverlay}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <aside
        className={styles.panel}
        aria-label={`Visor documental: ${titulo}`}
      >
        <header className={styles.header}>
          <div className={styles.headerTop}>
            <div className={styles.titleBlock}>
              <div className={styles.docIndexRow}>
                <span className={styles.indexPill}>{ordenLabel}</span>
                <span className={styles.folioStamp}>
                  <Stamp size={12} aria-hidden="true" />
                  {formatFolioStamp(documento)}
                </span>
                {documento.version > 1 && (
                  <span className={styles.versionPill}>v{documento.version}</span>
                )}
              </div>
              <h2 className={styles.docTitle} title={titulo}>
                {titulo}
              </h2>
              <p className={styles.docFilename} title={nombreOriginal}>
                {activeCarga?.filename || nombreOriginal}
              </p>
            </div>

            <div className={styles.headerActions}>
              {activeCarga?.estado === "listo" && activeCarga.objectUrl && (
                <>
                  <a
                    href={activeCarga.objectUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.iconBtn}
                    title="Abrir en nueva pestaña"
                    aria-label="Abrir documento en nueva pestaña"
                  >
                    <ExternalLink size={16} aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={handleDownloadIndividual}
                    title="Descargar documento"
                    aria-label="Descargar documento individual"
                  >
                    <Download size={16} aria-hidden="true" />
                  </button>
                </>
              )}
              <button
                type="button"
                className={styles.iconBtn}
                onClick={onClose}
                title="Cerrar visor Split-Screen"
                aria-label="Cerrar visor documental"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className={styles.headerSub}>
            <span className={`${styles.statusPill} ${estadoMeta.className}`}>
              Estado: {estadoMeta.text}
            </span>

            {!esFinalizado &&
              onMarcarConforme &&
              documento.estado_calificacion !== "CONFORME" && (
                <button
                  type="button"
                  className={styles.quickConformeBtn}
                  disabled={isSavingThis}
                  onClick={() => onMarcarConforme(documento)}
                >
                  {isSavingThis ? (
                    <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Check size={13} aria-hidden="true" />
                  )}
                  <span>Marcar Conforme</span>
                </button>
              )}
          </div>
        </header>

        <div className={styles.body}>
          {!hasUrl ? (
            <div className={styles.centerState}>
              <FileText size={32} aria-hidden="true" />
              <p>Este registro no tiene un archivo digital adjunto disponible para previsualización.</p>
            </div>
          ) : cargando ? (
            <div className={styles.centerState} role="status" aria-live="polite">
              <Loader2 size={28} className="animate-spin text-sky-400" aria-hidden="true" />
              <p>Cargando documento foliado…</p>
            </div>
          ) : activeCarga?.estado === "error" ? (
            <div className={styles.centerState} role="alert">
              <CircleAlert size={30} className="text-rose-400" aria-hidden="true" />
              <p>{activeCarga.errorMensaje}</p>
              <button
                type="button"
                className={styles.retryBtn}
                onClick={() => setReloadNonce((n) => n + 1)}
              >
                <RefreshCw size={14} aria-hidden="true" /> Reintentar
              </button>
            </div>
          ) : activeCarga?.estado === "listo" && activeCarga.objectUrl ? (
            esImagen ? (
              <div className={styles.imageWrap}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeCarga.objectUrl}
                  alt={titulo}
                  className={styles.imagePreview}
                />
              </div>
            ) : esPdf ? (
              <iframe
                src={activeCarga.objectUrl}
                title={`Previsualización de ${titulo}`}
                className={styles.iframePdf}
              />
            ) : (
              <div className={styles.centerState}>
                <FileText size={32} aria-hidden="true" />
                <p>
                  El navegador no soporta vista previa integrada para este formato (
                  {activeCarga.contentType}).
                </p>
                <button
                  type="button"
                  className={styles.retryBtn}
                  onClick={handleDownloadIndividual}
                >
                  <Download size={14} aria-hidden="true" /> Descargar archivo
                </button>
              </div>
            )
          ) : null}
        </div>

        <footer className={styles.footer}>
          <button
            type="button"
            className={styles.navBtn}
            disabled={!canPrev}
            onClick={() => onSelectIndex(activeIndex - 1)}
          >
            <ChevronLeft size={15} aria-hidden="true" />
            <span className={styles.navBtnLabel}>Requisito anterior</span>
          </button>

          <span className={styles.counter}>
            {activeIndex + 1} de {items.length}
          </span>

          <button
            type="button"
            className={styles.navBtn}
            disabled={!canNext}
            onClick={() => onSelectIndex(activeIndex + 1)}
          >
            <span className={styles.navBtnLabel}>Siguiente requisito</span>
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </footer>
      </aside>
    </div>
  );
}
