"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock,
  Copy,
  Download,
  Eye,
  FileCheck2,
  FileText,
  History,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import CargoImprimible from "@/components/Solicitudes/CargoImprimible";
import VisorDocumentoModal from "@/components/Solicitudes/VisorDocumentoModal";
import type { FuenteDocumentoModal } from "@/components/Solicitudes/VisorDocumentoModal";
import { ApiError, getProcedimientoByCodigo } from "@/lib/api";
import { subscribeAuthChange } from "@/lib/auth";
import {
  descargarDocumentoExpediente,
  getExpedienteDetalle,
  getStoredAccessToken,
} from "@/lib/solicitudesApi";
import {
  buildTimelineEtapas,
  calcularTiempoRestante,
  formatArancelExpediente,
  formatBytes,
  formatFechaHoraLima,
  formatFechaLargaLima,
  formatRangoFolios,
  getDocumentoTitulo,
  getEstadoDocumentoMeta,
  getEstadoExpedienteMeta,
  indexRequisitos,
} from "@/lib/solicitudesHelpers";
import type { ProcedimientoDetalle } from "@/types/catalogo";
import type { DocumentoAdjunto, ExpedienteDetalle } from "@/types/solicitudes";
import styles from "./seguimiento.module.css";

interface SeguimientoExpedienteProps {
  codigo: string;
}

type ResultadoConsulta =
  | { key: string; tipo: "listo"; expediente: ExpedienteDetalle }
  | { key: string; tipo: "error"; status: number; mensaje: string };

const sinSuscripcion = () => () => {};
const getClientOrigin = () => window.location.origin;
const getServerOrigin = () => "https://tupa.unsaac.edu.pe";
const getClientTieneSesion = () => Boolean(getStoredAccessToken());
const getServerTieneSesion = () => false;

