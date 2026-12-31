"use client";

import { Landmark, ShieldCheck } from "lucide-react";
import CodigoQrSvg from "@/components/Solicitudes/CodigoQrSvg";
import {
  formatArancelExpediente,
  formatBytes,
  formatFechaHoraLima,
  formatFechaLargaLima,
  formatRangoFolios,
  getDocumentoTitulo,
  getEstadoDocumentoMeta,
  getEstadoExpedienteMeta,
} from "@/lib/solicitudesHelpers";
import type { RequisitoTUPA } from "@/types/catalogo";
import type { ExpedienteDetalle } from "@/types/solicitudes";
import styles from "./CargoImprimible.module.css";

interface CargoImprimibleProps {
  expediente: ExpedienteDetalle;
  requisitosMap: ReadonlyMap<number, RequisitoTUPA>;
  claveVisible: string | null;
  urlVerificacion: string;
  fechaEmision?: string;
}

export default function CargoImprimible({
  expediente,
  requisitosMap,
  claveVisible,
  urlVerificacion,
  fechaEmision,
}: CargoImprimibleProps) {
  const estadoMeta = getEstadoExpedienteMeta(expediente.estado);
  const arancel = formatArancelExpediente(
    expediente.monto_pagado,
    expediente.numero_operacion_pago
  );
  const canalTexto =
    expediente.canal_ingreso === "PRESENCIAL"
      ? "Ventanilla Presencial"
      : "Mesa de Partes Virtual";

  return (
    <article className={styles.hoja} aria-label={`Cargo oficial del expediente ${expediente.numero_expediente}`}>
      <header className={styles.cabecera}>
        <div className={styles.institucion}>
          <span className={styles.escudo} aria-hidden="true">
            <Landmark size={24} strokeWidth={2.1} />
          </span>
          <div>
            <p className={styles.uniNombre}>UNIVERSIDAD NACIONAL DE SAN ANTONIO ABAD DEL CUSCO</p>
            <p className={styles.uniSub}>
              Oficina de Mesa de Partes Digital · Texto Único de Procedimientos Administrativos (TUPA)
            </p>
          </div>
        </div>
        <div className={styles.tituloBloque}>
          <span className={styles.etiquetaOficial}>CONSTANCIA DE RECEPCIÓN TELEMÁTICA</span>
          <h1>CARGO OFICIAL DE EXPEDIENTE</h1>
        </div>
      </header>

      <section className={styles.heroGrid}>
        <div className={styles.identidad}>
          <div className={styles.codigoFila}>
            <div>
              <span className={styles.label}>NÚMERO OFICIAL DE EXPEDIENTE</span>
              <p className={styles.codigo}>{expediente.numero_expediente}</p>
            </div>
            <span className={styles.badgeEstado}>{estadoMeta.label}</span>
          </div>

          <dl className={styles.metaGrid}>
            <div>
              <dt>Clave de seguridad web</dt>
              <dd className={styles.mono}>{claveVisible || "Acceso autenticado"}</dd>
            </div>
            <div>
              <dt>Fecha y hora de recepción</dt>
              <dd>{formatFechaHoraLima(expediente.fecha_ingreso)}</dd>
            </div>
            <div>
              <dt>Canal de ingreso</dt>
              <dd>{canalTexto}</dd>
            </div>
            <div>
              <dt>Foliación total</dt>
              <dd>
                {expediente.total_folios || expediente.documentos.length}{" "}
                {(expediente.total_folios || expediente.documentos.length) === 1
                  ? "folio"
                  : "folios"}
              </dd>
            </div>
          </dl>
        </div>

        <div className={styles.qrBloque}>
          <div className={styles.qrMarco}>
            <CodigoQrSvg
              value={urlVerificacion}
              size={112}
              label={`Código QR de verificación del expediente ${expediente.numero_expediente}`}
            />
          </div>
          <p className={styles.qrTexto}>Escanea para verificar el estado en tiempo real</p>
        </div>
      </section>

      <section className={styles.seccion}>
        <h2>1. Procedimiento TUPA y Plazo Legal</h2>
        <div className={styles.procedimientoCaja}>
          <span className={styles.codProc}>Cód. {expediente.procedimiento.codigo}</span>
          <p className={styles.nomProc}>{expediente.procedimiento.denominacion}</p>
        </div>
        <dl className={styles.datosGrid}>
          <div>
            <dt>Unidad orgánica a cargo</dt>
            <dd>
              {expediente.unidad_actual
                ? `${expediente.unidad_actual.nombre}${
                    expediente.unidad_actual.sigla ? ` (${expediente.unidad_actual.sigla})` : ""
                  }`
                : "Mesa de Partes Central UNSAAC"}
            </dd>
          </div>
          <div>
            <dt>Derecho de tramitación</dt>
            <dd>{arancel}</dd>
          </div>
          <div>
            <dt>Plazo legal de atención</dt>
            <dd>
              {expediente.plazo_dias_habiles <= 0
                ? "Atención inmediata"
                : `${expediente.plazo_dias_habiles} ${
                    expediente.plazo_dias_habiles === 1 ? "día hábil" : "días hábiles"
                  } (Día ${expediente.dias_transcurridos} de ${expediente.plazo_dias_habiles})`}
            </dd>
          </div>
          <div>
            <dt>Fecha límite legal estimada</dt>
            <dd>{formatFechaLargaLima(expediente.fecha_limite_legal)}</dd>
          </div>
        </dl>
      </section>

      <section className={styles.seccion}>
        <h2>2. Datos del Administrado / Solicitante</h2>
        <dl className={styles.datosGrid}>
          <div>
            <dt>Nombres y apellidos</dt>
            <dd>{expediente.nombre_administrado || "—"}</dd>
          </div>
          <div>
            <dt>Documento de identidad</dt>
            <dd>{expediente.dni_administrado ? `DNI ${expediente.dni_administrado}` : "—"}</dd>
          </div>
          <div>
            <dt>Correo electrónico</dt>
            <dd>{expediente.correo_administrado || "—"}</dd>
          </div>
          <div>
            <dt>Teléfono de contacto</dt>
            <dd>{expediente.telefono_administrado || "—"}</dd>
          </div>
          {expediente.carrera_destino && (
            <div className={styles.fullSpan}>
              <dt>Programa académico / carrera de destino</dt>
              <dd>{expediente.carrera_destino}</dd>
            </div>
          )}
        </dl>
      </section>

      <section className={styles.seccion}>
        <h2>
          3. Relación de Documentos Adjuntos ({expediente.documentos.length}{" "}
          {expediente.documentos.length === 1 ? "archivo" : "archivos"})
        </h2>
        {expediente.documentos.length === 0 ? (
          <p className={styles.vacio}>No se registran archivos adjuntos en este expediente.</p>
        ) : (
          <table className={styles.tabla}>
            <thead>
              <tr>
                <th>#</th>
                <th>Requisito / Instrumento</th>
                <th>Archivo</th>
                <th>Folios</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {expediente.documentos.map((doc, idx) => {
                const docEstado = getEstadoDocumentoMeta(doc.estado_calificacion);
                return (
                  <tr key={doc.id}>
                    <td>{idx + 1}</td>
                    <td>{getDocumentoTitulo(doc, requisitosMap, idx)}</td>
                    <td className={styles.colArchivo}>
                      {doc.nombre_original}
                      <span className={styles.pesoArchivo}>
                        {" "}
                        ({formatBytes(doc.tamano_bytes)}
                        {doc.version > 1 ? ` · v${doc.version}` : ""})
                      </span>
                    </td>
                    <td>{formatRangoFolios(doc)}</td>
                    <td>{docEstado.label}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <footer className={styles.pie}>
        <div className={styles.avisoLegal}>
          <ShieldCheck size={16} aria-hidden="true" />
          <p>
            Constancia generada electrónicamente por el Portal TUPA Digital UNSAAC conforme al TUO
            de la Ley N.º 27444. Este cargo acredita la recepción del expediente y no implica la
            aprobación automática del trámite, la cual queda sujeta a calificación administrativa.
          </p>
        </div>
        <div className={styles.pieMeta}>
          <span>Verificación web: {urlVerificacion}</span>
          <span>Impreso: {fechaEmision || "Portal TUPA UNSAAC"}</span>
        </div>
      </footer>
    </article>
  );
}
