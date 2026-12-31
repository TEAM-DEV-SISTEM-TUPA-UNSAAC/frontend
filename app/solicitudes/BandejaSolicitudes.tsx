"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight, Check, ChevronRight, CircleAlert, Clock, Download, Inbox, Pencil, RotateCw, X,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import styles from "./bandeja.module.css";

const estados = {
  REGISTRADO: { texto: "Registrada", estilo: "enCurso", icono: Clock },
  EN_CALIFICACION: { texto: "En calificación", estilo: "enCurso", icono: Clock },
  OBSERVADO: { texto: "Requiere subsanación", estilo: "observado", icono: CircleAlert },
  SUBSANADO: { texto: "Subsanada", estilo: "enCurso", icono: Clock },
  APROBADO: { texto: "Finalizada", estilo: "aprobado", icono: Check },
  RECHAZADO: { texto: "Rechazada", estilo: "rechazado", icono: X },
} as const;

export interface SolicitudBandeja {
  numero_expediente: string;
  procedimiento: { codigo: string; denominacion: string };
  estado: keyof typeof estados;
  fecha_ingreso: string;
  fecha_resolucion?: string | null;
  plazo_dias_habiles: number;
  dias_transcurridos: number;
}

interface BandejaSolicitudesProps {
  getMisSolicitudes: (signal: AbortSignal) => Promise<readonly SolicitudBandeja[]>;
  descargarCargo: (codigo: string) => Promise<void>;
}

type Resultado =
  | { tipo: "cargando" }
  | { tipo: "error"; mensaje: string }
  | { tipo: "listo"; solicitudes: readonly SolicitudBandeja[] };

const formatoFecha = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Lima",
});

function fechaLocal(valor: string) {
  const fecha = new Date(valor.length === 10 ? `${valor}T12:00:00Z` : valor);
  return Number.isNaN(fecha.getTime()) ? null : formatoFecha.format(fecha);
}

function finalizada(solicitud: SolicitudBandeja) {
  return solicitud.estado === "APROBADO" || solicitud.estado === "RECHAZADO";
}

function Plazo({ transcurridos, total }: { transcurridos: number; total: number }) {
  if (total <= 0) return <p className={styles.fecha}>Atención inmediata</p>;

  const cantidad = Math.min(total, 12);
  const diasVisibles = Math.max(0, Math.min(total, transcurridos));
  const progreso = diasVisibles / total;
  const texto = `${transcurridos} de ${total} ${total === 1 ? "día hábil" : "días hábiles"}`;

  return (
    <div className={styles.plazo}>
      <div className={styles.plazoTexto}>
        <span>Plazo del trámite</span><strong>{texto}</strong>
      </div>
      <div className={styles.segmentos} role="progressbar" aria-label="Plazo del trámite"
        aria-valuemin={0} aria-valuemax={total} aria-valuenow={diasVisibles} aria-valuetext={texto}>
        {Array.from({ length: cantidad }, (_, indice) => {
          const llenado = Math.max(0, Math.min(1, progreso * cantidad - indice));
          return (
            <span key={indice} aria-hidden="true">
              <span style={{ width: `${llenado * 100}%` }} />
            </span>
          );
        })}
      </div>
    </div>
  );
}

