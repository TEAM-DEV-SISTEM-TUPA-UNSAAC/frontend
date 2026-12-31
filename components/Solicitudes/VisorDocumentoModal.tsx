"use client";

import { useEffect, useRef, useState } from "react";
import { CircleAlert, Download, ExternalLink, FileText, Loader2, X } from "lucide-react";
import { ApiError } from "@/lib/api";
import { descargarDocumentoExpediente } from "@/lib/solicitudesApi";
import styles from "./VisorDocumentoModal.module.css";

export type FuenteDocumentoModal =
  | {
      tipo: "remoto";
      titulo: string;
      nombreOriginal: string;
      urlDescarga: string;
      clave?: string;
    }
  | {
      tipo: "local";
      titulo: string;
      archivo: File;
    };

interface VisorDocumentoModalProps {
  fuente: FuenteDocumentoModal | null;
  onCerrar: () => void;
}

interface EstadoCarga {
  key: string;
  estado: "cargando" | "listo" | "error";
  objectUrl: string;
  contentType: string;
  filename: string;
  errorMensaje: string;
}

function getSourceKey(fuente: FuenteDocumentoModal | null): string {
  if (!fuente) return "";
  if (fuente.tipo === "local") {
    return `local:${fuente.archivo.name}:${fuente.archivo.size}:${fuente.archivo.lastModified}`;
  }
  return `remoto:${fuente.urlDescarga}:${fuente.clave ?? ""}`;
}

export default function VisorDocumentoModal({ fuente, onCerrar }: VisorDocumentoModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [carga, setCarga] = useState<EstadoCarga | null>(null);
  const sourceKey = getSourceKey(fuente);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!fuente) {
      if (dialog.open) dialog.close();
      return;
    }

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (!dialog.open) {
      dialog.showModal();
    }

    const controller = new AbortController();
    let createdUrl = "";

    const cargar = async () => {
      if (fuente.tipo === "local") {
        createdUrl = URL.createObjectURL(fuente.archivo);
        const isImage = fuente.archivo.type.startsWith("image/");
        const contentType =
          fuente.archivo.type || (isImage ? "image/jpeg" : "application/pdf");
        return {
          objectUrl: createdUrl,
          contentType,
          filename: fuente.archivo.name,
        };
      }
      const { blob, contentType, filename } = await descargarDocumentoExpediente(
        fuente.urlDescarga,
        fuente.nombreOriginal,
        fuente.clave,
        { signal: controller.signal }
      );
      createdUrl = URL.createObjectURL(blob);
      return { objectUrl: createdUrl, contentType, filename };
    };

    void cargar()
      .then(({ objectUrl, contentType, filename }) => {
        if (controller.signal.aborted) {
          URL.revokeObjectURL(objectUrl);
          return;
        }
        setCarga({
          key: sourceKey,
          estado: "listo",
          objectUrl,
          contentType,
          filename,
          errorMensaje: "",
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setCarga({
          key: sourceKey,
          estado: "error",
          objectUrl: "",
          contentType: "",
          filename: fuente.tipo === "local" ? fuente.archivo.name : fuente.nombreOriginal,
          errorMensaje:
            error instanceof ApiError
              ? error.message
              : "No se pudo cargar el documento para vista previa.",
        });
      });

    return () => {
      controller.abort();
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
      previouslyFocused?.focus();
    };
  }, [fuente, sourceKey]);

  if (!fuente) return null;

  const activeCarga = carga?.key === sourceKey ? carga : null;
  const cargando = !activeCarga || activeCarga.estado === "cargando";
  const esImagen = activeCarga?.contentType.startsWith("image/") ?? false;
  const esPdf = activeCarga?.contentType === "application/pdf";

  function handleDownload() {
    if (!activeCarga?.objectUrl) return;
    const anchor = document.createElement("a");
    anchor.href = activeCarga.objectUrl;
    anchor.download = activeCarga.filename || "documento.pdf";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      onClose={onCerrar}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          dialogRef.current.close();
        }
      }}
      aria-labelledby="visor-doc-titulo"
    >
      <div className={styles.contenedor}>
        <header className={styles.cabecera}>
          <div className={styles.tituloGrupo}>
            <span className={styles.iconoDoc} aria-hidden="true">
              <FileText size={18} />
            </span>
            <div className={styles.textoGrupo}>
              <h2 id="visor-doc-titulo">{fuente.titulo}</h2>
              <p>{activeCarga?.filename || (fuente.tipo === "local" ? fuente.archivo.name : fuente.nombreOriginal)}</p>
            </div>
          </div>
          <div className={styles.acciones}>
            {activeCarga?.estado === "listo" && activeCarga.objectUrl && (
              <>
                <a
                  href={activeCarga.objectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.btnSecundario}
                  aria-label="Abrir documento en una pestaña nueva"
                >
                  <ExternalLink size={16} aria-hidden="true" />
                  <span>Abrir pestaña</span>
                </a>
                <button
                  type="button"
                  className={styles.btnPrimario}
                  onClick={handleDownload}
                  aria-label="Descargar documento"
                >
                  <Download size={16} aria-hidden="true" />
                  <span>Descargar</span>
                </button>
              </>
            )}
            <button
              type="button"
              className={styles.btnCerrar}
              onClick={() => dialogRef.current?.close()}
              aria-label="Cerrar vista previa"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className={styles.cuerpo}>
          {cargando && (
            <div className={styles.estadoCentro} role="status">
              <Loader2 size={28} className={styles.spinner} aria-hidden="true" />
              <p>Cargando documento del expediente…</p>
            </div>
          )}

          {activeCarga?.estado === "error" && (
            <div className={styles.estadoCentro} role="alert">
              <CircleAlert size={30} className={styles.iconoError} aria-hidden="true" />
              <p>{activeCarga.errorMensaje}</p>
            </div>
          )}

          {activeCarga?.estado === "listo" && activeCarga.objectUrl && (
            <>
              {esImagen ? (
                <div className={styles.imagenWrap}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeCarga.objectUrl}
                    alt={fuente.titulo}
                    className={styles.imagenPreview}
                  />
                </div>
              ) : esPdf ? (
                <iframe
                  src={activeCarga.objectUrl}
                  title={`Vista previa de ${fuente.titulo}`}
                  className={styles.iframePdf}
                />
              ) : (
                <div className={styles.estadoCentro}>
                  <FileText size={32} aria-hidden="true" />
                  <p>La vista previa integrada no está disponible para este formato.</p>
                  <button type="button" className={styles.btnPrimario} onClick={handleDownload}>
                    <Download size={16} aria-hidden="true" /> Descargar archivo
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
