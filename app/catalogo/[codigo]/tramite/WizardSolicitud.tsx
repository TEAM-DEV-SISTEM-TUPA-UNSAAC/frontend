"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, ChevronDown, CircleAlert, FileText, ShieldCheck } from "lucide-react";
import type { ProcedimientoDetalle } from "@/types/catalogo";
import { ApiError } from "@/lib/api";
import { formatPlazoDias, formatTasaSoles } from "@/lib/formatters";
import { ArchivoSolicitud, VistaPreviaPdf } from "./ArchivosSolicitud";
import {
  guardarBorrador, leerBorrador, limpiarBorrador, prepararSolicitud, requiereSilabos, validarContacto,
} from "./wizardSolicitud";
import type {
  ComprobanteSolicitud, ContactoSolicitud, IdentidadReniec, Paso, ProgramaDestino, SesionSolicitante,
} from "./wizardSolicitud";
import styles from "./wizard.module.css";

const pasos = [
  { titulo: "Verificación de requisitos", detalle: "Autoevaluación previa", accion: "Continuar a Datos del Solicitante" },
  { titulo: "Datos del solicitante", detalle: "Identidad y contacto", accion: "Continuar a Adjuntar Documentos" },
  { titulo: "Adjuntar documentos", detalle: "Carga de expediente", accion: "Continuar a Revisión y Envío" },
  { titulo: "Declaración y revisión", detalle: "Firma y envío", accion: "Enviar solicitud" },
];

interface WizardSolicitudProps {
  procedimiento: ProcedimientoDetalle;
  sesion: SesionSolicitante;
  consultarReniec: (dni: string, signal: AbortSignal) => Promise<IdentidadReniec>;
  crearSolicitudVirtual: (datos: FormData) => Promise<{ numero_expediente: string }>;
  programasDestino?: readonly ProgramaDestino[];
}

const sinProgramas: readonly ProgramaDestino[] = [];
const sinSuscripcion = () => () => {};
const navegadorDisponible = () => true;
const renderEnServidor = () => false;

