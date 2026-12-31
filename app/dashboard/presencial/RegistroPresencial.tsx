"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronRight,
  CircleAlert,
  ClipboardCheck,
  Eye,
  FileCheck2,
  FileUp,
  Landmark,
  Loader2,
  LogOut,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import ProtectedRoute from "@/components/Auth/ProtectedRoute";
import VisorDocumentoModal from "@/components/Solicitudes/VisorDocumentoModal";
import type { FuenteDocumentoModal } from "@/components/Solicitudes/VisorDocumentoModal";
import { useAuth } from "@/context/AuthContext";
import { ApiError, getProcedimientos } from "@/lib/api";
import {
  getAdminSedes,
  registrarExpedientePresencial,
} from "@/lib/adminPresencialApi";
import { formatPlazoDias, formatTasaSoles } from "@/lib/formatters";
import { consultarReniec } from "@/lib/solicitudesApi";
import { formatBytes } from "@/lib/solicitudesHelpers";
import type { ExpedientePresencialCreado } from "@/types/adminPresencial";
import type { ProcedimientoResumen, SedePresentacion } from "@/types/catalogo";
import TicketTermicoView from "./TicketTermicoView";
import styles from "./presencial.module.css";

const MAX_PDF_MB = 25;

async function validarPdfEscaneado(archivo: File): Promise<string | null> {
  const nombre = archivo.name.toLowerCase();
  if (!nombre.endsWith(".pdf") || (archivo.type && archivo.type !== "application/pdf")) {
    return "Adjunta únicamente un archivo en formato PDF.";
  }
  if (!archivo.size) {
    return "El archivo PDF seleccionado está vacío.";
  }
  if (archivo.size > MAX_PDF_MB * 1024 * 1024) {
    return `El archivo excede el límite permitido de ${MAX_PDF_MB} MB.`;
  }
  try {
    const header = await archivo.slice(0, 5).text();
    if (header !== "%PDF-") {
      return "El contenido del archivo no corresponde a un PDF válido.";
    }
  } catch {
    return "No se pudo leer el archivo PDF seleccionado.";
  }
  return null;
}

