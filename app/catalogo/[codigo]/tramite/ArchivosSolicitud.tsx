"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, FileCheck2, FileUp, X } from "lucide-react";
import { ARCHIVO_PDF, ARCHIVO_VOUCHER } from "./wizardSolicitud";
import styles from "./wizard.module.css";

interface ArchivoSolicitudProps {
  etiqueta: string;
  limiteMb: number;
  archivo?: File;
  onArchivo: (archivo: File) => void;
  onVistaPrevia: (archivo: File) => void;
  esVoucher?: boolean;
}

export function esPdf(archivo: File) {
  return /\.pdf$/i.test(archivo.name) && (!archivo.type || archivo.type === "application/pdf");
}

export function ArchivoSolicitud({
  etiqueta, limiteMb, archivo, onArchivo, onVistaPrevia, esVoucher = false,
}: ArchivoSolicitudProps) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const formatos = esVoucher ? "PDF, JPG o PNG" : "PDF";
  const ingreso = useRef(0);

  async function seleccionar(archivos: FileList | null) {
    if (!archivos?.length) return;
    const actual = ++ingreso.current;
    if (archivos.length !== 1) {
      setError("Selecciona un solo archivo.");
      return;
    }
    const seleccionado = archivos[0];
    const pdf = esPdf(seleccionado);
    const imagen = esVoucher && (
      (/\.jpe?g$/i.test(seleccionado.name) && (!seleccionado.type || seleccionado.type === "image/jpeg"))
      || (/\.png$/i.test(seleccionado.name) && (!seleccionado.type || seleccionado.type === "image/png"))
    );
    if (!pdf && !imagen) {
      setError(`Adjunta un archivo en formato ${formatos}.`);
      return;
    }
    if (!seleccionado.size || seleccionado.size > limiteMb * 1024 * 1024) {
      setError(seleccionado.size ? `El archivo debe pesar hasta ${limiteMb} MB.` : "El archivo está vacío.");
      return;
    }
    if (pdf) {
      const encabezado = await seleccionado.slice(0, 5).text().catch(() => "");
      if (actual !== ingreso.current) return;
      if (encabezado !== "%PDF-") {
        setError("El archivo no contiene un PDF válido.");
        return;
      }
    }
    setError("");
    onArchivo(seleccionado);
  }

  return (
    <div className={styles.zonaArchivo}
      onDragOver={(evento) => { evento.preventDefault(); evento.dataTransfer.dropEffect = "copy"; }}
      onDrop={(evento) => { evento.preventDefault(); void seleccionar(evento.dataTransfer.files); }}>
      <input ref={input} type="file" hidden accept={esVoucher ? ARCHIVO_VOUCHER : ARCHIVO_PDF}
        aria-label={etiqueta} onChange={(evento) => {
          void seleccionar(evento.currentTarget.files);
          evento.currentTarget.value = "";
        }} />
      {archivo ? (
        <div className={styles.archivoListo}>
          <FileCheck2 size={21} aria-hidden="true" />
          <p>{archivo.name}</p>
          <div className={styles.accionesArchivo}>
            {esPdf(archivo) && (
              <button type="button" className={styles.botonTexto} onClick={() => onVistaPrevia(archivo)}>
                <Eye size={17} aria-hidden="true" /> Previsualizar
              </button>
            )}
            <button type="button" className={styles.botonTexto} onClick={() => input.current?.click()}>
              Reemplazar
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.zonaVacia}>
          <FileUp size={24} aria-hidden="true" />
          <p>Arrastra un archivo aquí</p>
          <p className={styles.secundario}>{formatos} · Hasta {limiteMb} MB</p>
          <button type="button" className={styles.botonSecundario} onClick={() => input.current?.click()}>
            Seleccionar archivo
          </button>
        </div>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
}

export function VistaPreviaPdf({ archivo, onCerrar }: { archivo: File; onCerrar: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const vista = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const modal = dialog.current;
    const marco = vista.current;
    if (!modal || !marco) return;
    const url = URL.createObjectURL(archivo);
    marco.src = url;
    if (!modal.open) modal.showModal();
    return () => URL.revokeObjectURL(url);
  }, [archivo]);

  return (
    <dialog
      className={styles.modal}
      ref={dialog}
      onClose={onCerrar}
      onClick={(event) => {
        if (event.target === dialog.current) {
          dialog.current.close();
        }
      }}
      aria-labelledby="titulo-vista-pdf"
    >
      <header>
        <h2 id="titulo-vista-pdf">{archivo.name}</h2>
        <button
          type="button"
          className={styles.botonSecundario}
          onClick={() => dialog.current?.close()}
          aria-label="Cerrar vista previa del documento"
        >
          <X size={18} aria-hidden="true" /> Cerrar
        </button>
      </header>
      <iframe ref={vista} title="Vista previa del PDF" />
    </dialog>
  );
}
