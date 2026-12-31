"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock,
  Eye,
  FileCheck2,
  FileText,
  FileUp,
  HelpCircle,
  Loader2,
  Lock,
  MessageSquareText,
  Receipt,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import VisorDocumentoModal from "@/components/Solicitudes/VisorDocumentoModal";
import type { FuenteDocumentoModal } from "@/components/Solicitudes/VisorDocumentoModal";
import { ApiError, getProcedimientoByCodigo } from "@/lib/api";
import { subscribeAuthChange } from "@/lib/auth";
import {
  getExpedienteDetalle,
  getStoredAccessToken,
  subsanarExpediente,
} from "@/lib/solicitudesApi";
import {
  calcularTiempoRestante,
  formatBytes,
  formatFechaHoraLima,
  formatRangoFolios,
  getDocumentoLimiteMb,
  getDocumentoTitulo,
  getEstadoDocumentoMeta,
  indexRequisitos,
} from "@/lib/solicitudesHelpers";
import type { ProcedimientoDetalle } from "@/types/catalogo";
import type { DocumentoAdjunto, ExpedienteDetalle } from "@/types/solicitudes";
import styles from "./subsanar.module.css";

interface SubsanacionExpedienteProps {
  codigo: string;
}

type ResultadoCarga =
  | { key: string; tipo: "listo"; expediente: ExpedienteDetalle }
  | { key: string; tipo: "error"; status: number; mensaje: string };

const getClientAuthState = (): "autenticado" | "anonimo" =>
  getStoredAccessToken() ? "autenticado" : "anonimo";
const getServerAuthState = (): "cargando" => "cargando";

const MAX_ACLARACION_CHARS = 1000;
const ACCEPT_PDF = ".pdf,application/pdf";
const ACCEPT_VOUCHER = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";

async function validarArchivoCliente(
  archivo: File,
  esVoucher: boolean,
  limiteMb: number
): Promise<string | null> {
  const nombre = archivo.name.toLowerCase();
  const esPdf =
    nombre.endsWith(".pdf") && (!archivo.type || archivo.type === "application/pdf");
  const esJpg =
    esVoucher &&
    (nombre.endsWith(".jpg") || nombre.endsWith(".jpeg")) &&
    (!archivo.type || archivo.type === "image/jpeg");
  const esPng =
    esVoucher &&
    nombre.endsWith(".png") &&
    (!archivo.type || archivo.type === "image/png");

  if (!esPdf && !esJpg && !esPng) {
    return esVoucher
      ? "Adjunta un comprobante en formato PDF, JPG o PNG."
      : "Adjunta únicamente un archivo en formato PDF.";
  }

  if (!archivo.size || archivo.size > limiteMb * 1024 * 1024) {
    return archivo.size === 0
      ? "El archivo seleccionado está vacío."
      : `El archivo excede el límite permitido de ${limiteMb} MB.`;
  }

  try {
    const buffer = await archivo.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (esPdf) {
      const esFirmaPdf =
        bytes.length >= 5 &&
        bytes[0] === 0x25 && // %
        bytes[1] === 0x50 && // P
        bytes[2] === 0x44 && // D
        bytes[3] === 0x46 && // F
        bytes[4] === 0x2d; // -
      if (!esFirmaPdf) {
        return "El contenido del archivo no corresponde a un documento PDF válido.";
      }
    } else if (esJpg) {
      const esFirmaJpg =
        bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      if (!esFirmaJpg) {
        return "El contenido del archivo no corresponde a una imagen JPG válida.";
      }
    } else if (esPng) {
      const esFirmaPng =
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a;
      if (!esFirmaPng) {
        return "El contenido del archivo no corresponde a una imagen PNG válida.";
      }
    }
  } catch {
    return "No se pudo leer el archivo seleccionado. Intenta nuevamente.";
  }

  return null;
}

interface DropzoneReemplazoProps {
  doc: DocumentoAdjunto;
  titulo: string;
  limiteMb: number;
  archivo?: File;
  error?: string;
  disabled: boolean;
  onSeleccionar: (archivo: File) => void;
  onQuitar: () => void;
  onError: (mensaje: string) => void;
  onPrevisualizar: (archivo: File) => void;
}