export default function SeguimientoExpediente({ codigo }: SeguimientoExpedienteProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const codigoNormalizado = decodeURIComponent(codigo).trim().toUpperCase();
  const esNuevo = searchParams.get("nuevo") === "1";
  const fueSubsanado = searchParams.get("subsanado") === "1";
  const autoImprimir = searchParams.get("imprimir") === "1";
  const claveUrl = (searchParams.get("clave") ?? "").trim().toUpperCase();

  const [claveManual, setClaveManual] = useState("");
  const [claveInput, setClaveInput] = useState(claveUrl);
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState<ResultadoConsulta | null>(null);
  const [procCache, setProcCache] = useState<{
    codigo: string;
    detalle: ProcedimientoDetalle;
  } | null>(null);

  const [copiadoCodigo, setCopiadoCodigo] = useState(false);
  const [copiadoClave, setCopiadoClave] = useState(false);
  const [etapaMovilAbierta, setEtapaMovilAbierta] = useState<number | null>(null);
  const [bitacoraAbierta, setBitacoraAbierta] = useState(false);
  const [visorFuente, setVisorFuente] = useState<FuenteDocumentoModal | null>(null);
  const [descargandoDocId, setDescargandoDocId] = useState<number | null>(null);
  const [errorDescargaDoc, setErrorDescargaDoc] = useState("");
  const [previewCargoAbierto, setPreviewCargoAbierto] = useState(false);
  const [ahoraMs, setAhoraMs] = useState(() => Date.now());

  const originActual = useSyncExternalStore(sinSuscripcion, getClientOrigin, getServerOrigin);
  const tieneSesion = useSyncExternalStore(
    subscribeAuthChange,
    getClientTieneSesion,
    getServerTieneSesion
  );

  const cargoDialogRef = useRef<HTMLDialogElement>(null);
  const yaAutoImprimio = useRef(false);

  const claveActiva = claveManual || claveUrl;
  const requestKey = `${codigoNormalizado}|${claveActiva}|${intento}`;
  const resultadoActual = resultado?.key === requestKey ? resultado : null;

  useEffect(() => {
    const controller = new AbortController();

    void getExpedienteDetalle(codigoNormalizado, claveActiva || undefined, {
      signal: controller.signal,
    })
      .then((expediente) => {
        if (controller.signal.aborted) return;
        setResultado({ key: requestKey, tipo: "listo", expediente });
        setEtapaMovilAbierta(expediente.etapa_actual || 1);

        void getProcedimientoByCodigo(expediente.procedimiento.codigo, {
          signal: controller.signal,
        })
          .then((proc) => {
            if (!controller.signal.aborted) {
              setProcCache({ codigo: expediente.procedimiento.codigo, detalle: proc });
            }
          })
          .catch(() => {
            // Enriquecimiento opcional; el seguimiento funciona aunque el detalle no esté disponible.
          });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError) {
          setResultado({
            key: requestKey,
            tipo: "error",
            status: error.status,
            mensaje: error.message,
          });
        } else {
          setResultado({
            key: requestKey,
            tipo: "error",
            status: 0,
            mensaje: "No pudimos cargar el detalle del expediente.",
          });
        }
      });

    return () => controller.abort();
  }, [codigoNormalizado, claveActiva, requestKey]);

  // Temporizador en vivo solo cuando el expediente está observado con plazo vigente
  useEffect(() => {
    if (
      resultadoActual?.tipo !== "listo" ||
      resultadoActual.expediente.estado !== "OBSERVADO" ||
      !resultadoActual.expediente.fecha_limite_subsanacion
    ) {
      return;
    }
    const interval = setInterval(() => setAhoraMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [resultadoActual]);

  // Soporte ?imprimir=1 (ej. lanzado desde "Descargar cargo" en Mis Solicitudes)
  useEffect(() => {
    if (!autoImprimir || resultadoActual?.tipo !== "listo" || yaAutoImprimio.current) return;
    yaAutoImprimio.current = true;
    const timer = setTimeout(() => {
      window.print();
    }, 250);
    return () => clearTimeout(timer);
  }, [autoImprimir, resultadoActual?.tipo]);

  // Control del modal de vista previa del Cargo QR
  useEffect(() => {
    const dialog = cargoDialogRef.current;
    if (!dialog) return;
    if (previewCargoAbierto) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [previewCargoAbierto]);

  const procedimientoDetalle =
    resultadoActual?.tipo === "listo" &&
    procCache?.codigo === resultadoActual.expediente.procedimiento.codigo
      ? procCache.detalle
      : null;

  const requisitosMap = useMemo(
    () => indexRequisitos(procedimientoDetalle?.requisitos),
    [procedimientoDetalle]
  );

  const copiarTexto = useCallback(async (texto: string, tipo: "codigo" | "clave") => {
    try {
      await navigator.clipboard.writeText(texto);
      if (tipo === "codigo") {
        setCopiadoCodigo(true);
        setTimeout(() => setCopiadoCodigo(false), 2000);
      } else {
        setCopiadoClave(true);
        setTimeout(() => setCopiadoClave(false), 2000);
      }
    } catch {
      // Clipboard no disponible en contexto inseguro
    }
  }, []);

  function handleConsultarConClave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizada = claveInput.replace(/\s+/g, "").toUpperCase();
    if (!normalizada) return;
    setClaveManual(normalizada);
    setIntento((prev) => prev + 1);
    router.replace(
      `/solicitudes/${encodeURIComponent(codigoNormalizado)}?clave=${encodeURIComponent(normalizada)}`
    );
  }

  function handleImprimirCargo() {
    setPreviewCargoAbierto(false);
    requestAnimationFrame(() => {
      window.print();
    });
  }

  async function handleDescargarDirecto(doc: DocumentoAdjunto, claveParaDescarga?: string) {
    if (!doc.url_descarga) return;
    setErrorDescargaDoc("");
    setDescargandoDocId(doc.id);
    try {
      const { blob, filename } = await descargarDocumentoExpediente(
        doc.url_descarga,
        doc.nombre_original,
        claveParaDescarga
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename || doc.nombre_original || "documento.pdf";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error: unknown) {
      setErrorDescargaDoc(
        error instanceof ApiError
          ? error.message
          : "No se pudo descargar el documento adjunto."
      );
    } finally {
      setDescargandoDocId(null);
    }
  }

  if (!resultadoActual) {
    return (
      <div className={styles.pagina} role="status" aria-label="Cargando expediente">
        <div className={styles.skeletonBar} style={{ width: "260px", height: "16px" }} />
        <div className={`${styles.card} ${styles.skeletonCard}`}>
          <div className={styles.skeletonBar} style={{ width: "42%", height: "28px" }} />
          <div className={styles.skeletonBar} style={{ width: "70%", height: "20px" }} />
          <div className={styles.skeletonBar} style={{ width: "55%", height: "14px" }} />
        </div>
        <div className={`${styles.card} ${styles.skeletonCard}`}>
          <div className={styles.skeletonBar} style={{ width: "35%", height: "22px" }} />
          <div className={styles.skeletonTimeline}>
            {[1, 2, 3, 4, 5].map((item) => (
              <div key={item} className={styles.skeletonStep} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (resultadoActual.tipo === "error") {
    const requiereAcceso =
      resultadoActual.status === 401 ||
      resultadoActual.status === 403 ||
      resultadoActual.status === 404;
    const nextUrl = `/solicitudes/${encodeURIComponent(codigoNormalizado)}`;

    return (
      <div className={styles.pagina}>
        <nav aria-label="Ruta de navegación" className={styles.migas}>
          <Link href="/">Inicio</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link href="/solicitudes">Mis Solicitudes</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">{codigoNormalizado}</span>
        </nav>

        <section className={styles.accesoCard} aria-labelledby="titulo-acceso">
          <div className={styles.accesoIcono} data-error={resultadoActual.status !== 401}>
            {resultadoActual.status === 401 ? (
              <KeyRound size={28} aria-hidden="true" />
            ) : (
              <CircleAlert size={28} aria-hidden="true" />
            )}
          </div>

          <h1 id="titulo-acceso">
            {resultadoActual.status === 401
              ? "Consulta de expediente protegida"
              : resultadoActual.status === 403
                ? "Acceso restringido a este expediente"
                : resultadoActual.status === 404
                  ? "No encontramos el expediente"
                  : resultadoActual.status === 429
                    ? "Demasiados intentos de consulta"
                    : "No pudimos cargar el seguimiento"}
          </h1>

          <p className={styles.accesoDesc}>
            {resultadoActual.status === 401
              ? `Para consultar el expediente ${codigoNormalizado}, ingresa la clave de seguridad que figura en tu cargo o inicia sesión con tu cuenta.`
              : resultadoActual.mensaje}
          </p>

          {requiereAcceso && (
            <form className={styles.claveForm} onSubmit={handleConsultarConClave}>
              <label htmlFor="clave-seguridad-input">Clave de seguridad web</label>
              <div className={styles.claveInputRow}>
                <input
                  id="clave-seguridad-input"
                  type="text"
                  value={claveInput}
                  onChange={(event) => setClaveInput(event.target.value.toUpperCase())}
                  placeholder="Ej. UNS-9284-SEC"
                  autoComplete="off"
                  spellCheck={false}
                  required
                />
                <button type="submit" className={styles.btnPrimario}>
                  Consultar expediente <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </form>
          )}

          <div className={styles.accesoAcciones}>
            {!tieneSesion && (
              <Link
                href={`/login?next=${encodeURIComponent(nextUrl)}`}
                className={styles.btnSecundario}
              >
                <Lock size={16} aria-hidden="true" /> Iniciar sesión
              </Link>
            )}
            <button
              type="button"
              className={styles.btnSecundario}
              onClick={() => setIntento((prev) => prev + 1)}
            >
              <RefreshCw size={16} aria-hidden="true" /> Reintentar
            </button>
            <Link href="/catalogo" className={styles.btnTexto}>
              <ArrowLeft size={16} aria-hidden="true" /> Volver al Catálogo TUPA
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const { expediente } = resultadoActual;
  const estadoMeta = getEstadoExpedienteMeta(expediente.estado);
  const etapas = buildTimelineEtapas(expediente);
  const claveVisible = expediente.clave_seguridad || claveActiva || null;
  const arancelTexto = formatArancelExpediente(
    expediente.monto_pagado,
    expediente.numero_operacion_pago
  );
  const esObservado = expediente.estado === "OBSERVADO";
  const esFinalizado = expediente.estado === "APROBADO" || expediente.estado === "RECHAZADO";
  const docsObservados = expediente.documentos.filter(
    (doc) => doc.estado_calificacion === "OBSERVADO"
  );
  const tiempoSubsanacion = esObservado
    ? calcularTiempoRestante(expediente.fecha_limite_subsanacion, ahoraMs)
    : null;

  const plazoTotal = expediente.plazo_dias_habiles;
  const diasUsados = Math.max(0, expediente.dias_transcurridos);
  const porcentajePlazo =
    plazoTotal > 0 ? Math.min(100, Math.round((diasUsados / plazoTotal) * 100)) : 100;
  const tonoPlazo =
    expediente.estado === "APROBADO"
      ? "green"
      : expediente.estado === "RECHAZADO"
        ? "red"
        : esObservado || porcentajePlazo >= 80
          ? "amber"
          : "blue";

  const rutaBase = `/solicitudes/${encodeURIComponent(expediente.numero_expediente)}`;
  const urlVerificacion = `${originActual}${rutaBase}${
    claveVisible ? `?clave=${encodeURIComponent(claveVisible)}` : ""
  }`;
  const rutaSubsanar = `${rutaBase}/subsanar`;
  const fechaEmisionCargo = formatFechaHoraLima(new Date(ahoraMs).toISOString());

  return (
    <>
      <div className={`${styles.pagina} ${styles.noPrint}`}>
        {/* Breadcrumb Desktop */}
        <nav aria-label="Ruta de navegación" className={styles.migas}>
          <Link href="/">Inicio</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link href="/solicitudes">Mis Solicitudes</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">Expediente {expediente.numero_expediente}</span>
        </nav>

        {/* Encabezado compacto Mobile 390px (fiel a 213425.png) */}
        <div className={styles.mobileIntro}>
          <p className={styles.mobileEyebrow}>
            {expediente.canal_ingreso === "PRESENCIAL"
              ? "MESA DE PARTES PRESENCIAL"
              : "MESA DE PARTES VIRTUAL"}
          </p>
          <h1 className={styles.mobileTitle}>Seguimiento de expediente</h1>
          <p className={styles.mobileSubtitle}>
            {esNuevo
              ? "Solicitud de trámite registrada · Portal TUPA UNSAAC"
              : estadoMeta.descripcionCorta}
          </p>
        </div>

        {/* Banner de éxito tras creación desde Wizard (?nuevo=1) o subsanación (?subsanado=1) */}
        {esNuevo && (
          <section className={styles.bannerExito} role="status" aria-live="polite">
            <div className={styles.bannerExitoIzq}>
              <span className={styles.bannerExitoIcono} aria-hidden="true">
                <CheckCircle2 size={24} />
              </span>
              <div>
                <div className={styles.bannerExitoTituloFila}>
                  <h2>¡Solicitud de Trámite Registrada con Éxito!</h2>
                  <span className={styles.chipPortal}>PORTAL TUPA DIGITAL · UNSAAC</span>
                </div>
                <p>
                  Su expediente virtual ha sido generado formalmente e ingresado a la Mesa de
                  Partes Digital para su calificación preliminar e inspección administrativa
                  reglamentaria.
                </p>
              </div>
            </div>
            <span className={styles.chipFirmado}>
              <ShieldCheck size={15} aria-hidden="true" />
              Tramitación Firmada Digitalmente
            </span>
          </section>
        )}

        {!esNuevo && fueSubsanado && (
          <section className={styles.bannerExito} role="status" aria-live="polite">
            <div className={styles.bannerExitoIzq}>
              <span className={styles.bannerExitoIcono} aria-hidden="true">
                <CheckCircle2 size={24} />
              </span>
              <div>
                <h2>¡Subsanación Enviada con Éxito!</h2>
                <p>
                  Los documentos observados fueron reemplazados correctamente y su expediente
                  retornó a evaluación en la unidad orgánica competente.
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Banner de acción requerida cuando el expediente está OBSERVADO */}
        {esObservado && (
          <section
            className={`${styles.bannerObservado} ${
              tiempoSubsanacion?.vencido ? styles.bannerVencido : ""
            }`}
            role="alert"
          >
            <div className={styles.bannerObservadoInfo}>
              <span className={styles.bannerObservadoIcono} aria-hidden="true">
                <AlertTriangle size={22} />
              </span>
              <div>
                <div className={styles.bannerObsTituloFila}>
                  <h2>
                    {tiempoSubsanacion?.vencido
                      ? "Plazo de subsanación vencido (48h hábiles)"
                      : `Tu expediente requiere subsanación (${docsObservados.length || 1} ${
                          (docsObservados.length || 1) === 1 ? "documento" : "documentos"
                        })`}
                  </h2>
                  {tiempoSubsanacion && !tiempoSubsanacion.vencido && (
                    <span className={styles.countdownPill}>
                      <Clock size={14} aria-hidden="true" />
                      Restante: {tiempoSubsanacion.textoCorto}
                    </span>
                  )}
                </div>
                <p>
                  {expediente.resumen_observacion ||
                    "El evaluador registró observaciones en tu documentación. Revisa el detalle y reemplaza únicamente los requisitos observados."}
                </p>
                {expediente.fecha_limite_subsanacion && (
                  <p className={styles.obsFecha}>
                    Fecha límite de subsanación:{" "}
                    <strong>{formatFechaHoraLima(expediente.fecha_limite_subsanacion)}</strong>
                  </p>
                )}
              </div>
            </div>

            <div className={styles.bannerObservadoAccion}>
              {tieneSesion ? (
                <Link href={rutaSubsanar} className={styles.btnAmbar}>
                  {tiempoSubsanacion?.vencido ? "Ver detalle del plazo" : "Subsanar documentos"}{" "}
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : (
                <Link
                  href={`/login?next=${encodeURIComponent(rutaSubsanar)}`}
                  className={styles.btnAmbar}
                >
                  <Lock size={15} aria-hidden="true" /> Iniciar sesión para subsanar
                </Link>
              )}
            </div>
          </section>
        )}

        {/* Tarjeta principal de identidad del expediente + instrumentos de cargo */}
        <section className={styles.heroCard} aria-label="Resumen oficial del expediente">
          <div className={styles.heroMain}>
            <span className={styles.eyebrow}>NÚMERO OFICIAL DE EXPEDIENTE</span>
            <div className={styles.codigoRow}>
              <h2 className={styles.numeroExpediente}>{expediente.numero_expediente}</h2>
              <button
                type="button"
                className={styles.btnCopiar}
                onClick={() => void copiarTexto(expediente.numero_expediente, "codigo")}
                aria-label="Copiar número de expediente"
                title="Copiar número de expediente"
              >
                {copiadoCodigo ? (
                  <>
                    <Check size={15} aria-hidden="true" />
                    <span>Copiado</span>
                  </>
                ) : (
                  <Copy size={16} aria-hidden="true" />
                )}
              </button>
              <span className={`${styles.badgeEstado} ${styles[`tone_${estadoMeta.tone}`]}`}>
                <span className={styles.badgeDot} aria-hidden="true" />
                {estadoMeta.label}
              </span>
            </div>

            <div className={styles.procedimientoBox}>
              <span className={styles.procedimientoCod}>
                <FileText size={14} aria-hidden="true" />
                Procedimiento TUPA UNSAAC · Cód. {expediente.procedimiento.codigo}
              </span>
              <p className={styles.procedimientoNombre}>{expediente.procedimiento.denominacion}</p>
            </div>

            <dl className={styles.metaStrip}>
              <div>
                <dt>CLAVE DE SEGURIDAD</dt>
                <dd className={styles.claveDd}>
                  <span className={styles.monoStrong}>
                    {claveVisible || "Protegida (inicia sesión)"}
                  </span>
                  {claveVisible && (
                    <button
                      type="button"
                      className={styles.btnCopiarMini}
                      onClick={() => void copiarTexto(claveVisible, "clave")}
                      aria-label="Copiar clave de seguridad"
                      title="Copiar clave de seguridad"
                    >
                      {copiadoClave ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                  )}
                </dd>
              </div>
              <div>
                <dt>
                  {expediente.canal_ingreso === "PRESENCIAL"
                    ? "RECEPCIÓN PRESENCIAL"
                    : "RECEPCIÓN TELEMÁTICA"}
                </dt>
                <dd>{formatFechaHoraLima(expediente.fecha_ingreso)}</dd>
              </div>
              <div>
                <dt>ARANCEL LIQUIDADO</dt>
                <dd className={styles.arancelValor}>{arancelTexto}</dd>
              </div>
            </dl>
          </div>

          <aside className={styles.cargoPanel} aria-label="Instrumentos de cargo">
            <span className={styles.cargoLabel}>INSTRUMENTOS DE CARGO</span>
            <button
              type="button"
              className={styles.btnNavy}
              onClick={handleImprimirCargo}
            >
              <Download size={17} aria-hidden="true" />
              Descargar Cargo (PDF)
            </button>
            <button
              type="button"
              className={styles.btnOutline}
              onClick={handleImprimirCargo}
            >
              <Printer size={17} aria-hidden="true" />
              Imprimir Constancia
            </button>
            <button
              type="button"
              className={styles.btnPreviewCargo}
              onClick={() => setPreviewCargoAbierto(true)}
            >
              <QrCode size={15} aria-hidden="true" />
              Vista previa del Cargo con QR
            </button>
            <p className={styles.cargoNota}>
              Cargo con código QR de verificación para seguimiento web.
            </p>
          </aside>
        </section>

        {/* Timeline de Trazabilidad en 5 etapas (Desktop horizontal / Mobile colapsable) */}
        <section className={styles.card} aria-labelledby="titulo-trazabilidad">
          <div className={styles.timelineHeader}>
            <div>
              <span className={styles.eyebrowBlue}>TRAZABILIDAD EN TIEMPO REAL</span>
              <h2 id="titulo-trazabilidad" className={styles.sectionTitle}>
                Estado del Flujo Administrativo
              </h2>
            </div>
            <ul className={styles.leyenda} aria-label="Leyenda del flujo">
              <li>
                <span className={`${styles.leyendaDot} ${styles.dotCompletado}`} /> Completado
              </li>
              <li>
                <span className={`${styles.leyendaDot} ${styles.dotActivo}`} /> En Proceso Activo
              </li>
              <li>
                <span className={`${styles.leyendaDot} ${styles.dotPendiente}`} /> Etapas
                Posteriores
              </li>
            </ul>
          </div>

          {/* Vista Desktop: 5 etapas horizontales */}
          <ol className={styles.timelineDesktop}>
            {etapas.map((etapa) => {
              const estadoClase = etapa.rechazada
                ? styles.stepRechazado
                : etapa.observada
                  ? styles.stepObservado
                  : etapa.estado === "COMPLETADA"
                    ? styles.stepCompletado
                    : etapa.estado === "ACTUAL"
                      ? styles.stepActual
                      : styles.stepPendiente;

              const etiquetaEstado = etapa.rechazada
                ? "RECHAZADO"
                : etapa.observada
                  ? "OBSERVADO"
                  : etapa.estado === "COMPLETADA"
                    ? "CONCLUIDO"
                    : etapa.estado === "ACTUAL"
                      ? "EN CURSO"
                      : "PENDIENTE";

              return (
                <li key={etapa.etapa} className={`${styles.stepCard} ${estadoClase}`}>
                  <div className={styles.stepTop}>
                    <span className={styles.stepCircle} aria-hidden="true">
                      {etapa.estado === "COMPLETADA" && !etapa.rechazada ? (
                        <Check size={16} strokeWidth={2.6} />
                      ) : etapa.observada ? (
                        <AlertTriangle size={15} />
                      ) : etapa.rechazada ? (
                        <X size={16} />
                      ) : (
                        etapa.etapa
                      )}
                    </span>
                    <span className={styles.stepConnector} aria-hidden="true" />
                  </div>
                  <p className={styles.stepMeta}>
                    {etapa.etiquetaPaso} · <span>{etiquetaEstado}</span>
                  </p>
                  <h3 className={styles.stepTitle}>{etapa.titulo}</h3>
                  <p className={styles.stepDesc}>
                    {etapa.fecha && (
                      <strong className={styles.stepFecha}>
                        {formatFechaHoraLima(etapa.fecha)}.{" "}
                      </strong>
                    )}
                    {etapa.descripcion}
                  </p>
                </li>
              );
            })}
          </ol>

          {/* Vista Mobile 390px: lista vertical colapsable (fiel a 213425.png) */}
          <ol className={styles.timelineMobile}>
            {etapas.map((etapa) => {
              const abierta = etapaMovilAbierta === etapa.etapa;
              const estadoClase = etapa.rechazada
                ? styles.mStepRechazado
                : etapa.observada
                  ? styles.mStepObservado
                  : etapa.estado === "COMPLETADA"
                    ? styles.mStepCompletado
                    : etapa.estado === "ACTUAL"
                      ? styles.mStepActual
                      : styles.mStepPendiente;

              const textoEstado = etapa.rechazada
                ? "Rechazado"
                : etapa.observada
                  ? "Requiere subsanación"
                  : etapa.estado === "COMPLETADA"
                    ? "Completado"
                    : etapa.estado === "ACTUAL"
                      ? "En curso"
                      : "Pendiente";

              return (
                <li key={etapa.etapa} className={`${styles.mStepItem} ${estadoClase}`}>
                  <button
                    type="button"
                    className={styles.mStepTrigger}
                    aria-expanded={abierta}
                    aria-controls={`etapa-movil-${etapa.etapa}`}
                    onClick={() =>
                      setEtapaMovilAbierta((prev) =>
                        prev === etapa.etapa ? null : etapa.etapa
                      )
                    }
                  >
                    <span className={styles.mStepCircle} aria-hidden="true">
                      {etapa.estado === "COMPLETADA" && !etapa.rechazada ? (
                        <Check size={14} strokeWidth={2.6} />
                      ) : etapa.observada ? (
                        <AlertTriangle size={14} />
                      ) : (
                        etapa.etapa
                      )}
                    </span>
                    <span className={styles.mStepText}>
                      <strong>{etapa.titulo}</strong>
                      <small>{textoEstado}</small>
                    </span>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      className={`${styles.mChevron} ${abierta ? styles.mChevronOpen : ""}`}
                    />
                  </button>
                  {abierta && (
                    <div id={`etapa-movil-${etapa.etapa}`} className={styles.mStepBody}>
                      {etapa.fecha && (
                        <p className={styles.mStepDate}>{formatFechaHoraLima(etapa.fecha)}</p>
                      )}
                      <p>{etapa.descripcion}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Historial detallado de eventos registrados */}
          {expediente.trazabilidad.length > 0 && (
            <div className={styles.bitacoraWrap}>
              <button
                type="button"
                className={styles.bitacoraToggle}
                aria-expanded={bitacoraAbierta}
                aria-controls="bitacora-movimientos"
                onClick={() => setBitacoraAbierta((open) => !open)}
              >
                <History size={15} aria-hidden="true" />
                <span>
                  {bitacoraAbierta
                    ? "Ocultar bitácora detallada"
                    : `Ver bitácora detallada de movimientos (${expediente.trazabilidad.length})`}
                </span>
                <ChevronDown
                  size={15}
                  aria-hidden="true"
                  className={bitacoraAbierta ? styles.mChevronOpen : ""}
                />
              </button>

              {bitacoraAbierta && (
                <ol id="bitacora-movimientos" className={styles.bitacoraLista}>
                  {expediente.trazabilidad.map((ev) => (
                    <li key={ev.id} className={styles.bitacoraItem}>
                      <div className={styles.bitacoraTop}>
                        <strong>
                          Etapa {ev.etapa} · {ev.titulo}
                        </strong>
                        <time dateTime={ev.creado_en}>{formatFechaHoraLima(ev.creado_en)}</time>
                      </div>
                      {ev.descripcion && <p>{ev.descripcion}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </section>

        {/* Grilla principal de 2 columnas */}
        <div className={styles.contentGrid}>
          <div className={styles.leftCol}>
            {/* Datos del solicitante */}
            <section className={styles.card} aria-labelledby="titulo-solicitante">
              <div className={styles.cardHeader}>
                <h2 id="titulo-solicitante" className={styles.cardTitle}>
                  <UserRound size={18} aria-hidden="true" />
                  Datos del Solicitante Registrado
                </h2>
                {/^\d{8}$/.test(expediente.dni_administrado) && (
                  <span className={styles.badgeReniec}>
                    <ShieldCheck size={13} aria-hidden="true" /> Validado RENIEC
                  </span>
                )}
              </div>

              <dl className={styles.infoGrid}>
                <div className={styles.infoTile}>
                  <dt>NOMBRES Y APELLIDOS</dt>
                  <dd>{expediente.nombre_administrado || "No registrado"}</dd>
                </div>
                <div className={styles.infoTile}>
                  <dt>DOCUMENTO DE IDENTIDAD</dt>
                  <dd>
                    {expediente.dni_administrado
                      ? `DNI ${expediente.dni_administrado}`
                      : "No registrado"}
                  </dd>
                </div>
                <div className={styles.infoTile}>
                  <dt>
                    {expediente.carrera_destino
                      ? "PROGRAMA ACADÉMICO DE DESTINO"
                      : "TELÉFONO DE CONTACTO"}
                  </dt>
                  <dd>
                    {expediente.carrera_destino ||
                      expediente.telefono_administrado ||
                      "No registrado"}
                  </dd>
                </div>
                <div className={styles.infoTile}>
                  <dt>CORREO ELECTRÓNICO DE CONTACTO</dt>
                  <dd className={styles.correoTexto}>
                    {expediente.correo_administrado || "No registrado"}
                  </dd>
                </div>
                {expediente.carrera_destino && expediente.telefono_administrado && (
                  <div className={styles.infoTile}>
                    <dt>TELÉFONO DE CONTACTO</dt>
                    <dd>{expediente.telefono_administrado}</dd>
                  </div>
                )}
              </dl>

              {expediente.observaciones_solicitante && (
                <div className={styles.notaSolicitante}>
                  <span>Observación del solicitante:</span>{" "}
                  {expediente.observaciones_solicitante}
                </div>
              )}

              {expediente.aclaracion_ciudadano && (
                <div className={styles.notaAclaracion}>
                  <span>Aclaración de subsanación enviada:</span>{" "}
                  {expediente.aclaracion_ciudadano}
                </div>
              )}
            </section>

            {/* Instrumentos y documentos adjuntos */}
            <section className={styles.card} aria-labelledby="titulo-documentos">
              <div className={styles.cardHeader}>
                <div>
                  <h2 id="titulo-documentos" className={styles.cardTitle}>
                    <FileCheck2 size={18} aria-hidden="true" />
                    Instrumentos y Documentos Adjuntos
                  </h2>
                  <p className={styles.cardSubtitle}>
                    {expediente.documentos.length}{" "}
                    {expediente.documentos.length === 1
                      ? "archivo depositado y foliado"
                      : "archivos depositados y foliados"}{" "}
                    digitalmente en Mesa de Partes ({expediente.total_folios || expediente.documentos.length}{" "}
                    {(expediente.total_folios || expediente.documentos.length) === 1
                      ? "folio"
                      : "folios"}
                    ).
                  </p>
                </div>
                <span className={styles.badgeCount}>
                  {expediente.documentos.length}{" "}
                  {expediente.documentos.length === 1 ? "Documento" : "Documentos"}
                </span>
              </div>

              {errorDescargaDoc && (
                <p className={styles.errorInline} role="alert">
                  <CircleAlert size={16} aria-hidden="true" /> {errorDescargaDoc}
                </p>
              )}

              {expediente.documentos.length === 0 ? (
                <p className={styles.emptyDocs}>
                  Este expediente no registra archivos digitales adjuntos.
                </p>
              ) : (
                <ul className={styles.docList}>
                  {expediente.documentos.map((doc, idx) => {
                    const titulo = getDocumentoTitulo(doc, requisitosMap, idx);
                    const docMeta = getEstadoDocumentoMeta(doc.estado_calificacion);
                    const esVoucher = doc.tipo_adjunto === "VOUCHER";
                    const docObservado = doc.estado_calificacion === "OBSERVADO";

                    return (
                      <li
                        key={doc.id}
                        className={`${styles.docItem} ${docObservado ? styles.docItemObs : ""}`}
                      >
                        <div className={styles.docMain}>
                          <span
                            className={`${styles.docIcon} ${
                              docObservado ? styles.docIconObs : ""
                            }`}
                            aria-hidden="true"
                          >
                            {esVoucher ? <Receipt size={18} /> : <FileText size={18} />}
                          </span>
                          <div className={styles.docInfo}>
                            <div className={styles.docTitleRow}>
                              <h3>{titulo}</h3>
                              <span
                                className={`${styles.docBadge} ${styles[`doc_${docMeta.tone}`]}`}
                              >
                                {docMeta.label}
                              </span>
                            </div>
                            <p className={styles.docMeta}>
                              <span>{doc.nombre_original || "archivo.pdf"}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatBytes(doc.tamano_bytes)}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatRangoFolios(doc)}</span>
                              {doc.version > 1 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className={styles.versionTag}>v{doc.version}</span>
                                </>
                              )}
                            </p>
                            {doc.observacion_evaluador && (
                              <p className={styles.docObservacion}>
                                <AlertTriangle size={14} aria-hidden="true" />
                                <span>
                                  <strong>Observación:</strong> {doc.observacion_evaluador}
                                </span>
                              </p>
                            )}
                          </div>
                        </div>

                        {doc.url_descarga && (
                          <div className={styles.docActions}>
                            <button
                              type="button"
                              className={styles.btnVerDoc}
                              onClick={() =>
                                setVisorFuente({
                                  tipo: "remoto",
                                  titulo,
                                  nombreOriginal: doc.nombre_original || "documento.pdf",
                                  urlDescarga: doc.url_descarga ?? "",
                                  clave: claveVisible ?? undefined,
                                })
                              }
                            >
                              <Eye size={15} aria-hidden="true" />
                              Ver documento
                            </button>
                            <button
                              type="button"
                              className={styles.btnIconDownload}
                              disabled={descargandoDocId === doc.id}
                              onClick={() =>
                                void handleDescargarDirecto(doc, claveVisible ?? undefined)
                              }
                              aria-label={`Descargar ${titulo}`}
                              title="Descargar archivo"
                            >
                              <Download size={15} aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          <aside className={styles.rightCol}>
            {/* Plazo Legal de Calificación */}
            <section className={styles.card} aria-labelledby="titulo-plazo">
              <h2 id="titulo-plazo" className={styles.cardTitle}>
                <Clock size={18} aria-hidden="true" />
                Plazo Legal de Calificación
              </h2>

              <div className={styles.plazoBox}>
                <div className={styles.plazoTop}>
                  <span>TÉRMINO ADMINISTRATIVO</span>
                  <strong>
                    {plazoTotal <= 0
                      ? "Atención inmediata"
                      : esFinalizado
                        ? `Resuelto (${diasUsados} de ${plazoTotal} d.)`
                        : `Día ${diasUsados} de ${plazoTotal}`}
                  </strong>
                </div>

                <div
                  className={styles.progressTrack}
                  role="progressbar"
                  aria-label="Progreso del plazo legal"
                  aria-valuemin={0}
                  aria-valuemax={Math.max(1, plazoTotal)}
                  aria-valuenow={Math.min(diasUsados, Math.max(1, plazoTotal))}
                >
                  <div
                    className={`${styles.progressFill} ${styles[`fill_${tonoPlazo}`]}`}
                    style={{ width: `${Math.max(porcentajePlazo, 6)}%` }}
                  />
                </div>

                <div className={styles.plazoFoot}>
                  <span>
                    Plazo máximo:{" "}
                    <strong>
                      {plazoTotal <= 0
                        ? "Inmediato"
                        : `${plazoTotal} ${plazoTotal === 1 ? "día hábil" : "días hábiles"}`}
                    </strong>
                  </span>
                  <span>
                    {expediente.fecha_resolucion
                      ? `Resuelto: ${formatFechaLargaLima(expediente.fecha_resolucion)}`
                      : `Límite: ${formatFechaLargaLima(expediente.fecha_limite_legal)}`}
                  </span>
                </div>
              </div>

              <div className={styles.unidadBox}>
                <span className={styles.unidadIcon} aria-hidden="true">
                  <Building2 size={17} />
                </span>
                <div>
                  <p className={styles.unidadLabel}>Unidad Orgánica a Cargo Actualmente:</p>
                  <p className={styles.unidadNombre}>
                    {expediente.unidad_actual?.nombre ||
                      procedimientoDetalle?.unidad_responsable.nombre ||
                      "Mesa de Partes Central UNSAAC"}
                    {expediente.unidad_actual?.sigla
                      ? ` (${expediente.unidad_actual.sigla})`
                      : ""}
                  </p>
                  <p className={styles.unidadDireccion}>
                    Av. de la Cultura 733, Ciudad Universitaria Perayoc, Cusco
                  </p>
                </div>
              </div>
            </section>

            {/* Notificaciones Automáticas Activas */}
            <section className={styles.notifCard}>
              <div className={styles.notifHeader}>
                <Bell size={18} aria-hidden="true" />
                <h2>Notificaciones Automáticas Activas</h2>
              </div>
              <p>
                Recibirá notificaciones formales en su correo electrónico registrado y en su
                bandeja de Mis Solicitudes cada vez que su expediente registre un dictamen,
                observación o avance administrativo.
              </p>
            </section>

            {/* Canales de Orientación Ciudadana */}
            <section className={styles.card} aria-labelledby="titulo-orientacion">
              <h2 id="titulo-orientacion" className={styles.cardTitle}>
                Canales de Orientación Ciudadana
              </h2>
              <p className={styles.orientacionDesc}>
                Si requiere asistencia o tiene consultas sobre el seguimiento de su expediente,
                comuníquese con el equipo de soporte TUPA:
              </p>
              <div className={styles.canalItem}>
                <Phone size={16} aria-hidden="true" />
                <div>
                  <span>CENTRAL TELEFÓNICA</span>
                  <strong>(084) 604100 · Anexo 1042</strong>
                </div>
              </div>
              <div className={styles.canalItem}>
                <Mail size={16} aria-hidden="true" />
                <div>
                  <span>CORREO DE SOPORTE TUPA</span>
                  <strong>tupa_consultas@unsaac.edu.pe</strong>
                </div>
              </div>
              <Link href="/ayuda" className={styles.orientacionLink}>
                Ir a Ayuda y Orientación <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </section>
          </aside>
        </div>

        {/* Barra inferior de acciones */}
        <footer className={styles.bottomBar}>
          <Link href="/catalogo" className={styles.btnTexto}>
            <ArrowLeft size={16} aria-hidden="true" /> Volver al Catálogo TUPA
          </Link>
          <div className={styles.bottomActions}>
            <Link href="/solicitudes" className={styles.btnSecundario}>
              Ver todas Mis Solicitudes
            </Link>
            {esObservado && tieneSesion ? (
              <Link href={rutaSubsanar} className={styles.btnPrimario}>
                Subsanar Expediente <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ) : (
              <button
                type="button"
                className={styles.btnPrimario}
                onClick={handleImprimirCargo}
              >
                <Printer size={16} aria-hidden="true" /> Imprimir Cargo con QR
              </button>
            )}
          </div>
        </footer>
      </div>

      {/* Contenedor exclusivo para @media print: Cargo Oficial en 1 hoja A4 con QR */}
      <div className={styles.soloImpresion}>
        <CargoImprimible
          expediente={expediente}
          requisitosMap={requisitosMap}
          claveVisible={claveVisible}
          urlVerificacion={urlVerificacion}
          fechaEmision={fechaEmisionCargo}
        />
      </div>

      {/* Modal interactivo de Vista Previa del Cargo con QR */}
      <dialog
        ref={cargoDialogRef}
        className={`${styles.cargoModal} ${styles.noPrint}`}
        onClose={() => setPreviewCargoAbierto(false)}
        onClick={(event) => {
          if (event.target === cargoDialogRef.current) {
            setPreviewCargoAbierto(false);
          }
        }}
        aria-labelledby="titulo-preview-cargo"
      >
        <div className={styles.cargoModalInner}>
          <header className={styles.cargoModalHeader}>
            <div>
              <h2 id="titulo-preview-cargo">Vista previa del Cargo Oficial</h2>
              <p>Listo para imprimir o guardar como PDF en 1 página con código QR escaneable.</p>
            </div>
            <div className={styles.cargoModalBtns}>
              <button
                type="button"
                className={styles.btnPrimario}
                onClick={handleImprimirCargo}
              >
                <Printer size={16} aria-hidden="true" /> Imprimir / Guardar PDF
              </button>
              <button
                type="button"
                className={styles.btnCerrarModal}
                onClick={() => setPreviewCargoAbierto(false)}
                aria-label="Cerrar vista previa del cargo"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </header>
          <div className={styles.cargoModalBody}>
            <CargoImprimible
              expediente={expediente}
              requisitosMap={requisitosMap}
              claveVisible={claveVisible}
              urlVerificacion={urlVerificacion}
              fechaEmision={fechaEmisionCargo}
            />
          </div>
        </div>
      </dialog>

      {/* Visor modal de documentos adjuntos */}
      <VisorDocumentoModal fuente={visorFuente} onCerrar={() => setVisorFuente(null)} />
    </>
  );
}