function Avance({ paso, onPaso, deshabilitado }: { paso: Paso; onPaso: (paso: Paso) => void; deshabilitado: boolean }) {
  const [expandido, setExpandido] = useState(true);
  return (
    <nav className={styles.avance} aria-label="Avance de la solicitud">
      <button type="button" className={styles.controlAvance} aria-expanded={expandido} aria-controls="pasos-solicitud"
        onClick={() => setExpandido(!expandido)}>
        <span>Avance de la solicitud</span>
        <span className={styles.etiqueta}>Paso {paso} de 4</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>
      <ol id="pasos-solicitud" className={`${styles.pasos} ${expandido ? "" : styles.pasosColapsados}`}>
        {pasos.map(({ titulo, detalle }, indice) => {
          const numero = (indice + 1) as Paso;
          const activo = numero === paso;
          const completado = numero < paso;
          return (
            <li key={titulo} aria-current={activo ? "step" : undefined} data-completado={completado}>
              <span className={styles.numero}>{completado ? <Check size={17} aria-label="Completado" /> : numero}</span>
              <div>
                {completado ? <button type="button" disabled={deshabilitado}
                  onClick={() => onPaso(numero)}>{titulo}</button> : <strong>{titulo}</strong>}
                <small>{completado ? "Completado" : activo ? detalle : "Pendiente"}</small>
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function Resumen({
  procedimiento, progreso, detalle,
}: { procedimiento: ProcedimientoDetalle; progreso: number; detalle: string }) {
  return (
    <aside className={styles.resumen} aria-label="Ficha de resumen">
      <h2><FileText size={18} aria-hidden="true" /> Ficha de resumen</h2>
      <dl>
        <div>
          <dt>Tasa de tramitación</dt>
          <dd>{formatTasaSoles(procedimiento.monto_principal, procedimiento.es_gratuito)}</dd>
        </div>
        <div>
          <dt>Plazo legal de atención</dt>
          <dd>{formatPlazoDias(procedimiento.plazo_dias_habiles)}</dd>
        </div>
      </dl>
      <div className={styles.progreso}>
        <div className={styles.anillo} role="progressbar" aria-label="Progreso de la solicitud"
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={progreso}
          style={{ background: `conic-gradient(#1d4ed8 ${progreso}%, #dce7fc 0)` }}>
          <span>{progreso}%</span>
        </div>
        <p>{detalle}</p>
      </div>
    </aside>
  );
}

function Formulario({
  procedimiento, sesion, consultarReniec, crearSolicitudVirtual, programasDestino = sinProgramas,
}: WizardSolicitudProps) {
  const router = useRouter();
  const tituloPaso = useRef<HTMLHeadingElement>(null);
  const enviarEnCurso = useRef(false);
  const clave = `tupa:solicitud:${sesion.id}:${procedimiento.codigo}`;
  const [borrador] = useState(() => leerBorrador(clave, procedimiento.requisitos, sesion.correo ?? ""));
  const [paso, setPaso] = useState<Paso>(borrador.paso);
  const [confirmados, setConfirmados] = useState(borrador.confirmados);
  const [contacto, setContacto] = useState(borrador.contacto);
  const [identidad, setIdentidad] = useState<IdentidadReniec | null>(null);
  const [errorIdentidad, setErrorIdentidad] = useState(false);
  const [reniecIntento, setReniecIntento] = useState(0);
  const [validarCampos, setValidarCampos] = useState(false);
  const [archivos, setArchivos] = useState<Partial<Record<number, File>>>({});
  const [comprobante, setComprobante] = useState<ComprobanteSolicitud>({ operacion: "", fecha: "", archivo: null });
  const [observaciones, setObservaciones] = useState("");
  const [preview, setPreview] = useState<File | null>(null);
  const [declaracion, setDeclaracion] = useState(false);
  const [firma, setFirma] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorPaso, setErrorPaso] = useState("");

  const { codigo, requisitos, es_gratuito: gratuito } = procedimiento;
  const ficha = `/catalogo/${encodeURIComponent(codigo)}`;
  const dniValido = /^\d{8}$/.test(sesion.dni);
  const puedeConsultar = paso > 1 && dniValido;
  const nombre = identidad ? `${identidad.nombres} ${identidad.apellidos}`.trim() : "";
  const todosConfirmados = confirmados.length === requisitos.length;
  const errores = validarContacto(contacto, programasDestino);
  const contactoValido = Object.keys(errores).length === 0;
  const requisitosAdjuntos = requisitos.filter(({ id }) => archivos[id]).length;
  const faltaAdjunto = requisitos.some(({ id, es_obligatorio }) => es_obligatorio && !archivos[id]);
  const pagoValido = gratuito || Boolean(comprobante.archivo && comprobante.operacion.trim() && comprobante.fecha);
  const progreso = paso === 3 && requisitos.length > 0
    ? Math.round(requisitosAdjuntos * 100 / requisitos.length)
    : (paso - 1) * 25;
  const programa = programasDestino.find(({ valor }) => valor === contacto.carrera);

  useEffect(() => {
    const pasoRecuperable = paso === 1 ? 1 : 2;
    guardarBorrador(clave, { paso: pasoRecuperable, confirmados, contacto });
  }, [clave, contacto, confirmados, paso]);

  useEffect(() => {
    if (!puedeConsultar || identidad) return;
    const consulta = new AbortController();
    void consultarReniec(sesion.dni, consulta.signal).then((datos) => {
      if (consulta.signal.aborted) return;
      if (datos.validado && `${datos.nombres} ${datos.apellidos}`.trim()) {
        setIdentidad(datos);
        setErrorIdentidad(false);
      } else {
        setErrorIdentidad(true);
      }
    }).catch(() => {
      if (!consulta.signal.aborted) setErrorIdentidad(true);
    });
    return () => consulta.abort();
  }, [consultarReniec, identidad, puedeConsultar, reniecIntento, sesion.dni]);

  function irAPaso(destino: Paso) {
    setErrorPaso("");
    setPaso(destino);
    if (destino !== 4) {
      setFirma("");
      setDeclaracion(false);
    }
    requestAnimationFrame(() => tituloPaso.current?.focus());
  }

  function cambiarContacto(campo: keyof ContactoSolicitud, valor: string) {
    setContacto((actual) => ({ ...actual, [campo]: valor }));
  }

  async function avanzar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErrorPaso("");

    if (paso === 1) {
      if (todosConfirmados) irAPaso(2);
      return;
    }
    if (paso === 2) {
      setValidarCampos(true);
      if (!identidad || !contactoValido) return;
      irAPaso(3);
      return;
    }
    if (paso === 3) {
      if (faltaAdjunto || !pagoValido) {
        setErrorPaso(faltaAdjunto
          ? "Adjunta todos los documentos obligatorios antes de continuar."
          : "Completa el número de operación, la fecha y el comprobante de pago.");
        return;
      }
      irAPaso(4);
      return;
    }

    if (enviarEnCurso.current || !identidad || !declaracion || !firma
      || !todosConfirmados || !contactoValido || faltaAdjunto || !pagoValido) return;
    enviarEnCurso.current = true;
    setEnviando(true);
    try {
      const datos = prepararSolicitud({
        procedimiento, identidad, archivos, comprobante, observaciones, firma,
        dni: sesion.dni,
        contacto: { ...contacto, carrera: programa?.valor ?? "" },
      });
      const { numero_expediente } = await crearSolicitudVirtual(datos);
      if (!numero_expediente?.trim()) throw new Error("La API no devolvió el número de expediente.");
      limpiarBorrador(clave);
      router.replace(`/solicitudes/${encodeURIComponent(numero_expediente.trim())}?nuevo=1`);
    } catch (error: unknown) {
      enviarEnCurso.current = false;
      setEnviando(false);
      setErrorPaso(
        error instanceof ApiError
          ? error.message
          : "No pudimos confirmar el envío. Vuelve a intentarlo."
      );
    }
  }

  return (
    <div className={styles.pagina}>
      <nav className={styles.migas} aria-label="Ruta de navegación">
        <Link href="/catalogo">Catálogo TUPA</Link><span aria-hidden="true">›</span>
        <Link href={ficha}>{codigo}</Link><span aria-hidden="true">›</span>
        <span aria-current="page">Solicitud virtual</span>
      </nav>

      <header className={styles.cabecera}>
        <h1>Solicitud de trámite virtual</h1>
        <p><span className={styles.etiqueta}>{codigo}</span> {procedimiento.denominacion}</p>
      </header>

      <Avance paso={paso} onPaso={irAPaso} deshabilitado={enviando} />

      <div className={styles.cuerpo}>
        <form noValidate onSubmit={avanzar} className={styles.formulario}>
          {paso === 1 && (
            <section className={styles.panel} aria-labelledby="titulo-paso">
              <h2 id="titulo-paso" ref={tituloPaso} tabIndex={-1}>Verificación de requisitos previos</h2>
              <p>Confirma que conoces los requisitos y tienes los documentos listos{gratuito ? "." : " antes de pagar."}</p>
              <p className={styles.contador} aria-live="polite">{confirmados.length} de {requisitos.length} confirmados</p>
              <ul className={styles.requisitos}>
                {requisitos.map(({ id, orden, descripcion }) => (
                  <li key={id}>
                    <label>
                      <input type="checkbox" checked={confirmados.includes(id)} onChange={(evento) => {
                        const marcado = evento.currentTarget.checked;
                        setConfirmados((actual) => marcado ? [...actual, id] : actual.filter((valor) => valor !== id));
                      }} />
                      <span>{orden}. {descripcion}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {requisitos.length === 0 && <p>El catálogo no registra requisitos para este trámite.</p>}
              {!gratuito && (
                <p className={styles.aviso}><CircleAlert size={19} aria-hidden="true" /> No pague si aún le falta un requisito.</p>
              )}
            </section>
          )}

          {paso === 2 && (
            <section className={styles.panel} aria-labelledby="titulo-paso">
              <h2 id="titulo-paso" ref={tituloPaso} tabIndex={-1}>Datos del solicitante</h2>
              {identidad && <p className={styles.contador}><ShieldCheck size={17} aria-hidden="true" /> Validación simulada</p>}
              <div className={styles.campos}>
                <label>DNI <input value={sesion.dni} readOnly /></label>
                <label>Nombres y apellidos <input value={nombre} readOnly /></label>
              </div>
              {!dniValido && <p className={styles.error} role="alert">La sesión debe tener un DNI de 8 dígitos para consultar la identidad.</p>}
              {dniValido && !identidad && !errorIdentidad && <p role="status">Consultando identidad…</p>}
              {errorIdentidad && (
                <div className={styles.aviso}>
                  <span role="alert">No pudimos verificar tu identidad.</span>
                  <button type="button" className={styles.botonTexto} onClick={() => {
                    setErrorIdentidad(false);
                    setReniecIntento((valor) => valor + 1);
                  }}>Reintentar</button>
                </div>
              )}
              {programasDestino.length > 0 && (
                <div className={styles.campo}>
                  <label htmlFor="carrera-destino">Carrera o programa de destino</label>
                  <select id="carrera-destino" value={contacto.carrera} required
                    aria-invalid={validarCampos && Boolean(errores.carrera)} aria-describedby="error-carrera"
                    onChange={(evento) => cambiarContacto("carrera", evento.currentTarget.value)}>
                    <option value="">Selecciona una opción</option>
                    {programasDestino.map(({ valor, nombre }) => <option key={valor} value={valor}>{nombre}</option>)}
                  </select>
                  {validarCampos && errores.carrera && <p className={styles.error} id="error-carrera">{errores.carrera}</p>}
                </div>
              )}
              <div className={styles.campos}>
                <label>Correo electrónico
                  <input type="email" autoComplete="email" value={contacto.correo} required
                    aria-invalid={validarCampos && Boolean(errores.correo)} aria-describedby="error-correo"
                    onChange={(evento) => cambiarContacto("correo", evento.currentTarget.value)} />
                  {validarCampos && errores.correo && <span className={styles.error} id="error-correo">{errores.correo}</span>}
                </label>
                <label>Teléfono celular
                  <input type="tel" autoComplete="tel-national" inputMode="numeric" maxLength={9} value={contacto.celular}
                    required aria-invalid={validarCampos && Boolean(errores.celular)} aria-describedby="error-celular"
                    onChange={(evento) => cambiarContacto("celular", evento.currentTarget.value.replace(/\D/g, "").slice(0, 9))} />
                  {validarCampos && errores.celular && <span className={styles.error} id="error-celular">{errores.celular}</span>}
                </label>
              </div>
            </section>
          )}

          {paso === 3 && (
            <>
              <section className={styles.panel} aria-labelledby="titulo-paso">
                <h2 id="titulo-paso" ref={tituloPaso} tabIndex={-1}>Adjuntar documentos</h2>
                <p>Adjunta archivos PDF legibles, de hasta 15 MB por documento y hasta 25 MB para sílabos.</p>
                <p className={styles.contador} aria-live="polite">{requisitosAdjuntos} de {requisitos.length} requisitos adjuntos</p>
                <ol className={styles.documentos}>
                  {requisitos.map((requisito) => (
                    <li key={requisito.id}>
                      <h3>{requisito.orden}. {requisito.descripcion}</h3>
                      <p className={styles.secundario}>{requisito.es_obligatorio ? "Obligatorio" : "Opcional"}</p>
                      {requisito.nota_aclaratoria && <p>{requisito.nota_aclaratoria}</p>}
                      <ArchivoSolicitud etiqueta={`Adjuntar requisito ${requisito.orden}`}
                        limiteMb={requiereSilabos(requisito) ? 25 : 15} archivo={archivos[requisito.id]}
                        onArchivo={(archivo) => setArchivos((actual) => ({ ...actual, [requisito.id]: archivo }))}
                        onVistaPrevia={setPreview} />
                    </li>
                  ))}
                </ol>
              </section>
              {!gratuito && (
                <section className={styles.panel}>
                  <h2>Comprobante de pago</h2>
                  <div className={styles.campos}>
                    <label>Número de operación
                      <input value={comprobante.operacion} maxLength={60}
                        onChange={(evento) => {
                          const operacion = evento.currentTarget.value;
                          setComprobante((actual) => ({ ...actual, operacion }));
                        }} />
                    </label>
                    <label>Fecha de pago
                      <input type="date" value={comprobante.fecha}
                        onChange={(evento) => {
                          const fecha = evento.currentTarget.value;
                          setComprobante((actual) => ({ ...actual, fecha }));
                        }} />
                    </label>
                  </div>
                  <ArchivoSolicitud etiqueta="Adjuntar comprobante de pago" esVoucher limiteMb={10}
                    archivo={comprobante.archivo ?? undefined}
                    onArchivo={(archivo) => setComprobante((actual) => ({ ...actual, archivo }))}
                    onVistaPrevia={setPreview} />
                </section>
              )}
              <section className={styles.panel}>
                <label className={styles.campo}>Observaciones adicionales
                  <textarea rows={4} value={observaciones} onChange={(evento) => setObservaciones(evento.currentTarget.value)} />
                </label>
              </section>
            </>
          )}

          {paso === 4 && (
            <>
              <section className={styles.panel} aria-labelledby="titulo-paso">
                <h2 id="titulo-paso" ref={tituloPaso} tabIndex={-1}>Declaración, revisión y firma</h2>
                <dl className={styles.datosRevision}>
                  <div><dt>Solicitante</dt><dd>{nombre} · DNI {sesion.dni}</dd></div>
                  {programa && <div><dt>Carrera o programa</dt><dd>{programa.nombre}</dd></div>}
                  <div><dt>Correo electrónico</dt><dd>{contacto.correo.trim()}</dd></div>
                  <div><dt>Teléfono celular</dt><dd>{contacto.celular}</dd></div>
                </dl>
                <button type="button" className={styles.botonTexto} disabled={enviando} onClick={() => irAPaso(2)}>Editar en Paso 02</button>
              </section>
              <section className={styles.panel}>
                <h2>Documentos y pago</h2>
                <ul className={styles.listaRevision}>
                  {requisitos.filter(({ id }) => archivos[id]).map(({ id, orden }) => (
                    <li key={id}>Requisito {orden}. {archivos[id]?.name}</li>
                  ))}
                </ul>
                {gratuito ? <p>Trámite gratuito</p> : (
                  <dl className={styles.datosRevision}>
                    <div><dt>Número de operación</dt><dd>{comprobante.operacion}</dd></div>
                    <div><dt>Fecha de pago</dt><dd>{comprobante.fecha}</dd></div>
                    <div><dt>Comprobante</dt><dd>{comprobante.archivo?.name}</dd></div>
                  </dl>
                )}
                {observaciones.trim() && (
                  <dl className={styles.datosRevision}>
                    <div><dt>Observaciones adicionales</dt><dd>{observaciones.trim()}</dd></div>
                  </dl>
                )}
                <button type="button" className={styles.botonTexto} disabled={enviando} onClick={() => irAPaso(3)}>Editar en Paso 03</button>
              </section>
              <section className={styles.panel}>
                <h2>Declaración jurada</h2>
                <label className={styles.declaracion}>
                  <input type="checkbox" checked={declaracion} disabled={enviando} onChange={(evento) => {
                    setDeclaracion(evento.currentTarget.checked);
                    setFirma("");
                  }} />
                  Declaro que los datos y documentos presentados son auténticos, conforme a la Ley N.º 27444.
                </label>
                <button type="button" className={styles.botonSecundario} disabled={!declaracion || Boolean(firma) || enviando}
                  onClick={() => setFirma(new Date().toISOString())}>
                  <ShieldCheck size={18} aria-hidden="true" /> Simular firma digital
                </button>
                {firma && <p role="status" className={styles.contador}>Firma simulada registrada</p>}
              </section>
            </>
          )}
          {errorPaso && <p className={styles.errorPaso} role="alert">{errorPaso}</p>}
          <div className={styles.acciones}>
            {paso === 1 ? (
              <Link href={ficha} className={styles.botonSecundario}><ArrowLeft size={18} aria-hidden="true" /> Volver a la ficha</Link>
            ) : (
              <button className={styles.botonSecundario} type="button" disabled={enviando}
                onClick={() => irAPaso((paso - 1) as Paso)}><ArrowLeft size={18} aria-hidden="true" /> Volver</button>
            )}
            <button className={styles.botonPrimario} type="submit"
              disabled={enviando || (paso === 1 && !todosConfirmados) || (paso === 2 && !identidad) || (paso === 4 && (!firma || !declaracion))}>
              {enviando ? "Enviando solicitud…" : pasos[paso - 1].accion}
              {!enviando && <ArrowRight size={18} aria-hidden="true" />}
            </button>
          </div>
        </form>
        <Resumen procedimiento={procedimiento} progreso={progreso}
          detalle={paso === 3 ? `${requisitosAdjuntos} de ${requisitos.length} requisitos adjuntos` : `Paso ${paso} de 4`} />
      </div>
      {preview && <VistaPreviaPdf archivo={preview} onCerrar={() => setPreview(null)} />}
    </div>
  );
}

export default function WizardSolicitud(props: WizardSolicitudProps) {
  const enNavegador = useSyncExternalStore(sinSuscripcion, navegadorDisponible, renderEnServidor);
  if (!enNavegador) return <p role="status" className={styles.pagina}>Cargando solicitud…</p>;
  return <Formulario key={`${props.sesion.id}:${props.procedimiento.codigo}`} {...props} />;
}