function DropzoneReemplazo({
  doc,
  titulo,
  limiteMb,
  archivo,
  error,
  disabled,
  onSeleccionar,
  onQuitar,
  onError,
  onPrevisualizar,
}: DropzoneReemplazoProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const esVoucher = doc.tipo_adjunto === "VOUCHER";
  const formatosTexto = esVoucher ? "PDF, JPG o PNG" : "PDF";

  async function procesarLista(files: FileList | null) {
    if (disabled || !files || files.length === 0) return;
    if (files.length > 1) {
      onError("Selecciona un único archivo para reemplazar este requisito.");
      return;
    }
    const seleccionado = files[0];
    const mensajeError = await validarArchivoCliente(seleccionado, esVoucher, limiteMb);
    if (mensajeError) {
      onError(mensajeError);
      return;
    }
    onError("");
    onSeleccionar(seleccionado);
  }

  return (
    <div className={styles.dropzoneWrap}>
      <input
        ref={inputRef}
        type="file"
        hidden
        disabled={disabled}
        accept={esVoucher ? ACCEPT_VOUCHER : ACCEPT_PDF}
        aria-label={`Adjuntar reemplazo para ${titulo}`}
        onChange={(event) => {
          void procesarLista(event.currentTarget.files);
          event.currentTarget.value = "";
        }}
      />

      {archivo ? (
        <div className={styles.archivoNuevoBox}>
          <div className={styles.archivoNuevoInfo}>
            <span className={styles.archivoNuevoIcon} aria-hidden="true">
              <FileCheck2 size={20} />
            </span>
            <div className={styles.archivoNuevoTextos}>
              <p className={styles.archivoNuevoNombre}>{archivo.name}</p>
              <p className={styles.archivoNuevoMeta}>
                {formatBytes(archivo.size)} · Listo para enviar como versión {doc.version + 1}
              </p>
            </div>
          </div>
          <div className={styles.archivoNuevoAcciones}>
            <button
              type="button"
              className={styles.btnMini}
              onClick={() => onPrevisualizar(archivo)}
            >
              <Eye size={14} aria-hidden="true" /> Previsualizar
            </button>
            <button
              type="button"
              className={styles.btnMini}
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
            >
              Cambiar
            </button>
            <button
              type="button"
              className={styles.btnMiniDanger}
              disabled={disabled}
              onClick={onQuitar}
              aria-label={`Quitar archivo seleccionado para ${titulo}`}
            >
              <Trash2 size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : (
        <div
          className={`${styles.dropzone} ${arrastrando ? styles.dropzoneActive : ""} ${
            disabled ? styles.dropzoneDisabled : ""
          }`}
          onDragOver={(event) => {
            if (disabled) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            setArrastrando(true);
          }}
          onDragLeave={() => setArrastrando(false)}
          onDrop={(event) => {
            event.preventDefault();
            setArrastrando(false);
            if (!disabled) {
              void procesarLista(event.dataTransfer.files);
            }
          }}
        >
          <span className={styles.dropzoneIcon} aria-hidden="true">
            <FileUp size={22} />
          </span>
          <p className={styles.dropzoneTitulo}>
            Arrastra aquí el documento corregido o selecciónalo desde tu dispositivo
          </p>
          <p className={styles.dropzoneSub}>
            Formato admitido: <strong>{formatosTexto}</strong> · Peso máximo:{" "}
            <strong>{limiteMb} MB</strong>
          </p>
          <button
            type="button"
            className={styles.btnSeleccionar}
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
          >
            Seleccionar archivo corregido
          </button>
        </div>
      )}

      {error && (
        <p className={styles.errorCampo} role="alert">
          <CircleAlert size={14} aria-hidden="true" /> {error}
        </p>
      )}
    </div>
  );
}

export default function SubsanacionExpediente({ codigo }: SubsanacionExpedienteProps) {
  const router = useRouter();
  const codigoNormalizado = decodeURIComponent(codigo).trim().toUpperCase();
  const rutaSeguimiento = `/solicitudes/${encodeURIComponent(codigoNormalizado)}`;
  const rutaActual = `${rutaSeguimiento}/subsanar`;

  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState<ResultadoCarga | null>(null);
  const [enviadoInfo, setEnviadoInfo] = useState<{
    expediente: ExpedienteDetalle;
    cantidadReemplazados: number;
  } | null>(null);
  const [procCache, setProcCache] = useState<{
    codigo: string;
    detalle: ProcedimientoDetalle;
  } | null>(null);
  const [archivosReemplazo, setArchivosReemplazo] = useState<Partial<Record<number, File>>>({});
  const [erroresDoc, setErroresDoc] = useState<Partial<Record<number, string>>>({});
  const [aclaracion, setAclaracion] = useState("");
  const [errorGeneral, setErrorGeneral] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [confirmacionAbierta, setConfirmacionAbierta] = useState(false);
  const [visorFuente, setVisorFuente] = useState<FuenteDocumentoModal | null>(null);
  const [ahoraMs, setAhoraMs] = useState(() => Date.now());

  const authState = useSyncExternalStore(
    subscribeAuthChange,
    getClientAuthState,
    getServerAuthState
  );

  const confirmDialogRef = useRef<HTMLDialogElement>(null);
  const requestKey = `${codigoNormalizado}|${intento}`;
  const resultadoActual = resultado?.key === requestKey ? resultado : null;

  useEffect(() => {
    if (authState !== "autenticado") return;
    const controller = new AbortController();

    void getExpedienteDetalle(codigoNormalizado, undefined, { signal: controller.signal })
      .then((expediente) => {
        if (controller.signal.aborted) return;
        setResultado({ key: requestKey, tipo: "listo", expediente });

        void getProcedimientoByCodigo(expediente.procedimiento.codigo, {
          signal: controller.signal,
        })
          .then((proc) => {
            if (!controller.signal.aborted) {
              setProcCache({ codigo: expediente.procedimiento.codigo, detalle: proc });
            }
          })
          .catch(() => {
            // Enriquecimiento opcional de nombres y límites de sílabos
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
            mensaje: "No pudimos cargar los datos del expediente para subsanación.",
          });
        }
      });

    return () => controller.abort();
  }, [authState, codigoNormalizado, requestKey]);

  useEffect(() => {
    if (
      resultadoActual?.tipo !== "listo" ||
      resultadoActual.expediente.estado !== "OBSERVADO"
    ) {
      return;
    }
    const timer = setInterval(() => setAhoraMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [resultadoActual]);

  useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    if (confirmacionAbierta) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [confirmacionAbierta]);

  const procedimientoDetalle =
    resultadoActual?.tipo === "listo" &&
    procCache?.codigo === resultadoActual.expediente.procedimiento.codigo
      ? procCache.detalle
      : null;

  const requisitosMap = useMemo(
    () => indexRequisitos(procedimientoDetalle?.requisitos),
    [procedimientoDetalle]
  );

  if (enviadoInfo) {
    return (
      <div className={styles.pagina}>
        <section className={styles.estadoCard} role="status" aria-live="polite">
          <div className={styles.estadoIcono} data-tone="green">
            <CheckCircle2 size={32} aria-hidden="true" />
          </div>
          <h1>Subsanación enviada a calificación</h1>
          <p>
            Se{" "}
            {enviadoInfo.cantidadReemplazados === 1
              ? "actualizó 1 documento observado"
              : `actualizaron ${enviadoInfo.cantidadReemplazados} documentos observados`}{" "}
            en el expediente <strong>{enviadoInfo.expediente.numero_expediente}</strong>. El
            estado pasó a <strong>Subsanado</strong> y se notificó a la unidad orgánica encargada
            para su reevaluación.
          </p>
          {enviadoInfo.expediente.aclaracion_ciudadano && (
            <div className={styles.resumenNotaEnviada}>
              <strong>Aclaración registrada:</strong>{" "}
              {enviadoInfo.expediente.aclaracion_ciudadano}
            </div>
          )}
          <div className={styles.estadoAcciones}>
            <Link
              href={`${rutaSeguimiento}?subsanado=1`}
              className={styles.btnPrimario}
            >
              Ver seguimiento del expediente <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/solicitudes" className={styles.btnSecundario}>
              Ir a Mis Solicitudes
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const errorEstado =
    authState === "anonimo"
      ? {
          status: 401,
          mensaje:
            "Debes iniciar sesión con la cuenta titular del expediente para subir documentos de subsanación.",
        }
      : resultadoActual?.tipo === "error"
        ? { status: resultadoActual.status, mensaje: resultadoActual.mensaje }
        : null;

  if (authState === "cargando" || (!errorEstado && !resultadoActual)) {
    return (
      <div className={styles.pagina} role="status" aria-label="Cargando formulario de subsanación">
        <div className={styles.skeletonBar} style={{ width: "280px", height: "16px" }} />
        <div className={`${styles.card} ${styles.skeletonStack}`}>
          <div className={styles.skeletonBar} style={{ width: "55%", height: "26px" }} />
          <div className={styles.skeletonBar} style={{ width: "80%", height: "18px" }} />
          <div className={styles.skeletonBar} style={{ width: "45%", height: "18px" }} />
        </div>
        <div className={`${styles.card} ${styles.skeletonStack}`}>
          <div className={styles.skeletonBar} style={{ width: "40%", height: "22px" }} />
          <div className={styles.skeletonBar} style={{ width: "100%", height: "120px" }} />
        </div>
      </div>
    );
  }

  if (errorEstado) {
    return (
      <div className={styles.pagina}>
        <nav aria-label="Ruta de navegación" className={styles.migas}>
          <Link href="/">Inicio</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link href="/solicitudes">Mis Solicitudes</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link href={rutaSeguimiento}>{codigoNormalizado}</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">Subsanación</span>
        </nav>

        <section className={styles.estadoCard} aria-labelledby="titulo-error-subsanar">
          <div className={styles.estadoIcono} data-tone="red">
            {errorEstado.status === 401 || errorEstado.status === 403 ? (
              <Lock size={28} aria-hidden="true" />
            ) : (
              <CircleAlert size={28} aria-hidden="true" />
            )}
          </div>
          <h1 id="titulo-error-subsanar">
            {errorEstado.status === 401
              ? "Inicia sesión para subsanar tu expediente"
              : errorEstado.status === 403
                ? "Solo el titular puede subsanar este expediente"
                : errorEstado.status === 404
                  ? "Expediente no encontrado"
                  : "No pudimos cargar la subsanación"}
          </h1>
          <p>{errorEstado.mensaje}</p>
          <div className={styles.estadoAcciones}>
            {errorEstado.status === 401 && (
              <Link
                href={`/login?next=${encodeURIComponent(rutaActual)}`}
                className={styles.btnPrimario}
              >
                <Lock size={16} aria-hidden="true" /> Iniciar sesión
              </Link>
            )}
            <Link href={rutaSeguimiento} className={styles.btnSecundario}>
              <ArrowLeft size={16} aria-hidden="true" /> Volver al seguimiento
            </Link>
            {errorEstado.status !== 401 && errorEstado.status !== 403 && (
              <button
                type="button"
                className={styles.btnPrimario}
                onClick={() => setIntento((prev) => prev + 1)}
              >
                <RefreshCw size={16} aria-hidden="true" /> Reintentar
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (!resultadoActual || resultadoActual.tipo !== "listo") {
    return null;
  }

  const { expediente } = resultadoActual;

  // Caso: el expediente ya fue subsanado o no se encuentra en estado OBSERVADO
  if (expediente.estado !== "OBSERVADO") {
    const yaSubsanado = expediente.estado === "SUBSANADO";
    return (
      <div className={styles.pagina}>
        <nav aria-label="Ruta de navegación" className={styles.migas}>
          <Link href="/">Inicio</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link href="/solicitudes">Mis Solicitudes</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <Link href={rutaSeguimiento}>{expediente.numero_expediente}</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">Subsanación</span>
        </nav>

        <section className={styles.estadoCard}>
          <div className={styles.estadoIcono} data-tone={yaSubsanado ? "green" : "blue"}>
            <CheckCircle2 size={30} aria-hidden="true" />
          </div>
          <h1>
            {yaSubsanado
              ? "Subsanación ya registrada"
              : "Este expediente no requiere subsanación"}
          </h1>
          <p>
            {yaSubsanado
              ? `El expediente ${expediente.numero_expediente} ya cuenta con su subsanación presentada y actualmente se encuentra en reevaluación administrativa.`
              : `El expediente ${expediente.numero_expediente} no registra observaciones abiertas en este momento.`}
          </p>
          <div className={styles.estadoAcciones}>
            <Link href={rutaSeguimiento} className={styles.btnPrimario}>
              Ver seguimiento del expediente <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link href="/solicitudes" className={styles.btnSecundario}>
              Volver a Mis Solicitudes
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const docsObservados = expediente.documentos.filter(
    (doc) => doc.estado_calificacion === "OBSERVADO"
  );
  const docsConformes = expediente.documentos.filter(
    (doc) => doc.estado_calificacion === "CONFORME"
  );
  const docsOtros = expediente.documentos.filter(
    (doc) => doc.estado_calificacion !== "OBSERVADO" && doc.estado_calificacion !== "CONFORME"
  );

  const tiempoRestante = calcularTiempoRestante(expediente.fecha_limite_subsanacion, ahoraMs);
  const plazoVencido = tiempoRestante.vencido;
  const eventoObservacion = [...expediente.trazabilidad]
    .reverse()
    .find((ev) => ev.estado_resultante === "OBSERVADO");

  const reemplazosSeleccionados = docsObservados
    .map((doc, idx) => ({
      doc,
      titulo: getDocumentoTitulo(doc, requisitosMap, idx),
      archivo: archivosReemplazo[doc.id],
    }))
    .filter((item): item is { doc: DocumentoAdjunto; titulo: string; archivo: File } =>
      Boolean(item.archivo)
    );

  const puedeEnviar =
    !plazoVencido && !enviando && reemplazosSeleccionados.length > 0 && docsObservados.length > 0;
  const faltanAlgunos =
    docsObservados.length > 1 && reemplazosSeleccionados.length < docsObservados.length;

  async function confirmarYEnviar() {
    if (!puedeEnviar) return;
    setEnviando(true);
    setErrorGeneral("");
    setErroresDoc({});

    const formData = new FormData();
    for (const { doc, archivo } of reemplazosSeleccionados) {
      formData.append(`documento_${doc.id}`, archivo);
    }
    if (aclaracion.trim()) {
      formData.append("aclaracion_ciudadano", aclaracion.trim());
    }

    try {
      const actualizado = await subsanarExpediente(expediente.numero_expediente, formData);
      setConfirmacionAbierta(false);
      setEnviadoInfo({
        expediente: actualizado,
        cantidadReemplazados: reemplazosSeleccionados.length,
      });
    } catch (error: unknown) {
      setConfirmacionAbierta(false);
      if (error instanceof ApiError) {
        setErrorGeneral(error.message);
        if (error.fieldErrors) {
          const nuevosErrores: Partial<Record<number, string>> = {};
          for (const [campo, mensajes] of Object.entries(error.fieldErrors)) {
            const match = /^documento_(\d+)$/.exec(campo);
            if (match && mensajes[0]) {
              nuevosErrores[Number(match[1])] = mensajes[0];
            }
          }
          setErroresDoc(nuevosErrores);
        }
      } else {
        setErrorGeneral("Ocurrió un error al enviar la subsanación. Vuelve a intentarlo.");
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className={styles.pagina}>
      <nav aria-label="Ruta de navegación" className={styles.migas}>
        <Link href="/">Inicio</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <Link href="/solicitudes">Mis Solicitudes</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <Link href={rutaSeguimiento}>{expediente.numero_expediente}</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">Subsanar observaciones</span>
      </nav>

      {/* Cabecera de la vista */}
      <header className={styles.header}>
        <div>
          <span className={styles.eyebrow}>SUBSANACIÓN DOCUMENTAL · TUO LEY N.º 27444</span>
          <h1>Subsanación de Observaciones</h1>
          <p className={styles.subtitulo}>
            <span className={styles.codExp}>{expediente.numero_expediente}</span>
            <span aria-hidden="true">·</span>
            <span>
              {expediente.procedimiento.codigo} — {expediente.procedimiento.denominacion}
            </span>
          </p>
        </div>
        <Link href={rutaSeguimiento} className={styles.btnSecundario}>
          <ArrowLeft size={16} aria-hidden="true" /> Volver al seguimiento
        </Link>
      </header>

      {/* Banner de Temporizador 48h o Variante Plazo Vencido */}
      {plazoVencido ? (
        <section className={styles.bannerVencido} role="alert">
          <div className={styles.bannerIconoVencido} aria-hidden="true">
            <AlertTriangle size={24} />
          </div>
          <div className={styles.bannerBody}>
            <h2>El plazo legal de subsanación (48 horas hábiles) ha vencido</h2>
            <p>
              {expediente.fecha_limite_subsanacion
                ? `La ventana reglamentaria venció el ${formatFechaHoraLima(
                    expediente.fecha_limite_subsanacion
                  )}. `
                : "Este expediente no cuenta con un plazo vigente de subsanación. "}
              Ya no es posible cargar archivos de reemplazo. De acuerdo con el TUO de la Ley N.º
              27444, puedes consultar tu situación en Mesa de Ayuda o iniciar una nueva solicitud
              desde el Catálogo TUPA.
            </p>
            <div className={styles.vencidoAcciones}>
              <Link href="/catalogo" className={styles.btnPrimario}>
                Explorar Catálogo TUPA <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link href="/ayuda" className={styles.btnSecundario}>
                <HelpCircle size={16} aria-hidden="true" /> Contactar Mesa de Ayuda
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section
          className={`${styles.bannerPlazo} ${tiempoRestante.urgente ? styles.bannerUrgente : ""}`}
          role="region"
          aria-label="Plazo restante de subsanación"
        >
          <div className={styles.bannerPlazoInfo}>
            <span className={styles.bannerIconoPlazo} aria-hidden="true">
              <AlertTriangle size={23} />
            </span>
            <div>
              <h2>
                Tu solicitud requiere corrección en {docsObservados.length || 1}{" "}
                {(docsObservados.length || 1) === 1 ? "documento" : "documentos"} para continuar
                su evaluación
              </h2>
              <p>
                Reemplaza únicamente los requisitos observados antes del vencimiento del plazo de
                48 horas hábiles. Los documentos ya verificados se mantienen intactos.
              </p>
            </div>
          </div>

          <div className={styles.timerBox} aria-live="off">
            <span className={styles.timerLabel}>
              <Clock size={14} aria-hidden="true" /> PLAZO RESTANTE
            </span>
            <strong className={styles.timerValor}>{tiempoRestante.textoCorto}</strong>
            <span className={styles.timerLimite}>
              Vence: {formatFechaHoraLima(expediente.fecha_limite_subsanacion)}
            </span>
          </div>
        </section>
      )}

      {/* Motivo técnico emitido por el evaluador */}
      <section className={styles.card} aria-labelledby="titulo-motivo">
        <div className={styles.motivoHeader}>
          <div className={styles.motivoTitulo}>
            <Building2 size={18} aria-hidden="true" />
            <h2 id="titulo-motivo">Motivo técnico emitido por el evaluador</h2>
          </div>
          {eventoObservacion && (
            <span className={styles.motivoFecha}>
              Observado el {formatFechaHoraLima(eventoObservacion.creado_en)}
            </span>
          )}
        </div>
        <p className={styles.motivoUnidad}>
          Dependencia evaluadora:{" "}
          <strong>
            {expediente.unidad_actual?.nombre || "Mesa de Partes Central UNSAAC"}
            {expediente.unidad_actual?.sigla ? ` (${expediente.unidad_actual.sigla})` : ""}
          </strong>
        </p>
        <div className={styles.motivoCaja}>
          <p>
            {expediente.resumen_observacion ||
              eventoObservacion?.descripcion ||
              "Revisa el detalle específico indicado en cada documento observado a continuación."}
          </p>
        </div>
      </section>

      {errorGeneral && (
        <div className={styles.alertaError} role="alert">
          <CircleAlert size={18} aria-hidden="true" />
          <span>{errorGeneral}</span>
        </div>
      )}

      {/* Sección 1: Requisitos Observados (expandidos con dropzone de reemplazo) */}
      <section className={styles.seccion} aria-labelledby="titulo-observados">
        <div className={styles.seccionHeader}>
          <div>
            <h2 id="titulo-observados">
              Documentos observados — Acción requerida ({docsObservados.length})
            </h2>
            <p>
              Revisa el archivo anterior, atiende la observación del evaluador y adjunta el
              documento corregido.
            </p>
          </div>
          {!plazoVencido && docsObservados.length > 0 && (
            <span className={styles.contadorProgreso}>
              {reemplazosSeleccionados.length} de {docsObservados.length}{" "}
              {reemplazosSeleccionados.length === 1 ? "listo" : "listos"}
            </span>
          )}
        </div>

        {docsObservados.length === 0 ? (
          <div className={styles.card}>
            <p className={styles.textoSecundario}>
              No se identificaron documentos marcados individualmente como observados en este
              expediente. Comunícate con Mesa de Ayuda para asistencia.
            </p>
          </div>
        ) : (
          <ul className={styles.listaObservados}>
            {docsObservados.map((doc, idx) => {
              const titulo = getDocumentoTitulo(doc, requisitosMap, idx);
              const limiteMb = getDocumentoLimiteMb(doc, requisitosMap);
              const esVoucher = doc.tipo_adjunto === "VOUCHER";

              return (
                <li key={doc.id} className={styles.cardObservado}>
                  <div className={styles.obsCardTop}>
                    <div className={styles.obsTitleGroup}>
                      <span className={styles.obsIcon} aria-hidden="true">
                        {esVoucher ? <Receipt size={18} /> : <FileText size={18} />}
                      </span>
                      <div>
                        <h3>{titulo}</h3>
                        <p className={styles.obsDocMeta}>
                          {formatRangoFolios(doc)} · Versión actual v{doc.version}
                        </p>
                      </div>
                    </div>
                    <span className={styles.badgeObservado}>Observado · Requiere reemplazo</span>
                  </div>

                  {/* Observación específica del evaluador */}
                  <div className={styles.obsMotivoInline}>
                    <AlertTriangle size={16} aria-hidden="true" />
                    <div>
                      <strong>Observación del evaluador:</strong>{" "}
                      <span>
                        {doc.observacion_evaluador ||
                          expediente.resumen_observacion ||
                          "Documento observado: adjunta una versión corregida y legible."}
                      </span>
                    </div>
                  </div>

                  {/* Archivo anterior depositado */}
                  <div className={styles.archivoAnterior}>
                    <div className={styles.archivoAnteriorInfo}>
                      <span className={styles.archivoAnteriorLabel}>Archivo anterior:</span>
                      <span className={styles.archivoAnteriorNombre}>
                        {doc.nombre_original || "archivo.pdf"} ({formatBytes(doc.tamano_bytes)})
                      </span>
                    </div>
                    {doc.url_descarga && (
                      <button
                        type="button"
                        className={styles.btnVerAnterior}
                        onClick={() =>
                          setVisorFuente({
                            tipo: "remoto",
                            titulo: `${titulo} (versión anterior)`,
                            nombreOriginal: doc.nombre_original || "documento.pdf",
                            urlDescarga: doc.url_descarga ?? "",
                          })
                        }
                      >
                        <Eye size={14} aria-hidden="true" /> Ver archivo anterior
                      </button>
                    )}
                  </div>

                  {/* Dropzone para el reemplazo */}
                  <DropzoneReemplazo
                    doc={doc}
                    titulo={titulo}
                    limiteMb={limiteMb}
                    archivo={archivosReemplazo[doc.id]}
                    error={erroresDoc[doc.id]}
                    disabled={plazoVencido || enviando}
                    onSeleccionar={(file) =>
                      setArchivosReemplazo((prev) => ({ ...prev, [doc.id]: file }))
                    }
                    onQuitar={() => {
                      setArchivosReemplazo((prev) => {
                        const next = { ...prev };
                        delete next[doc.id];
                        return next;
                      });
                    }}
                    onError={(msg) =>
                      setErroresDoc((prev) => ({ ...prev, [doc.id]: msg || undefined }))
                    }
                    onPrevisualizar={(file) =>
                      setVisorFuente({
                        tipo: "local",
                        titulo: `${titulo} (nuevo reemplazo)`,
                        archivo: file,
                      })
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Sección 2: Requisitos Conformes (bloqueados en verde) */}
      {(docsConformes.length > 0 || docsOtros.length > 0) && (
        <section className={styles.seccion} aria-labelledby="titulo-conformes">
          <div className={styles.seccionHeader}>
            <div>
              <h2 id="titulo-conformes">
                Requisitos verificados — Sin acción requerida (
                {docsConformes.length + docsOtros.length})
              </h2>
              <p>
                Estos documentos permanecen bloqueados y conservan su validación original en el
                expediente.
              </p>
            </div>
          </div>

          <ul className={styles.listaConformes}>
            {docsConformes.map((doc, idx) => {
              const titulo = getDocumentoTitulo(doc, requisitosMap, idx);
              return (
                <li key={doc.id} className={styles.cardConforme}>
                  <div className={styles.conformeMain}>
                    <span className={styles.conformeIcon} aria-hidden="true">
                      <CheckCircle2 size={18} />
                    </span>
                    <div className={styles.conformeInfo}>
                      <h3>{titulo}</h3>
                      <p>
                        {doc.nombre_original} · {formatBytes(doc.tamano_bytes)} ·{" "}
                        {formatRangoFolios(doc)}
                      </p>
                    </div>
                  </div>
                  <div className={styles.conformeRight}>
                    <span className={styles.badgeVerificado}>
                      <Lock size={12} aria-hidden="true" /> Verificado
                    </span>
                    {doc.url_descarga && (
                      <button
                        type="button"
                        className={styles.btnVerDiscreto}
                        onClick={() =>
                          setVisorFuente({
                            tipo: "remoto",
                            titulo,
                            nombreOriginal: doc.nombre_original || "documento.pdf",
                            urlDescarga: doc.url_descarga ?? "",
                          })
                        }
                      >
                        <Eye size={14} aria-hidden="true" /> Ver
                      </button>
                    )}
                  </div>
                </li>
              );
            })}

            {docsOtros.map((doc, idx) => {
              const titulo = getDocumentoTitulo(doc, requisitosMap, idx);
              const meta = getEstadoDocumentoMeta(doc.estado_calificacion);
              return (
                <li key={doc.id} className={styles.cardOtro}>
                  <div className={styles.conformeMain}>
                    <span className={styles.otroIcon} aria-hidden="true">
                      <FileText size={18} />
                    </span>
                    <div className={styles.conformeInfo}>
                      <h3>{titulo}</h3>
                      <p>
                        {doc.nombre_original} · {formatBytes(doc.tamano_bytes)} ·{" "}
                        {formatRangoFolios(doc)}
                      </p>
                    </div>
                  </div>
                  <div className={styles.conformeRight}>
                    <span className={styles.badgeOtro}>{meta.label}</span>
                    {doc.url_descarga && (
                      <button
                        type="button"
                        className={styles.btnVerDiscreto}
                        onClick={() =>
                          setVisorFuente({
                            tipo: "remoto",
                            titulo,
                            nombreOriginal: doc.nombre_original || "documento.pdf",
                            urlDescarga: doc.url_descarga ?? "",
                          })
                        }
                      >
                        <Eye size={14} aria-hidden="true" /> Ver
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Nota aclaratoria del solicitante */}
      <section className={styles.card} aria-labelledby="titulo-aclaracion">
        <label htmlFor="aclaracion-ciudadano" className={styles.aclaracionLabel}>
          <MessageSquareText size={18} aria-hidden="true" />
          <span id="titulo-aclaracion">Nota aclaratoria del solicitante (opcional)</span>
        </label>
        <p className={styles.aclaracionHint}>
          Puedes detallar brevemente la corrección realizada para facilitar la reevaluación por
          parte de la unidad orgánica.
        </p>
        <textarea
          id="aclaracion-ciudadano"
          rows={4}
          maxLength={MAX_ACLARACION_CHARS}
          disabled={plazoVencido || enviando}
          value={aclaracion}
          onChange={(event) => setAclaracion(event.target.value)}
          placeholder="Ej. Se adjunta el documento nuevamente escaneado en alta resolución con firma y sello visibles del Decanato..."
          className={styles.textarea}
        />
        <div className={styles.charCount}>
          {aclaracion.length} / {MAX_ACLARACION_CHARS} caracteres
        </div>
      </section>

      {/* Barra inferior de envío */}
      <footer className={styles.submitBar}>
        <div className={styles.submitStatus}>
          {plazoVencido ? (
            <span className={styles.statusVencido}>Envío deshabilitado: plazo vencido</span>
          ) : reemplazosSeleccionados.length === 0 ? (
            <span>Adjunta al menos un archivo observado para habilitar el envío.</span>
          ) : faltanAlgunos ? (
            <span>
              <strong>
                {reemplazosSeleccionados.length} de {docsObservados.length}
              </strong>{" "}
              documentos observados adjuntos. Recomendamos adjuntar todos antes de enviar.
            </span>
          ) : (
            <span className={styles.statusListo}>
              <CheckCircle2 size={16} aria-hidden="true" /> Todos los documentos observados están
              listos para enviarse.
            </span>
          )}
        </div>

        <div className={styles.submitAcciones}>
          <button
            type="button"
            className={styles.btnSecundario}
            disabled={enviando}
            onClick={() => router.push(rutaSeguimiento)}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={styles.btnPrimario}
            disabled={!puedeEnviar}
            onClick={() => setConfirmacionAbierta(true)}
          >
            {enviando ? (
              <>
                <Loader2 size={16} className={styles.spinner} aria-hidden="true" /> Enviando…
              </>
            ) : (
              <>
                <Send size={16} aria-hidden="true" /> Enviar subsanación a calificación
              </>
            )}
          </button>
        </div>
      </footer>

      {/* Modal de confirmación de envío */}
      <dialog
        ref={confirmDialogRef}
        className={styles.confirmModal}
        onClose={() => {
          if (!enviando) setConfirmacionAbierta(false);
        }}
        onClick={(event) => {
          if (event.target === confirmDialogRef.current && !enviando) {
            setConfirmacionAbierta(false);
          }
        }}
        aria-labelledby="titulo-confirmar-subsanacion"
      >
        <div className={styles.confirmInner}>
          <header className={styles.confirmHeader}>
            <h2 id="titulo-confirmar-subsanacion">Confirmar envío de subsanación</h2>
            <button
              type="button"
              className={styles.btnCerrar}
              disabled={enviando}
              onClick={() => setConfirmacionAbierta(false)}
              aria-label="Cerrar confirmación"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <div className={styles.confirmBody}>
            <p>
              Se enviarán los siguientes documentos corregidos para el expediente{" "}
              <strong>{expediente.numero_expediente}</strong>:
            </p>
            <ul className={styles.confirmLista}>
              {reemplazosSeleccionados.map(({ doc, titulo, archivo }) => (
                <li key={doc.id}>
                  <strong>{titulo}</strong>
                  <span>
                    {archivo.name} ({formatBytes(archivo.size)})
                  </span>
                </li>
              ))}
            </ul>
            {faltanAlgunos && (
              <p className={styles.confirmAviso}>
                <AlertTriangle size={15} aria-hidden="true" /> Aún quedan{" "}
                {docsObservados.length - reemplazosSeleccionados.length} documento(s) observado(s)
                sin reemplazo adjunto. Si continúas, el expediente pasará inmediatamente a
                reevaluación.
              </p>
            )}
          </div>

          <footer className={styles.confirmFooter}>
            <button
              type="button"
              className={styles.btnSecundario}
              disabled={enviando}
              onClick={() => setConfirmacionAbierta(false)}
            >
              Revisar de nuevo
            </button>
            <button
              type="button"
              className={styles.btnPrimario}
              disabled={enviando}
              onClick={() => void confirmarYEnviar()}
            >
              {enviando ? (
                <>
                  <Loader2 size={16} className={styles.spinner} aria-hidden="true" /> Enviando…
                </>
              ) : (
                <>
                  <Send size={16} aria-hidden="true" /> Confirmar y enviar
                </>
              )}
            </button>
          </footer>
        </div>
      </dialog>

      {/* Modal visor de documentos (remoto anterior o local nuevo) */}
      <VisorDocumentoModal fuente={visorFuente} onCerrar={() => setVisorFuente(null)} />
    </div>
  );
}