function RegistroPresencialContenido() {
  const router = useRouter();
  const { user, logout } = useAuth();

  // Pantalla 2: expediente recién creado (muestra Ticket Térmico 80mm)
  const [expedienteCreado, setExpedienteCreado] =
    useState<ExpedientePresencialCreado | null>(null);

  // Bloque 01: Procedimiento TUPA
  const [busquedaProc, setBusquedaProc] = useState("");
  const [sugerencias, setSugerencias] = useState<ProcedimientoResumen[]>([]);
  const [buscandoProc, setBuscandoProc] = useState(false);
  const [sugerenciasAbiertas, setSugerenciasAbiertas] = useState(false);
  const [indiceActivo, setIndiceActivo] = useState(0);
  const [procedimiento, setProcedimiento] = useState<ProcedimientoResumen | null>(null);

  // Bloque 02: Identidad del solicitante
  const [dni, setDni] = useState("");
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [consultandoReniec, setConsultandoReniec] = useState(false);
  const [reniecVerificadoDni, setReniecVerificadoDni] = useState<string | null>(null);
  const [errorReniec, setErrorReniec] = useState("");

  // Bloque 03: Recepción física y digitalización
  const [sedes, setSedes] = useState<SedePresentacion[]>([]);
  const [cargandoSedes, setCargandoSedes] = useState(true);
  const [errorSedes, setErrorSedes] = useState("");
  const [sedeId, setSedeId] = useState<string>("");
  const [totalFolios, setTotalFolios] = useState<string>("1");
  const [numeroOperacion, setNumeroOperacion] = useState("");
  const [fechaPago, setFechaPago] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [archivoPdf, setArchivoPdf] = useState<File | null>(null);
  const [errorArchivo, setErrorArchivo] = useState("");
  const [arrastrando, setArrastrando] = useState(false);
  const [visorFuente, setVisorFuente] = useState<FuenteDocumentoModal | null>(null);

  // Envío
  const [enviando, setEnviando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Cargar las sedes físicas (Ciudad Universitaria + 6 filiales)
  useEffect(() => {
    const controller = new AbortController();
    void getAdminSedes({ signal: controller.signal })
      .then((lista) => {
        if (controller.signal.aborted) return;
        setSedes(lista);
        setSedeId((actual) => actual || (lista[0] ? String(lista[0].id) : ""));
        setCargandoSedes(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setErrorSedes(
          error instanceof ApiError
            ? error.message
            : "No se pudieron cargar las sedes y filiales habilitadas."
        );
        setCargandoSedes(false);
      });
    return () => controller.abort();
  }, []);

  // Autocompletado de procedimientos conectado a getProcedimientos({ q })
  useEffect(() => {
    if (procedimiento) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setBuscandoProc(true);
      void getProcedimientos(
        { q: busquedaProc.trim() || undefined, page_size: 10 },
        { signal: controller.signal }
      )
        .then((res) => {
          if (controller.signal.aborted) return;
          setSugerencias(res.results);
          setIndiceActivo(0);
          setBuscandoProc(false);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setBuscandoProc(false);
          }
        });
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [busquedaProc, procedimiento]);

  const sedeSeleccionada = useMemo(
    () => sedes.find((item) => String(item.id) === sedeId) ?? null,
    [sedes, sedeId]
  );

  const sedesCentrales = useMemo(() => sedes.filter((s) => !s.es_filial), [sedes]);
  const sedesFiliales = useMemo(() => sedes.filter((s) => s.es_filial), [sedes]);

  const reniecVerificado = Boolean(reniecVerificadoDni && reniecVerificadoDni === dni);

  function firstFieldError(campo: string): string | null {
    return fieldErrors[campo]?.[0] ?? null;
  }

  function clearFieldError(campo: string) {
    setFieldErrors((prev) => {
      if (!(campo in prev)) return prev;
      const next = { ...prev };
      delete next[campo];
      return next;
    });
  }

  function seleccionarProcedimiento(item: ProcedimientoResumen) {
    setProcedimiento(item);
    setBusquedaProc("");
    setSugerenciasAbiertas(false);
    clearFieldError("procedimiento_codigo");
    if (item.es_gratuito) {
      setNumeroOperacion("");
      setFechaPago("");
    }
  }

  async function handleConsultarReniec() {
    setErrorReniec("");
    const limpio = dni.trim();
    if (!/^\d{8}$/.test(limpio)) {
      setErrorReniec("Ingresa un DNI válido de 8 dígitos numéricos para consultar RENIEC.");
      return;
    }

    setConsultandoReniec(true);
    try {
      const res = await consultarReniec(limpio);
      const nombreCompleto = `${res.nombres} ${res.apellidos}`.trim();
      if (res.validado && nombreCompleto) {
        setNombre(nombreCompleto);
        setReniecVerificadoDni(limpio);
        clearFieldError("dni_administrado");
        clearFieldError("nombre_administrado");
      } else {
        setErrorReniec("No se obtuvieron datos validados para el DNI ingresado.");
      }
    } catch (error: unknown) {
      setErrorReniec(
        error instanceof ApiError
          ? error.message
          : "No se pudo consultar el servicio de identidad RENIEC."
      );
    } finally {
      setConsultandoReniec(false);
    }
  }

  async function handleSeleccionarArchivo(files: FileList | null) {
    if (!files || files.length === 0) return;
    if (files.length > 1) {
      setErrorArchivo("Selecciona un único archivo PDF consolidado.");
      return;
    }
    const seleccionado = files[0];
    const msgError = await validarPdfEscaneado(seleccionado);
    if (msgError) {
      setErrorArchivo(msgError);
      return;
    }
    setErrorArchivo("");
    clearFieldError("archivo_digitalizado");
    setArchivoPdf(seleccionado);
  }

  function ajustarFolios(delta: number) {
    const actual = Number(totalFolios) || 1;
    const siguiente = Math.max(1, Math.min(9999, actual + delta));
    setTotalFolios(String(siguiente));
    clearFieldError("total_folios");
  }

  function reiniciarFormulario() {
    setExpedienteCreado(null);
    setProcedimiento(null);
    setBusquedaProc("");
    setDni("");
    setNombre("");
    setCorreo("");
    setTelefono("");
    setReniecVerificadoDni(null);
    setErrorReniec("");
    setTotalFolios("1");
    setNumeroOperacion("");
    setFechaPago("");
    setObservaciones("");
    setArchivoPdf(null);
    setErrorArchivo("");
    setErrorGeneral("");
    setFieldErrors({});
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando) return;

    setErrorGeneral("");
    setFieldErrors({});

    const erroresLocales: Record<string, string[]> = {};
    const dniLimpio = dni.trim().toUpperCase();
    const nombreLimpio = nombre.trim();
    const foliosNum = Number(totalFolios);

    if (!procedimiento) {
      erroresLocales.procedimiento_codigo = [
        "Selecciona el procedimiento TUPA que solicita el administrado.",
      ];
    }
    if (!/^[A-Z0-9-]{6,20}$/.test(dniLimpio)) {
      erroresLocales.dni_administrado = [
        "Ingresa un DNI de 8 dígitos o documento de identidad válido.",
      ];
    }
    if (!nombreLimpio) {
      erroresLocales.nombre_administrado = [
        "Ingresa o valida en RENIEC el nombre completo del solicitante.",
      ];
    }
    if (correo.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo.trim())) {
      erroresLocales.correo_administrado = ["Ingresa un correo electrónico válido."];
    }
    if (!sedeId) {
      erroresLocales.sede_recepcion_id = [
        "Selecciona la sede o filial donde se recepciona el trámite.",
      ];
    }
    if (!Number.isInteger(foliosNum) || foliosNum < 1) {
      erroresLocales.total_folios = ["Indica la cantidad de folios recibidos (mínimo 1)."];
    }

    if (Object.keys(erroresLocales).length > 0) {
      setFieldErrors(erroresLocales);
      return;
    }

    if (!procedimiento) return;

    const formData = new FormData();
    formData.append("procedimiento_codigo", procedimiento.codigo);
    formData.append("dni_administrado", dniLimpio);
    formData.append("nombre_administrado", nombreLimpio);
    if (correo.trim()) formData.append("correo_administrado", correo.trim().toLowerCase());
    if (telefono.trim()) formData.append("telefono_administrado", telefono.trim());
    formData.append("sede_recepcion_id", sedeId);
    formData.append("total_folios", String(foliosNum));
    if (!procedimiento.es_gratuito) {
      if (numeroOperacion.trim()) {
        formData.append("numero_operacion_pago", numeroOperacion.trim());
      }
      if (fechaPago.trim()) {
        formData.append("fecha_pago", fechaPago.trim());
      }
    }
    if (observaciones.trim()) {
      formData.append("observaciones_solicitante", observaciones.trim());
    }
    if (archivoPdf) {
      formData.append("archivo_digitalizado", archivoPdf);
    }

    setEnviando(true);
    try {
      const creado = await registrarExpedientePresencial(formData);
      setExpedienteCreado(creado);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrorGeneral(error.message);
        if (error.fieldErrors) setFieldErrors(error.fieldErrors);
      } else {
        setErrorGeneral("No se pudo registrar el expediente presencial. Intenta nuevamente.");
      }
    } finally {
      setEnviando(false);
    }
  }

  async function handleLogout() {
    await logout();
    router.push("/login?tab=personal");
  }

  if (!user) return null;

  return (
    <div className={styles.wrapper}>
      {/* Topbar del Panel Administrativo (oculta al imprimir ticket) */}
      <header className={`${styles.topbar} ${styles.noPrint}`}>
        <div className={styles.topbarInner}>
          <Link href="/dashboard" className={styles.brand}>
            <span className={styles.brandBox} aria-hidden="true">
              <Landmark size={19} strokeWidth={2.2} />
            </span>
            <div>
              <strong>UNSAAC · PANEL TUPA</strong>
              <span>Mesa de Partes y Registro Presencial</span>
            </div>
          </Link>

          <nav className={styles.topNav} aria-label="Navegación administrativa">
            <Link href="/dashboard" className={styles.topLink}>
              Dashboard
            </Link>
            <Link
              href="/dashboard/presencial"
              aria-current="page"
              className={`${styles.topLink} ${styles.topLinkActive}`}
            >
              Registro Presencial
            </Link>
            <Link href="/catalogo" className={styles.topLink}>
              Ver Portal Público
            </Link>
            <button
              type="button"
              className={styles.btnSalir}
              onClick={() => void handleLogout()}
            >
              <LogOut size={15} aria-hidden="true" /> Cerrar sesión
            </button>
          </nav>
        </div>
      </header>

      <div className={styles.main}>
        {/* Breadcrumb y cabecera (ocultos en @media print) */}
        <nav className={`${styles.breadcrumbs} ${styles.noPrint}`} aria-label="Ruta de navegación">
          <Link href="/dashboard">Dashboard</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">
            {expedienteCreado
              ? `Ticket de Recepción · ${expedienteCreado.numero_expediente}`
              : "Registro Manual / Presencial"}
          </span>
        </nav>

        <header className={`${styles.pageHeader} ${styles.noPrint}`}>
          <div>
            <span className={styles.eyebrow}>
              <ClipboardCheck size={14} aria-hidden="true" />
              MESA DE PARTES · 7 SEDES Y FILIALES UNSAAC
            </span>
            <h1>
              {expedienteCreado
                ? "Vista Previa e Impresión del Cargo Presencial"
                : "Registro Manual / Presencial de Expediente"}
            </h1>
            <p className={styles.pageDesc}>
              {expedienteCreado
                ? "Entrega el ticket impreso al ciudadano con su código oficial de expediente y clave web de seguimiento."
                : "Recepción rápida en ventanilla para cualquiera de los 115 procedimientos TUPA en Ciudad Universitaria y las 6 filiales."}
            </p>
          </div>
        </header>

        {/* Pantalla 2: Ticket Térmico 80mm / A4 imprimible */}
        {expedienteCreado ? (
          <TicketTermicoView
            expediente={expedienteCreado}
            operadorNombre={user.nombre_completo}
            onNuevaSolicitud={reiniciarFormulario}
          />
        ) : (
          /* Pantalla 1: Formulario en 3 bloques + Tarjeta lateral Resumen de recepción */
          <form className={styles.formLayout} noValidate onSubmit={handleSubmit}>
            <div className={styles.formColumn}>
              {errorGeneral && (
                <div className={styles.alertError} role="alert">
                  <CircleAlert size={18} aria-hidden="true" />
                  <span>{errorGeneral}</span>
                </div>
              )}

              {/* BLOQUE 01: Procedimiento TUPA */}
              <section className={styles.blockCard} aria-labelledby="titulo-bloque-01">
                <div className={styles.blockHead}>
                  <span className={styles.blockNumber} aria-hidden="true">
                    01
                  </span>
                  <div>
                    <h2 id="titulo-bloque-01">Procedimiento TUPA</h2>
                    <p>
                      Busca por código o denominación cualquiera de los 115 trámites vigentes
                      (presenciales o virtuales).
                    </p>
                  </div>
                </div>

                {procedimiento ? (
                  <div className={styles.selectedProcCard}>
                    <div className={styles.selectedProcInfo}>
                      <div className={styles.selectedProcTags}>
                        <span className={styles.codePill}>{procedimiento.codigo}</span>
                        <span className={styles.modBadge}>
                          {procedimiento.canal_virtual ? "Virtual / Ventanilla" : "Presencial"}
                        </span>
                        <span
                          className={`${styles.tasaPill} ${
                            procedimiento.es_gratuito ? styles.tasaPillFree : ""
                          }`}
                        >
                          {formatTasaSoles(
                            procedimiento.monto_principal,
                            procedimiento.es_gratuito
                          )}
                        </span>
                      </div>
                      <strong>{procedimiento.denominacion}</strong>
                      <span>
                        {procedimiento.unidad_responsable.nombre} · Plazo:{" "}
                        {formatPlazoDias(procedimiento.plazo_dias_habiles)}
                      </span>
                    </div>

                    <button
                      type="button"
                      className={styles.btnSmallChange}
                      disabled={enviando}
                      onClick={() => {
                        setProcedimiento(null);
                        setSugerenciasAbiertas(true);
                      }}
                    >
                      Cambiar
                    </button>
                  </div>
                ) : (
                  <div className={styles.autocompleteWrap}>
                    <div className={styles.searchInputWrap}>
                      <Search size={17} aria-hidden="true" />
                      <input
                        id="buscador-procedimiento"
                        type="search"
                        role="combobox"
                        aria-label="Buscar procedimiento TUPA por código o nombre"
                        aria-expanded={sugerenciasAbiertas}
                        aria-controls="lista-sugerencias-proc"
                        aria-autocomplete="list"
                        placeholder="Escribe código (ej. PA51000A49, PA5100A9C5) o denominación…"
                        value={busquedaProc}
                        onFocus={() => setSugerenciasAbiertas(true)}
                        onChange={(event) => {
                          setBusquedaProc(event.target.value);
                          setSugerenciasAbiertas(true);
                        }}
                        onKeyDown={(event) => {
                          if (!sugerenciasAbiertas || sugerencias.length === 0) return;
                          if (event.key === "ArrowDown") {
                            event.preventDefault();
                            setIndiceActivo((i) => (i + 1) % sugerencias.length);
                          } else if (event.key === "ArrowUp") {
                            event.preventDefault();
                            setIndiceActivo(
                              (i) => (i - 1 + sugerencias.length) % sugerencias.length
                            );
                          } else if (event.key === "Enter") {
                            event.preventDefault();
                            const elegido = sugerencias[indiceActivo];
                            if (elegido) seleccionarProcedimiento(elegido);
                          } else if (event.key === "Escape") {
                            setSugerenciasAbiertas(false);
                          }
                        }}
                      />
                      {buscandoProc && (
                        <Loader2 size={16} className={styles.spinner} aria-hidden="true" />
                      )}
                    </div>

                    {sugerenciasAbiertas && (
                      <ul
                        id="lista-sugerencias-proc"
                        role="listbox"
                        className={styles.suggestionsList}
                      >
                        {sugerencias.length === 0 ? (
                          <li className={styles.suggestionEmpty}>
                            {buscandoProc
                              ? "Buscando procedimientos en el catálogo TUPA…"
                              : "No se encontraron procedimientos con ese criterio."}
                          </li>
                        ) : (
                          sugerencias.map((item, idx) => (
                            <li
                              key={item.codigo}
                              role="option"
                              aria-selected={idx === indiceActivo}
                              className={styles.suggestionItem}
                            >
                              <button
                                type="button"
                                className={`${styles.suggestionBtn} ${
                                  idx === indiceActivo ? styles.suggestionActive : ""
                                }`}
                                onClick={() => seleccionarProcedimiento(item)}
                              >
                                <div className={styles.suggestionTop}>
                                  <span className={styles.codePill}>{item.codigo}</span>
                                  <span
                                    className={`${styles.tasaPill} ${
                                      item.es_gratuito ? styles.tasaPillFree : ""
                                    }`}
                                  >
                                    {formatTasaSoles(item.monto_principal, item.es_gratuito)}
                                  </span>
                                </div>
                                <span className={styles.suggestionName}>
                                  {item.denominacion}
                                </span>
                                <span className={styles.suggestionMeta}>
                                  {item.unidad_responsable.nombre} ·{" "}
                                  {item.canal_virtual ? "Virtual / Presencial" : "Presencial"}
                                </span>
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>
                )}

                {firstFieldError("procedimiento_codigo") && (
                  <p className={styles.fieldError} role="alert">
                    {firstFieldError("procedimiento_codigo")}
                  </p>
                )}
              </section>

              {/* BLOQUE 02: Identidad del solicitante */}
              <section className={styles.blockCard} aria-labelledby="titulo-bloque-02">
                <div className={styles.blockHead}>
                  <span className={styles.blockNumber} aria-hidden="true">
                    02
                  </span>
                  <div>
                    <h2 id="titulo-bloque-02">Identidad del solicitante</h2>
                    <p>
                      Ingresa el DNI del ciudadano para validarlo con RENIEC y registra sus datos
                      de contacto opcionales.
                    </p>
                  </div>
                </div>

                <div className={styles.dniRow}>
                  <div className={styles.field}>
                    <label htmlFor="presencial-dni">DNI (8 dígitos)</label>
                    <input
                      id="presencial-dni"
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      className={styles.codeInput}
                      placeholder="Ej. 72938471"
                      value={dni}
                      disabled={enviando || consultandoReniec}
                      aria-invalid={Boolean(firstFieldError("dni_administrado"))}
                      onChange={(event) => {
                        const soloDigitos = event.target.value.replace(/\D/g, "").slice(0, 8);
                        setDni(soloDigitos);
                        setErrorReniec("");
                        clearFieldError("dni_administrado");
                      }}
                      required
                    />
                  </div>

                  <button
                    type="button"
                    className={styles.btnReniec}
                    disabled={enviando || consultandoReniec || dni.length !== 8}
                    onClick={() => void handleConsultarReniec()}
                  >
                    {consultandoReniec ? (
                      <>
                        <Loader2 size={15} className={styles.spinner} aria-hidden="true" />
                        <span>Consultando…</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={16} aria-hidden="true" />
                        <span>Consultar RENIEC</span>
                      </>
                    )}
                  </button>
                </div>

                {firstFieldError("dni_administrado") && (
                  <p className={styles.fieldError} role="alert">
                    {firstFieldError("dni_administrado")}
                  </p>
                )}

                {errorReniec && (
                  <p className={styles.fieldError} role="alert">
                    {errorReniec}
                  </p>
                )}

                {reniecVerificado && (
                  <span className={styles.reniecBadge} role="status">
                    <ShieldCheck size={15} aria-hidden="true" />
                    Verificado en RENIEC
                  </span>
                )}

                <div className={styles.field}>
                  <label htmlFor="presencial-nombre">Nombres y apellidos completos</label>
                  <input
                    id="presencial-nombre"
                    type="text"
                    maxLength={200}
                    placeholder="Se completa automáticamente con RENIEC o ingrésalo manualmente"
                    value={nombre}
                    disabled={enviando}
                    aria-invalid={Boolean(firstFieldError("nombre_administrado"))}
                    onChange={(event) => {
                      setNombre(event.target.value);
                      clearFieldError("nombre_administrado");
                    }}
                    required
                  />
                  {firstFieldError("nombre_administrado") && (
                    <span className={styles.fieldError}>
                      {firstFieldError("nombre_administrado")}
                    </span>
                  )}
                </div>

                <div className={styles.row2}>
                  <div className={styles.field}>
                    <label htmlFor="presencial-correo">Correo electrónico (opcional)</label>
                    <input
                      id="presencial-correo"
                      type="email"
                      placeholder="ciudadano@correo.com"
                      value={correo}
                      disabled={enviando}
                      aria-invalid={Boolean(firstFieldError("correo_administrado"))}
                      onChange={(event) => {
                        setCorreo(event.target.value);
                        clearFieldError("correo_administrado");
                      }}
                    />
                    {firstFieldError("correo_administrado") && (
                      <span className={styles.fieldError}>
                        {firstFieldError("correo_administrado")}
                      </span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="presencial-celular">Celular de contacto (opcional)</label>
                    <input
                      id="presencial-celular"
                      type="tel"
                      inputMode="numeric"
                      maxLength={9}
                      placeholder="Ej. 984123456"
                      value={telefono}
                      disabled={enviando}
                      aria-invalid={Boolean(firstFieldError("telefono_administrado"))}
                      onChange={(event) => {
                        setTelefono(event.target.value.replace(/\D/g, "").slice(0, 9));
                        clearFieldError("telefono_administrado");
                      }}
                    />
                    {firstFieldError("telefono_administrado") && (
                      <span className={styles.fieldError}>
                        {firstFieldError("telefono_administrado")}
                      </span>
                    )}
                  </div>
                </div>
              </section>

              {/* BLOQUE 03: Recepción física y digitalización */}
              <section className={styles.blockCard} aria-labelledby="titulo-bloque-03">
                <div className={styles.blockHead}>
                  <span className={styles.blockNumber} aria-hidden="true">
                    03
                  </span>
                  <div>
                    <h2 id="titulo-bloque-03">Recepción física y digitalización</h2>
                    <p>
                      Indica la sede física, el conteo de folios recibidos y adjunta opcionalmente
                      el PDF escaneado del expediente.
                    </p>
                  </div>
                </div>

                <div className={styles.row2}>
                  <div className={styles.field}>
                    <label htmlFor="presencial-sede">Sede / Filial física</label>
                    <select
                      id="presencial-sede"
                      value={sedeId}
                      disabled={enviando || cargandoSedes || sedes.length === 0}
                      aria-invalid={Boolean(firstFieldError("sede_recepcion_id"))}
                      onChange={(event) => {
                        setSedeId(event.target.value);
                        clearFieldError("sede_recepcion_id");
                      }}
                      required
                    >
                      {cargandoSedes && <option value="">Cargando sedes UNSAAC…</option>}
                      {!cargandoSedes && sedesCentrales.length > 0 && (
                        <optgroup label="Sede Central">
                          {sedesCentrales.map((s) => (
                            <option key={s.id} value={String(s.id)}>
                              {s.ubicacion} — {s.unidad_presentacion}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {!cargandoSedes && sedesFiliales.length > 0 && (
                        <optgroup label="Filiales Regionales">
                          {sedesFiliales.map((s) => (
                            <option key={s.id} value={String(s.id)}>
                              {s.ubicacion} — {s.unidad_presentacion}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    {errorSedes && <span className={styles.fieldError}>{errorSedes}</span>}
                    {firstFieldError("sede_recepcion_id") && (
                      <span className={styles.fieldError}>
                        {firstFieldError("sede_recepcion_id")}
                      </span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="presencial-folios">Folios recibidos</label>
                    <div className={styles.foliosControl}>
                      <button
                        type="button"
                        className={styles.folioStepBtn}
                        disabled={enviando || Number(totalFolios) <= 1}
                        onClick={() => ajustarFolios(-1)}
                        aria-label="Restar un folio"
                      >
                        −
                      </button>
                      <input
                        id="presencial-folios"
                        type="number"
                        min={1}
                        max={9999}
                        value={totalFolios}
                        disabled={enviando}
                        aria-invalid={Boolean(firstFieldError("total_folios"))}
                        onChange={(event) => {
                          setTotalFolios(event.target.value);
                          clearFieldError("total_folios");
                        }}
                        required
                      />
                      <button
                        type="button"
                        className={styles.folioStepBtn}
                        disabled={enviando}
                        onClick={() => ajustarFolios(1)}
                        aria-label="Sumar un folio"
                      >
                        +
                      </button>
                    </div>
                    {firstFieldError("total_folios") && (
                      <span className={styles.fieldError}>
                        {firstFieldError("total_folios")}
                      </span>
                    )}
                  </div>
                </div>

                {/* Campos opcionales de pago si el trámite no es gratuito */}
                {procedimiento && !procedimiento.es_gratuito && (
                  <div className={styles.pagoBox}>
                    <div className={styles.pagoBoxHead}>
                      <strong>Comprobante de pago en ventanilla (opcional)</strong>
                      <span>
                        Tasa TUPA:{" "}
                        {formatTasaSoles(procedimiento.monto_principal, false)}
                      </span>
                    </div>
                    <div className={styles.row2}>
                      <div className={styles.field}>
                        <label htmlFor="presencial-operacion">N.º de operación / recibo</label>
                        <input
                          id="presencial-operacion"
                          type="text"
                          maxLength={60}
                          placeholder="Ej. BN-0048291"
                          value={numeroOperacion}
                          disabled={enviando}
                          onChange={(event) => setNumeroOperacion(event.target.value)}
                        />
                      </div>
                      <div className={styles.field}>
                        <label htmlFor="presencial-fecha-pago">Fecha de pago</label>
                        <input
                          id="presencial-fecha-pago"
                          type="date"
                          value={fechaPago}
                          disabled={enviando}
                          onChange={(event) => setFechaPago(event.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Dropzone PDF escaneado opcional (<= 25 MB) */}
                <div className={styles.field}>
                  <label>Digitalización del expediente en PDF (opcional · máx. 25 MB)</label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    hidden
                    accept=".pdf,application/pdf"
                    disabled={enviando}
                    aria-label="Adjuntar PDF escaneado del expediente"
                    onChange={(event) => {
                      void handleSeleccionarArchivo(event.currentTarget.files);
                      event.currentTarget.value = "";
                    }}
                  />

                  {archivoPdf ? (
                    <div className={styles.fileReadyBox}>
                      <div className={styles.fileReadyInfo}>
                        <FileCheck2 size={20} aria-hidden="true" />
                        <div>
                          <strong>{archivoPdf.name}</strong>
                          <span>{formatBytes(archivoPdf.size)} · PDF listo para adjuntar</span>
                        </div>
                      </div>
                      <div className={styles.fileReadyActions}>
                        <button
                          type="button"
                          className={styles.btnMini}
                          onClick={() =>
                            setVisorFuente({
                              tipo: "local",
                              titulo: "Expediente digitalizado (PDF)",
                              archivo: archivoPdf,
                            })
                          }
                        >
                          <Eye size={14} aria-hidden="true" /> Previsualizar
                        </button>
                        <button
                          type="button"
                          className={styles.btnMiniDanger}
                          disabled={enviando}
                          onClick={() => setArchivoPdf(null)}
                          aria-label="Quitar archivo PDF"
                        >
                          <Trash2 size={14} aria-hidden="true" /> Quitar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`${styles.dropzone} ${
                        arrastrando ? styles.dropzoneActive : ""
                      }`}
                      onDragOver={(event) => {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = "copy";
                        setArrastrando(true);
                      }}
                      onDragLeave={() => setArrastrando(false)}
                      onDrop={(event) => {
                        event.preventDefault();
                        setArrastrando(false);
                        void handleSeleccionarArchivo(event.dataTransfer.files);
                      }}
                    >
                      <FileUp size={22} aria-hidden="true" />
                      <p>Arrastra aquí el expediente escaneado en PDF o selecciónalo</p>
                      <span>Formato PDF · Tamaño máximo {MAX_PDF_MB} MB</span>
                      <button
                        type="button"
                        className={styles.btnMini}
                        disabled={enviando}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        Seleccionar PDF
                      </button>
                    </div>
                  )}

                  {(errorArchivo || firstFieldError("archivo_digitalizado")) && (
                    <span className={styles.fieldError} role="alert">
                      {errorArchivo || firstFieldError("archivo_digitalizado")}
                    </span>
                  )}
                </div>

                <div className={styles.field}>
                  <label htmlFor="presencial-obs">Observaciones de ventanilla (opcional)</label>
                  <textarea
                    id="presencial-obs"
                    rows={2}
                    placeholder="Ej. Presenta copias fedateadas en Mesa de Partes."
                    value={observaciones}
                    disabled={enviando}
                    onChange={(event) => setObservaciones(event.target.value)}
                  />
                </div>
              </section>
            </div>

            {/* Tarjeta lateral: Resumen de recepción (en vivo) */}
            <aside className={styles.summaryAside} aria-label="Resumen de recepción">
              <div className={styles.summaryHead}>
                <ClipboardCheck size={18} aria-hidden="true" />
                <h2>Resumen de recepción</h2>
              </div>

              <div className={styles.summaryBody}>
                <dl className={styles.summaryList}>
                  <div className={styles.summaryItem}>
                    <dt>Punto de atención</dt>
                    <dd>Ventanilla Presencial · {user.nombre_completo}</dd>
                  </div>

                  <div className={styles.summaryItem}>
                    <dt>Sede / Filial física</dt>
                    <dd className={!sedeSeleccionada ? styles.summaryMuted : undefined}>
                      {sedeSeleccionada
                        ? `${sedeSeleccionada.ubicacion} (${sedeSeleccionada.unidad_presentacion})`
                        : "Sin seleccionar"}
                    </dd>
                  </div>

                  <div className={styles.summaryItem}>
                    <dt>Procedimiento TUPA</dt>
                    <dd className={!procedimiento ? styles.summaryMuted : undefined}>
                      {procedimiento
                        ? `${procedimiento.codigo} — ${procedimiento.denominacion}`
                        : "Pendiente de seleccionar"}
                    </dd>
                  </div>

                  <div className={styles.summaryItem}>
                    <dt>Solicitante</dt>
                    <dd className={!nombre.trim() ? styles.summaryMuted : undefined}>
                      {nombre.trim()
                        ? `${nombre.trim()}${dni ? ` (DNI ${dni})` : ""}`
                        : "Pendiente de ingresar"}
                    </dd>
                  </div>

                  <div className={styles.summaryItem}>
                    <dt>Folios recibidos</dt>
                    <dd>
                      {Number(totalFolios) > 0
                        ? `${totalFolios} ${Number(totalFolios) === 1 ? "folio" : "folios"}`
                        : "—"}
                    </dd>
                  </div>

                  <div className={styles.summaryItem}>
                    <dt>Documento adjunto</dt>
                    <dd className={!archivoPdf ? styles.summaryMuted : undefined}>
                      {archivoPdf
                        ? `${archivoPdf.name} (${formatBytes(archivoPdf.size)})`
                        : "Solo expediente físico (sin PDF)"}
                    </dd>
                  </div>
                </dl>

                <button
                  type="submit"
                  className={styles.btnPrimario}
                  disabled={enviando || cargandoSedes}
                >
                  {enviando ? (
                    <>
                      <Loader2 size={17} className={styles.spinner} aria-hidden="true" />
                      <span>Registrando expediente…</span>
                    </>
                  ) : (
                    <>
                      <span>Registrar y ver cargo</span>
                      <ArrowRight size={17} aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </aside>
          </form>
        )}
      </div>

      {/* Visor de PDF local para verificar el escaneo antes de registrar */}
      <VisorDocumentoModal fuente={visorFuente} onCerrar={() => setVisorFuente(null)} />
    </div>
  );
}

export default function RegistroPresencial() {
  return (
    <ProtectedRoute
      requirePersonal
      loadingLabel="Verificando acceso a ventanilla presencial…"
    >
      <RegistroPresencialContenido />
    </ProtectedRoute>
  );
}