function TarjetaSolicitud({
  solicitud, descargarCargo,
}: { solicitud: SolicitudBandeja } & Pick<BandejaSolicitudesProps, "descargarCargo">) {
  const codigo = solicitud.numero_expediente;
  const destino = `/solicitudes/${encodeURIComponent(codigo)}`;
  const observada = solicitud.estado === "OBSERVADO";
  const terminada = finalizada(solicitud);
  const ingresada = fechaLocal(solicitud.fecha_ingreso);
  const resuelta = solicitud.fecha_resolucion && fechaLocal(solicitud.fecha_resolucion);
  const { texto, estilo, icono: IconoEstado } = estados[solicitud.estado];
  const [descarga, setDescarga] = useState<"lista" | "enCurso" | "error">("lista");

  async function iniciarDescarga() {
    setDescarga("enCurso");
    try {
      await descargarCargo(codigo);
      setDescarga("lista");
    } catch {
      setDescarga("error");
    }
  }

  return (
    <article className={`${styles.tarjeta} ${observada ? styles.tarjetaObservada : ""}`}>
      <div className={styles.cabeceraTarjeta}>
        <div className={styles.detalle}>
          <p className={styles.referencia}>
            <strong>{codigo}</strong>
            {ingresada && <span>Presentada el <time dateTime={solicitud.fecha_ingreso}>{ingresada}</time></span>}
          </p>
          <h3>{solicitud.procedimiento.denominacion}</h3>
        </div>
        <span className={`${styles.estado} ${styles[estilo]}`}><IconoEstado size={15} aria-hidden="true" />{texto}</span>
      </div>

      <div className={styles.inferiorTarjeta}>
        {terminada ? (
          <p className={styles.resolucion} data-rechazada={solicitud.estado === "RECHAZADO"}>
            {solicitud.estado === "APROBADO" ? <Check size={16} aria-hidden="true" /> : <X size={16} aria-hidden="true" />}
            {resuelta
              ? <span>Resuelta el <time dateTime={solicitud.fecha_resolucion ?? undefined}>{resuelta}</time></span>
              : <span>Fecha de resolución no informada</span>}
          </p>
        ) : <Plazo total={solicitud.plazo_dias_habiles} transcurridos={solicitud.dias_transcurridos} />}

        <div className={styles.acciones}>
          {!terminada && !observada && (
            <Link href={destino} className={styles.botonSecundario}>
              Ver seguimiento <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
          <button type="button" className={styles.botonSecundario}
            onClick={iniciarDescarga} disabled={descarga === "enCurso"}>
            <Download size={17} aria-hidden="true" />
            {descarga === "enCurso" ? "Preparando cargo…" : "Descargar cargo"}
          </button>
          {observada && (
            <Link href={`${destino}/subsanar`} className={styles.botonPrimario}>
              <Pencil size={16} aria-hidden="true" /> Subsanar
            </Link>
          )}
        </div>
      </div>

      {observada && (
        <p className={styles.alerta}>
          <CircleAlert size={17} aria-hidden="true" />
          Revisa las observaciones y adjunta el documento solicitado.
        </p>
      )}

      {descarga === "error" && <p className={styles.errorCargo} role="alert">No pudimos preparar el cargo. Intenta descargarlo de nuevo.</p>}
    </article>
  );
}

function CargandoSolicitudes() {
  return (
    <div role="status" className={styles.cargando}>
      <span className={styles.soloLectura}>Cargando solicitudes…</span>
      {[1, 2].map((numero) => (
        <div className={`${styles.tarjeta} ${styles.esqueleto}`} key={numero} aria-hidden="true">
          <span /><span /><span />
        </div>
      ))}
    </div>
  );
}

export default function BandejaSolicitudes({ getMisSolicitudes, descargarCargo }: BandejaSolicitudesProps) {
  const [resultado, setResultado] = useState<Resultado>({ tipo: "cargando" });
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let consulta: AbortController | null = null;

    async function cargar() {
      if (consulta) return;
      const actual = new AbortController();
      consulta = actual;
      try {
        const solicitudes = await getMisSolicitudes(actual.signal);
        if (!actual.signal.aborted) setResultado({ tipo: "listo", solicitudes });
      } catch (error: unknown) {
        if (!actual.signal.aborted) {
          const mensaje =
            error instanceof ApiError
              ? error.message
              : "Verifica tu conexión e inténtalo nuevamente.";
          setResultado({ tipo: "error", mensaje });
        }
      } finally {
        consulta = null;
      }
    }

    function actualizarAlVolver() {
      if (document.visibilityState === "visible") void cargar();
    }

    void cargar();
    window.addEventListener("focus", actualizarAlVolver);
    document.addEventListener("visibilitychange", actualizarAlVolver);
    return () => {
      consulta?.abort();
      window.removeEventListener("focus", actualizarAlVolver);
      document.removeEventListener("visibilitychange", actualizarAlVolver);
    };
  }, [getMisSolicitudes, intento]);

  return (
    <div className={styles.pagina}>
      <nav aria-label="Ruta de navegación" className={styles.migas}>
        <Link href="/">Inicio</Link><ChevronRight size={15} aria-hidden="true" />
        <span aria-current="page">Mis Solicitudes</span>
      </nav>

      <header className={styles.encabezado}>
        <h1>Mis Solicitudes</h1>
        <p>Consulta el estado y los plazos de tus trámites, y revisa tus solicitudes finalizadas.</p>
      </header>

      {resultado.tipo === "cargando" && <CargandoSolicitudes />}
      {resultado.tipo === "error" && (
        <section className={styles.mensaje} role="alert">
          <div className={styles.iconoMensaje}><CircleAlert size={28} aria-hidden="true" /></div>
          <h2>No pudimos cargar tus solicitudes</h2>
          <p>{resultado.mensaje}</p>
          <button type="button" className={styles.botonPrimario} onClick={() => {
            setResultado({ tipo: "cargando" });
            setIntento((anterior) => anterior + 1);
          }}>
            <RotateCw size={17} aria-hidden="true" /> Reintentar
          </button>
        </section>
      )}
      {resultado.tipo === "listo" && (
        resultado.solicitudes.length === 0 ? (
          <section className={styles.mensaje}>
            <div className={styles.iconoMensaje}><Inbox size={30} aria-hidden="true" /></div>
            <h2>Aún no tienes solicitudes</h2>
            <p>Explora el catálogo TUPA para iniciar tu primer trámite. Una vez enviado, podrás seguir su estado aquí.</p>
            <Link href="/catalogo" className={styles.botonPrimario}>
              Explorar el catálogo <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </section>
        ) : (
          [
            { id: "en-curso", titulo: "En curso", solicitudes: resultado.solicitudes.filter((solicitud) => !finalizada(solicitud)) },
            { id: "historial", titulo: "Historial", solicitudes: resultado.solicitudes.filter(finalizada) },
          ].map(({ id, titulo, solicitudes }) => (
            <section className={styles.grupo} aria-labelledby={id} key={id}>
              <h2 id={id}>{titulo} <span className={styles.conteo}>{solicitudes.length}</span></h2>
              {solicitudes.length === 0 ? (
                <p className={styles.fecha}>Aún no tienes solicitudes en esta sección.</p>
              ) : (
                <ul className={styles.lista}>
                  {solicitudes.map((solicitud) => (
                    <li key={solicitud.numero_expediente}>
                      <TarjetaSolicitud solicitud={solicitud} descargarCargo={descargarCargo} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))
        )
      )}
    </div>
  );
}
