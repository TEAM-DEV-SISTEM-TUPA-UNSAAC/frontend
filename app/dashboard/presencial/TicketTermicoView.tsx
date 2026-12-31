"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  KeyRound,
  Landmark,
  Plus,
  Printer,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import CodigoBarrasSvg from "@/components/Solicitudes/CodigoBarrasSvg";
import { enmascararDocumento } from "@/lib/barcode";
import {
  formatArancelExpediente,
  formatFechaHoraLima,
  formatFechaLargaLima,
} from "@/lib/solicitudesHelpers";
import type { ExpedientePresencialCreado } from "@/types/adminPresencial";
import styles from "./presencial.module.css";

type FormatoImpresion = "80mm" | "a4";

interface TicketTermicoViewProps {
  expediente: ExpedientePresencialCreado;
  operadorNombre: string;
  onNuevaSolicitud: () => void;
}

export default function TicketTermicoView({
  expediente,
  operadorNombre,
  onNuevaSolicitud,
}: TicketTermicoViewProps) {
  const [formato, setFormato] = useState<FormatoImpresion>("80mm");
  const [copiadoClave, setCopiadoClave] = useState(false);

  const claveWeb = expediente.clave_seguridad ?? "—";
  const dniEnmascarado = enmascararDocumento(expediente.dni_administrado);
  const sedeEtiqueta = expediente.sede_recepcion
    ? expediente.sede_recepcion.es_filial
      ? `${expediente.sede_recepcion.ubicacion} (${expediente.sede_recepcion.unidad_presentacion})`
      : `${expediente.sede_recepcion.ubicacion} · ${expediente.sede_recepcion.unidad_presentacion}`
    : "Ciudad Universitaria · Mesa de Partes";
  const arancelTexto = formatArancelExpediente(
    expediente.monto_pagado,
    expediente.numero_operacion_pago
  );
  const seguimientoHref = expediente.clave_seguridad
    ? `/solicitudes/${encodeURIComponent(expediente.numero_expediente)}?clave=${encodeURIComponent(
        expediente.clave_seguridad
      )}`
    : `/solicitudes/${encodeURIComponent(expediente.numero_expediente)}`;

  async function copiarClave() {
    if (!expediente.clave_seguridad) return;
    try {
      await navigator.clipboard.writeText(expediente.clave_seguridad);
      setCopiadoClave(true);
      setTimeout(() => setCopiadoClave(false), 2000);
    } catch {
      // Clipboard no disponible en contexto inseguro
    }
  }

  return (
    <div className={styles.ticketStage}>
      {/* Banner de confirmación (oculto al imprimir) */}
      <section className={`${styles.successBanner} ${styles.noPrint}`} role="status">
        <span className={styles.successIcon} aria-hidden="true">
          <CheckCircle2 size={22} />
        </span>
        <div>
          <h2>Expediente presencial registrado exitosamente</h2>
          <p>
            Se generó el código oficial <strong>{expediente.numero_expediente}</strong> con clave
            web activa para seguimiento ciudadano en tiempo real.
          </p>
        </div>
      </section>

      <div className={styles.ticketWorkspace}>
        {/* Columna izquierda: Vista previa del Ticket (ÚNICO bloque visible en @media print) */}
        <div className={styles.ticketPreviewCanvas}>
          <article
            className={`${styles.ticketPaper} ${
              formato === "a4" ? styles.ticketPaperA4 : styles.ticketPaper80mm
            }`}
            aria-label={`Ticket de recepción del expediente ${expediente.numero_expediente}`}
          >
            {/* Encabezado UNSAAC Mesa de Partes */}
            <header className={styles.ticketHead}>
              <span className={styles.ticketBrandMark} aria-hidden="true">
                <Landmark size={18} strokeWidth={2.2} />
              </span>
              <p className={styles.ticketUni}>UNSAAC · MESA DE PARTES</p>
              <p className={styles.ticketUniSub}>
                Universidad Nacional de San Antonio Abad del Cusco
              </p>
              <span className={styles.ticketDocType}>CARGO DE RECEPCIÓN PRESENCIAL</span>
            </header>

            <hr className={styles.ticketDivider} />

            {/* Bloque N.º de Expediente + Código de Barras SVG */}
            <section className={styles.ticketExpBlock}>
              <span className={styles.ticketFieldLabel}>N.º DE EXPEDIENTE</span>
              <p className={styles.ticketExpNumber}>{expediente.numero_expediente}</p>
              <div className={styles.barcodeWrap}>
                <CodigoBarrasSvg
                  value={expediente.numero_expediente}
                  height={formato === "a4" ? 56 : 44}
                  label={`Código de barras del expediente ${expediente.numero_expediente}`}
                />
              </div>
            </section>

            <hr className={styles.ticketDivider} />

            {/* Datos principales del cargo */}
            <dl className={styles.ticketMetaList}>
              <div className={styles.ticketMetaRow}>
                <dt>Fecha y hora:</dt>
                <dd>{formatFechaHoraLima(expediente.fecha_ingreso)}</dd>
              </div>
              <div className={styles.ticketMetaRow}>
                <dt>Sede / Filial:</dt>
                <dd>{sedeEtiqueta}</dd>
              </div>
              <div className={styles.ticketMetaRow}>
                <dt>Solicitante:</dt>
                <dd>{expediente.nombre_administrado}</dd>
              </div>
              <div className={styles.ticketMetaRow}>
                <dt>DNI / Doc.:</dt>
                <dd className={styles.ticketMono}>{dniEnmascarado}</dd>
              </div>
              <div className={styles.ticketMetaRow}>
                <dt>Folios recibidos:</dt>
                <dd>
                  <strong>
                    {expediente.total_folios}{" "}
                    {expediente.total_folios === 1 ? "folio" : "folios"}
                  </strong>
                  {expediente.documentos.length > 0 ? " (digitalizado)" : " (físico)"}
                </dd>
              </div>
              <div className={styles.ticketMetaRow}>
                <dt>Derecho / Tasa:</dt>
                <dd>{arancelTexto}</dd>
              </div>
              {expediente.fecha_limite_legal && (
                <div className={styles.ticketMetaRow}>
                  <dt>Plazo legal est.:</dt>
                  <dd>{formatFechaLargaLima(expediente.fecha_limite_legal)}</dd>
                </div>
              )}
            </dl>

            <hr className={styles.ticketDivider} />

            {/* Procedimiento TUPA */}
            <section className={styles.ticketProcBlock}>
              <span className={styles.ticketFieldLabel}>PROCEDIMIENTO TUPA</span>
              <p className={styles.ticketProcCode}>{expediente.procedimiento.codigo}</p>
              <p className={styles.ticketProcName}>{expediente.procedimiento.denominacion}</p>
              {expediente.unidad_actual && (
                <p className={styles.ticketProcUnit}>
                  Derivado a: {expediente.unidad_actual.nombre}
                </p>
              )}
            </section>

            <hr className={styles.ticketDivider} />

            {/* Bloque destacado CLAVE WEB */}
            <section className={styles.ticketClaveBox} aria-label="Clave de seguridad web">
              <div className={styles.ticketClaveHeader}>
                <KeyRound size={14} aria-hidden="true" />
                <span>CLAVE WEB DE SEGUIMIENTO</span>
              </div>
              <p className={styles.ticketClaveValue}>{claveWeb}</p>
              <p className={styles.ticketClaveHint}>
                Consulta el estado de tu trámite en el Portal TUPA Digital con tu N.º de
                expediente y esta clave web.
              </p>
              {expediente.clave_seguridad && (
                <button
                  type="button"
                  className={`${styles.btnCopiarClave} ${styles.noPrint}`}
                  onClick={() => void copiarClave()}
                >
                  {copiadoClave ? (
                    <>
                      <Check size={13} aria-hidden="true" /> Clave copiada
                    </>
                  ) : (
                    <>
                      <Copy size={13} aria-hidden="true" /> Copiar clave web
                    </>
                  )}
                </button>
              )}
            </section>

            <footer className={styles.ticketFoot}>
              <p>Atendido por: {operadorNombre}</p>
              <p>
                Constancia emitida conforme al TUO de la Ley N.º 27444. Conserve este ticket
                hasta concluir su trámite.
              </p>
            </footer>
          </article>
        </div>

        {/* Columna derecha: Panel lateral de opciones e impresión (oculto en @media print) */}
        <aside
          className={`${styles.ticketOptionsPanel} ${styles.noPrint}`}
          aria-label="Opciones de impresión y siguientes acciones"
        >
          <div className={styles.optionsCard}>
            <h3>Formato de impresión</h3>
            <p className={styles.optionsHint}>
              Selecciona el tamaño de papel de la impresora conectada a tu ventanilla.
            </p>

            <div className={styles.formatSelector} role="radiogroup" aria-label="Formato de papel">
              <button
                type="button"
                role="radio"
                aria-checked={formato === "80mm"}
                className={`${styles.formatOption} ${
                  formato === "80mm" ? styles.formatOptionActive : ""
                }`}
                onClick={() => setFormato("80mm")}
              >
                <Receipt size={18} aria-hidden="true" />
                <div>
                  <strong>Ticket térmico · 80 mm</strong>
                  <span>Impresora térmica de ventanilla</span>
                </div>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={formato === "a4"}
                className={`${styles.formatOption} ${
                  formato === "a4" ? styles.formatOptionActive : ""
                }`}
                onClick={() => setFormato("a4")}
              >
                <FileText size={18} aria-hidden="true" />
                <div>
                  <strong>Hoja A4</strong>
                  <span>Impresora láser o inyección estándar</span>
                </div>
              </button>
            </div>

            <div className={styles.optionsActions}>
              <button
                type="button"
                className={styles.btnPrimario}
                onClick={() => window.print()}
              >
                <Printer size={17} aria-hidden="true" />
                <span>Imprimir ticket</span>
              </button>

              <button
                type="button"
                className={styles.btnSecundario}
                onClick={onNuevaSolicitud}
              >
                <Plus size={16} aria-hidden="true" />
                <span>Registrar otra solicitud</span>
              </button>

              <Link href={seguimientoHref} className={styles.btnSecundario}>
                <ExternalLink size={15} aria-hidden="true" />
                <span>Abrir seguimiento público</span>
              </Link>

              <Link href="/dashboard" className={styles.btnTexto}>
                <ArrowLeft size={15} aria-hidden="true" />
                <span>Volver a solicitudes</span>
              </Link>
            </div>
          </div>

          <div className={styles.tipCard}>
            <ShieldCheck size={17} aria-hidden="true" />
            <p>
              La clave web <strong>{claveWeb}</strong> ya está habilitada en la Consulta Rápida
              pública del portal ciudadano.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
