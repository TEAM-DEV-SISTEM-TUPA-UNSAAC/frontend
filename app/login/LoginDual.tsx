"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  CircleAlert,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Headphones,
  Info,
  KeyRound,
  Landmark,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Search,
  ShieldCheck,
  UserPlus,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ApiError } from "@/lib/api";
import { consultaRapidaExpediente } from "@/lib/solicitudesApi";
import type { TipoDocumentoIdentidad, UsuarioPerfil } from "@/types/auth";
import styles from "./login.module.css";

type TabLogin = "ciudadano" | "personal";

function sanitizeNextPath(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/login")) {
    return null;
  }
  return trimmed;
}

function getDefaultDestination(user: UsuarioPerfil): string {
  return user.es_personal ? "/dashboard" : "/solicitudes";
}

export default function LoginDual() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    isAuthenticated,
    isLoading,
    loginAsCiudadano,
    registerAsCiudadano,
    loginAsPersonal,
  } = useAuth();

  const nextUrl = sanitizeNextPath(searchParams.get("next"));
  const initialTab: TabLogin =
    searchParams.get("tab") === "personal" ? "personal" : "ciudadano";
  const initialRegistro = searchParams.get("modo") === "registro";

  const [tab, setTab] = useState<TabLogin>(initialTab);
  const [modoRegistro, setModoRegistro] = useState(initialRegistro);

  // Estado Login Ciudadano
  const [tipoDoc, setTipoDoc] = useState<TipoDocumentoIdentidad>("DNI");
  const [numeroDoc, setNumeroDoc] = useState("");
  const [passwordCiudadano, setPasswordCiudadano] = useState("");
  const [verPassCiudadano, setVerPassCiudadano] = useState(false);

  // Estado Registro Ciudadano
  const [regTipoDoc, setRegTipoDoc] = useState<TipoDocumentoIdentidad>("DNI");
  const [regNumeroDoc, setRegNumeroDoc] = useState("");
  const [regNombres, setRegNombres] = useState("");
  const [regApellidos, setRegApellidos] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regTelefono, setRegTelefono] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [verPassRegistro, setVerPassRegistro] = useState(false);

  // Estado Login Personal
  const [emailPersonal, setEmailPersonal] = useState("");
  const [passwordPersonal, setPasswordPersonal] = useState("");
  const [verPassPersonal, setVerPassPersonal] = useState(false);

  // Feedback del formulario principal
  const [enviando, setEnviando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState("");
  const [avisoSesionExpirada, setAvisoSesionExpirada] = useState(
    () => searchParams.get("motivo") === "sesion_expirada"
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  // Modal Consulta Rápida
  const [consultaAbierta, setConsultaAbierta] = useState(false);
  const [codigoConsulta, setCodigoConsulta] = useState("");
  const [claveConsulta, setClaveConsulta] = useState("");
  const [consultando, setConsultando] = useState(false);
  const [errorConsulta, setErrorConsulta] = useState("");

  const consultaDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      router.replace(nextUrl ?? getDefaultDestination(user));
    }
  }, [isLoading, isAuthenticated, user, nextUrl, router]);

  useEffect(() => {
    const dialog = consultaDialogRef.current;
    if (!dialog) return;
    if (consultaAbierta) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [consultaAbierta]);

  function limpiarErrores() {
    setErrorGeneral("");
    setAvisoSesionExpirada(false);
    setFieldErrors({});
  }

  function cambiarTab(siguiente: TabLogin) {
    setTab(siguiente);
    setModoRegistro(false);
    limpiarErrores();
  }

  function firstFieldError(campo: string): string | null {
    return fieldErrors[campo]?.[0] ?? null;
  }

  function handleDocChange(
    valor: string,
    tipo: TipoDocumentoIdentidad,
    setter: (next: string) => void
  ) {
    if (tipo === "DNI") {
      setter(valor.replace(/\D/g, "").slice(0, 8));
    } else {
      setter(valor.replace(/[^a-zA-Z0-9-]/g, "").toUpperCase().slice(0, 20));
    }
  }

  async function handleSubmitCiudadano(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    limpiarErrores();

    const docLimpio = numeroDoc.trim().toUpperCase();
    if (tipoDoc === "DNI" && !/^\d{8}$/.test(docLimpio)) {
      setFieldErrors({
        numero_documento: ["Ingresa un DNI válido de 8 dígitos numéricos."],
      });
      return;
    }
    if (tipoDoc !== "DNI" && docLimpio.length < 6) {
      setFieldErrors({
        numero_documento: ["Ingresa un número de documento válido (mínimo 6 caracteres)."],
      });
      return;
    }
    if (!passwordCiudadano) {
      setFieldErrors({ password: ["Ingresa tu contraseña."] });
      return;
    }

    setEnviando(true);
    try {
      const perfil = await loginAsCiudadano({
        tipo_documento: tipoDoc,
        numero_documento: docLimpio,
        password: passwordCiudadano,
      });
      router.replace(nextUrl ?? getDefaultDestination(perfil));
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrorGeneral(error.message);
        if (error.fieldErrors) setFieldErrors(error.fieldErrors);
      } else {
        setErrorGeneral("No se pudo iniciar sesión. Intenta nuevamente.");
      }
    } finally {
      setEnviando(false);
    }
  }

  async function handleSubmitRegistro(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    limpiarErrores();

    const erroresLocales: Record<string, string[]> = {};
    const docLimpio = regNumeroDoc.trim().toUpperCase();

    if (regTipoDoc === "DNI" && !/^\d{8}$/.test(docLimpio)) {
      erroresLocales.numero_documento = ["El DNI debe tener exactamente 8 dígitos."];
    } else if (regTipoDoc !== "DNI" && !/^[A-Z0-9-]{6,20}$/.test(docLimpio)) {
      erroresLocales.numero_documento = ["Ingresa un número de documento válido (6 a 20 caracteres)."];
    }
    if (!regNombres.trim()) {
      erroresLocales.nombres = ["Ingresa tus nombres."];
    }
    if (!regApellidos.trim()) {
      erroresLocales.apellidos = ["Ingresa tus apellidos."];
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(regEmail.trim())) {
      erroresLocales.email = ["Ingresa un correo electrónico válido."];
    }
    if (regTelefono.trim() && !/^\d{9}$/.test(regTelefono.trim())) {
      erroresLocales.telefono = ["El celular debe contener 9 dígitos."];
    }
    if (regPassword.length < 8) {
      erroresLocales.password = ["La contraseña debe tener al menos 8 caracteres."];
    }
    if (regPassword !== regConfirmPassword) {
      erroresLocales.confirm_password = ["Las contraseñas no coinciden."];
    }

    if (Object.keys(erroresLocales).length > 0) {
      setFieldErrors(erroresLocales);
      return;
    }

    setEnviando(true);
    try {
      const perfil = await registerAsCiudadano({
        tipo_documento: regTipoDoc,
        numero_documento: docLimpio,
        nombres: regNombres.trim(),
        apellidos: regApellidos.trim(),
        email: regEmail.trim().toLowerCase(),
        telefono: regTelefono.trim(),
        password: regPassword,
      });
      router.replace(nextUrl ?? getDefaultDestination(perfil));
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrorGeneral(error.message);
        if (error.fieldErrors) setFieldErrors(error.fieldErrors);
      } else {
        setErrorGeneral("No se pudo completar el registro. Intenta nuevamente.");
      }
    } finally {
      setEnviando(false);
    }
  }

  async function handleSubmitPersonal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    limpiarErrores();

    const correo = emailPersonal.trim().toLowerCase();
    if (!correo.endsWith("@unsaac.edu.pe")) {
      setFieldErrors({
        email: ["Debe ingresar con su correo institucional (@unsaac.edu.pe)."],
      });
      return;
    }
    if (!passwordPersonal) {
      setFieldErrors({ password: ["Ingresa tu contraseña institucional."] });
      return;
    }

    setEnviando(true);
    try {
      const perfil = await loginAsPersonal({
        email: correo,
        password: passwordPersonal,
      });
      router.replace(nextUrl ?? getDefaultDestination(perfil));
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrorGeneral(error.message);
        if (error.fieldErrors) setFieldErrors(error.fieldErrors);
      } else {
        setErrorGeneral("No se pudo verificar tu cuenta institucional.");
      }
    } finally {
      setEnviando(false);
    }
  }

  async function handleSubmitConsultaRapida(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorConsulta("");

    const num = codigoConsulta.replace(/\s+/g, "").toUpperCase();
    const clv = claveConsulta.replace(/\s+/g, "").toUpperCase();
    if (!num || !clv) {
      setErrorConsulta("Ingresa tanto el código de expediente como la clave de seguridad web.");
      return;
    }

    setConsultando(true);
    try {
      const res = await consultaRapidaExpediente({
        numero_expediente: num,
        clave_seguridad: clv,
      });
      setConsultaAbierta(false);
      router.push(
        `/solicitudes/${encodeURIComponent(res.numero_expediente)}?clave=${encodeURIComponent(clv)}`
      );
    } catch (error: unknown) {
      setErrorConsulta(
        error instanceof ApiError
          ? error.message
          : "No pudimos validar las credenciales del expediente."
      );
    } finally {
      setConsultando(false);
    }
  }

  return (
    <div className={styles.wrapper}>
      {/* Top Header propio del Login (fiel a 212952.png) */}
      <header className={styles.topHeader}>
        <div className={styles.topHeaderInner}>
          <Link href="/" className={styles.brand}>
            <span className={styles.brandBox} aria-hidden="true">
              <Landmark size={19} strokeWidth={2.2} />
            </span>
            <span className={styles.brandTexts}>
              <strong>UNSAAC</strong>
              <span>Portal TUPA Digital</span>
            </span>
          </Link>

          <nav className={styles.topNav} aria-label="Accesos públicos">
            <Link href="/" className={styles.topLink}>
              Portal Público
            </Link>
            <Link href="/ayuda" className={styles.topLink}>
              Mesa de Ayuda
            </Link>
            <span className={styles.sslBadge}>
              <ShieldCheck size={14} aria-hidden="true" /> Acceso Seguro SSL
            </span>
          </nav>
        </div>
      </header>

      <div className={styles.mainContent}>
        <div className={styles.splitGrid}>
          {/* Panel Izquierdo Institucional Navy */}
          <aside className={styles.heroCard} aria-label="Información institucional UNSAAC">
            <span className={styles.heroPill}>
              <span className={styles.heroDot} aria-hidden="true" />
              PLATAFORMA OFICIAL TUPA UNSAAC
            </span>

            <p className={styles.heroUni}>
              UNIVERSIDAD NACIONAL DE SAN ANTONIO ABAD DEL CUSCO
            </p>
            <h2 className={styles.heroTitle}>
              Gestión Digital de Procedimientos Administrativos
            </h2>
            <p className={styles.heroDesc}>
              Acceso unificado para el seguimiento en tiempo real, presentación virtual de
              requisitos y tramitación arancelaria conforme al Texto Único de Procedimientos
              Administrativos.
            </p>

            <div className={styles.campusCard}>
              <div className={styles.campusOverlay}>
                <span className={styles.campusBadge}>
                  <Landmark size={13} aria-hidden="true" /> Ciudad Universitaria Perayoc · Cusco
                </span>
                <span className={styles.campusRes}>Compendio TUPA Vigente</span>
              </div>
            </div>

            <dl className={styles.statsGrid}>
              <div className={styles.statBox}>
                <dt>Trámites TUPA</dt>
                <dd>115</dd>
              </div>
              <div className={styles.statBox}>
                <dt>Trazabilidad</dt>
                <dd>100%</dd>
              </div>
              <div className={styles.statBox}>
                <dt>Sesión Segura</dt>
                <dd>JWT</dd>
              </div>
            </dl>

            <div className={styles.helpBox}>
              <div className={styles.helpTop}>
                <Headphones size={16} aria-hidden="true" />
                <strong>Mesa de Ayuda &amp; Atención al Administrado</strong>
              </div>
              <p>
                Central Telefónica: (084) 604100 · Anexo 1042 · Horario: Lun a Vie 08:00 - 15:30
                hrs.
              </p>
              <div className={styles.helpFoot}>
                <Link href="/ayuda" className={styles.helpLink}>
                  Guía del Administrado <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <span>Cusco, Perú</span>
              </div>
            </div>
          </aside>

          {/* Panel Derecho: Formulario Dual */}
          <section className={styles.authCard} aria-labelledby="titulo-auth">
            <div className={styles.authHeader}>
              <div>
                <span className={styles.authEyebrow}>AUTENTICACIÓN SEGURA</span>
                <h1 id="titulo-auth">
                  {tab === "ciudadano" && modoRegistro ? "Crear Cuenta Ciudadana" : "Iniciar Sesión"}
                </h1>
              </div>
              <span className={styles.portalPill}>
                <span className={styles.portalDot} aria-hidden="true" />
                Portal de Servicios UNSAAC
              </span>
            </div>

            {nextUrl && (
              <div className={styles.nextNotice} role="status">
                <Info size={16} aria-hidden="true" />
                <span>Inicia sesión para continuar con la sección solicitada.</span>
              </div>
            )}

            {/* Tabs Duales */}
            <div
              className={styles.tabList}
              role="tablist"
              aria-label="Tipo de acceso"
              onKeyDown={(event) => {
                if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                  event.preventDefault();
                  const siguiente: TabLogin = tab === "ciudadano" ? "personal" : "ciudadano";
                  cambiarTab(siguiente);
                  document.getElementById(`tab-${siguiente}`)?.focus();
                }
              }}
            >
              <button
                type="button"
                role="tab"
                id="tab-ciudadano"
                tabIndex={tab === "ciudadano" ? 0 : -1}
                aria-selected={tab === "ciudadano"}
                aria-controls="panel-ciudadano"
                className={`${styles.tabBtn} ${tab === "ciudadano" ? styles.tabActive : ""}`}
                onClick={() => cambiarTab("ciudadano")}
              >
                <UserRound size={16} aria-hidden="true" />
                <span>Ciudadanos y Estudiantes</span>
              </button>
              <button
                type="button"
                role="tab"
                id="tab-personal"
                tabIndex={tab === "personal" ? 0 : -1}
                aria-selected={tab === "personal"}
                aria-controls="panel-personal"
                className={`${styles.tabBtn} ${tab === "personal" ? styles.tabActive : ""}`}
                onClick={() => cambiarTab("personal")}
              >
                <Briefcase size={16} aria-hidden="true" />
                <span>Personal &amp; Docentes</span>
              </button>
            </div>

            {avisoSesionExpirada && !errorGeneral && (
              <div className={styles.infoBanner} role="status" aria-live="polite">
                <Info size={16} aria-hidden="true" />
                <p>
                  Tu sesión expiró por seguridad. Inicia sesión nuevamente para continuar con tu
                  trámite.
                </p>
              </div>
            )}

            {errorGeneral && (
              <div className={styles.errorAlert} role="alert">
                <CircleAlert size={17} aria-hidden="true" />
                <span>{errorGeneral}</span>
              </div>
            )}

            {/* Pestaña 1: Ciudadanos y Estudiantes (Login o Registro Rápido) */}
            {tab === "ciudadano" && !modoRegistro && (
              <form
                id="panel-ciudadano"
                role="tabpanel"
                aria-labelledby="tab-ciudadano"
                className={styles.form}
                noValidate
                onSubmit={handleSubmitCiudadano}
              >
                <div className={styles.infoBanner}>
                  <Info size={16} aria-hidden="true" />
                  <p>
                    Postulantes, estudiantes, egresados y personas naturales pueden gestionar o
                    consultar expedientes con su documento oficial.
                  </p>
                </div>

                <div className={styles.twoCols}>
                  <div className={styles.field}>
                    <label htmlFor="login-tipo-doc">Tipo Documento</label>
                    <select
                      id="login-tipo-doc"
                      value={tipoDoc}
                      disabled={enviando}
                      onChange={(event) => {
                        const nextTipo = event.target.value as TipoDocumentoIdentidad;
                        setTipoDoc(nextTipo);
                        setNumeroDoc("");
                      }}
                    >
                      <option value="DNI">D.N.I.</option>
                      <option value="CE">Carné de Extranjería</option>
                      <option value="PASAPORTE">Pasaporte</option>
                    </select>
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="login-numero-doc">Número de Documento</label>
                    <input
                      id="login-numero-doc"
                      type="text"
                      inputMode={tipoDoc === "DNI" ? "numeric" : "text"}
                      autoComplete="username"
                      disabled={enviando}
                      placeholder={tipoDoc === "DNI" ? "Ej. 72938471" : "Ej. CE123456"}
                      value={numeroDoc}
                      aria-invalid={Boolean(firstFieldError("numero_documento"))}
                      onChange={(event) =>
                        handleDocChange(event.target.value, tipoDoc, setNumeroDoc)
                      }
                      required
                    />
                    {firstFieldError("numero_documento") && (
                      <span className={styles.fieldError}>
                        {firstFieldError("numero_documento")}
                      </span>
                    )}
                  </div>
                </div>

                <div className={styles.field}>
                  <div className={styles.labelRow}>
                    <label htmlFor="login-pass-ciudadano">Contraseña</label>
                    <Link href="/ayuda#orientacion" className={styles.smallLink}>
                      ¿Necesitas ayuda?
                    </Link>
                  </div>
                  <div className={styles.passwordWrap}>
                    <Lock size={16} className={styles.inputIcon} aria-hidden="true" />
                    <input
                      id="login-pass-ciudadano"
                      type={verPassCiudadano ? "text" : "password"}
                      autoComplete="current-password"
                      disabled={enviando}
                      placeholder="Ingresa tu contraseña de acceso"
                      value={passwordCiudadano}
                      aria-invalid={Boolean(firstFieldError("password"))}
                      onChange={(event) => setPasswordCiudadano(event.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className={styles.eyeBtn}
                      onClick={() => setVerPassCiudadano((prev) => !prev)}
                      aria-label={verPassCiudadano ? "Ocultar contraseña" : "Mostrar contraseña"}
                    >
                      {verPassCiudadano ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {firstFieldError("password") && (
                    <span className={styles.fieldError}>{firstFieldError("password")}</span>
                  )}
                </div>

                <button type="submit" className={styles.btnNavy} disabled={enviando}>
                  {enviando ? (
                    <>
                      <Loader2 size={17} className={styles.spinner} aria-hidden="true" />
                      Verificando credenciales…
                    </>
                  ) : (
                    <>
                      Iniciar Sesión en Portal Ciudadano
                      <LogIn size={17} aria-hidden="true" />
                    </>
                  )}
                </button>

                <div className={styles.switchMode}>
                  <span>¿Aún no tienes una cuenta ciudadana?</span>
                  <button
                    type="button"
                    className={styles.linkBtn}
                    onClick={() => {
                      setModoRegistro(true);
                      limpiarErrores();
                    }}
                  >
                    <UserPlus size={15} aria-hidden="true" /> Crear cuenta ciudadana
                  </button>
                </div>

                <div className={styles.divider}>
                  <span>O CONTINÚA CON</span>
                </div>

                <button
                  type="button"
                  className={styles.btnInstitutional}
                  onClick={() => cambiarTab("personal")}
                >
                  <Mail size={16} aria-hidden="true" />
                  Ingresar con Correo Institucional UNSAAC
                </button>
              </form>
            )}

            {/* Pestaña 1 (Toggle): Registro Rápido Ciudadano */}
            {tab === "ciudadano" && modoRegistro && (
              <form
                id="panel-ciudadano"
                role="tabpanel"
                aria-labelledby="tab-ciudadano"
                className={styles.form}
                noValidate
                onSubmit={handleSubmitRegistro}
              >
                <div className={styles.infoBanner}>
                  <UserPlus size={16} aria-hidden="true" />
                  <p>
                    Registra tu cuenta ciudadana en menos de 1 minuto para iniciar trámites
                    virtuales y recibir notificaciones.
                  </p>
                </div>

                <div className={styles.twoCols}>
                  <div className={styles.field}>
                    <label htmlFor="reg-tipo-doc">Tipo Documento</label>
                    <select
                      id="reg-tipo-doc"
                      value={regTipoDoc}
                      disabled={enviando}
                      onChange={(event) => {
                        const nextTipo = event.target.value as TipoDocumentoIdentidad;
                        setRegTipoDoc(nextTipo);
                        setRegNumeroDoc("");
                      }}
                    >
                      <option value="DNI">D.N.I.</option>
                      <option value="CE">Carné de Extranjería</option>
                      <option value="PASAPORTE">Pasaporte</option>
                    </select>
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="reg-numero-doc">Número de Documento</label>
                    <input
                      id="reg-numero-doc"
                      type="text"
                      inputMode={regTipoDoc === "DNI" ? "numeric" : "text"}
                      disabled={enviando}
                      placeholder={regTipoDoc === "DNI" ? "8 dígitos" : "6 a 20 caracteres"}
                      value={regNumeroDoc}
                      aria-invalid={Boolean(firstFieldError("numero_documento"))}
                      onChange={(event) =>
                        handleDocChange(event.target.value, regTipoDoc, setRegNumeroDoc)
                      }
                      required
                    />
                    {firstFieldError("numero_documento") && (
                      <span className={styles.fieldError}>
                        {firstFieldError("numero_documento")}
                      </span>
                    )}
                  </div>
                </div>

                <div className={styles.twoCols}>
                  <div className={styles.field}>
                    <label htmlFor="reg-nombres">Nombres</label>
                    <input
                      id="reg-nombres"
                      type="text"
                      autoComplete="given-name"
                      disabled={enviando}
                      placeholder="Ej. Marco Antonio"
                      value={regNombres}
                      aria-invalid={Boolean(firstFieldError("nombres"))}
                      onChange={(event) => setRegNombres(event.target.value)}
                      required
                    />
                    {firstFieldError("nombres") && (
                      <span className={styles.fieldError}>{firstFieldError("nombres")}</span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="reg-apellidos">Apellidos</label>
                    <input
                      id="reg-apellidos"
                      type="text"
                      autoComplete="family-name"
                      disabled={enviando}
                      placeholder="Ej. Quispe Mendoza"
                      value={regApellidos}
                      aria-invalid={Boolean(firstFieldError("apellidos"))}
                      onChange={(event) => setRegApellidos(event.target.value)}
                      required
                    />
                    {firstFieldError("apellidos") && (
                      <span className={styles.fieldError}>{firstFieldError("apellidos")}</span>
                    )}
                  </div>
                </div>

                <div className={styles.twoCols}>
                  <div className={styles.field}>
                    <label htmlFor="reg-email">Correo electrónico</label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      disabled={enviando}
                      placeholder="nombre@correo.com"
                      value={regEmail}
                      aria-invalid={Boolean(firstFieldError("email"))}
                      onChange={(event) => setRegEmail(event.target.value)}
                      required
                    />
                    {firstFieldError("email") && (
                      <span className={styles.fieldError}>{firstFieldError("email")}</span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="reg-telefono">Celular (opcional)</label>
                    <input
                      id="reg-telefono"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      disabled={enviando}
                      placeholder="984123456"
                      value={regTelefono}
                      aria-invalid={Boolean(firstFieldError("telefono"))}
                      onChange={(event) =>
                        setRegTelefono(event.target.value.replace(/\D/g, "").slice(0, 9))
                      }
                    />
                    {firstFieldError("telefono") && (
                      <span className={styles.fieldError}>{firstFieldError("telefono")}</span>
                    )}
                  </div>
                </div>

                <div className={styles.twoCols}>
                  <div className={styles.field}>
                    <label htmlFor="reg-password">Contraseña</label>
                    <div className={styles.passwordWrap}>
                      <Lock size={15} className={styles.inputIcon} aria-hidden="true" />
                      <input
                        id="reg-password"
                        type={verPassRegistro ? "text" : "password"}
                        autoComplete="new-password"
                        disabled={enviando}
                        placeholder="Mín. 8 caracteres"
                        value={regPassword}
                        aria-invalid={Boolean(firstFieldError("password"))}
                        onChange={(event) => setRegPassword(event.target.value)}
                        required
                      />
                      <button
                        type="button"
                        className={styles.eyeBtn}
                        onClick={() => setVerPassRegistro((prev) => !prev)}
                        aria-label={verPassRegistro ? "Ocultar contraseña" : "Mostrar contraseña"}
                      >
                        {verPassRegistro ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    {firstFieldError("password") && (
                      <span className={styles.fieldError}>{firstFieldError("password")}</span>
                    )}
                  </div>

                  <div className={styles.field}>
                    <label htmlFor="reg-confirm-password">Confirmar contraseña</label>
                    <input
                      id="reg-confirm-password"
                      type={verPassRegistro ? "text" : "password"}
                      autoComplete="new-password"
                      disabled={enviando}
                      placeholder="Repite la contraseña"
                      value={regConfirmPassword}
                      aria-invalid={Boolean(firstFieldError("confirm_password"))}
                      onChange={(event) => setRegConfirmPassword(event.target.value)}
                      required
                    />
                    {firstFieldError("confirm_password") && (
                      <span className={styles.fieldError}>
                        {firstFieldError("confirm_password")}
                      </span>
                    )}
                  </div>
                </div>

                <button type="submit" className={styles.btnNavy} disabled={enviando}>
                  {enviando ? (
                    <>
                      <Loader2 size={17} className={styles.spinner} aria-hidden="true" />
                      Creando cuenta…
                    </>
                  ) : (
                    <>
                      Crear cuenta e ingresar
                      <ArrowRight size={17} aria-hidden="true" />
                    </>
                  )}
                </button>

                <div className={styles.switchMode}>
                  <span>¿Ya tienes una cuenta registrada?</span>
                  <button
                    type="button"
                    className={styles.linkBtn}
                    onClick={() => {
                      setModoRegistro(false);
                      limpiarErrores();
                    }}
                  >
                    Volver a Iniciar Sesión
                  </button>
                </div>
              </form>
            )}

            {/* Pestaña 2: Personal & Docentes (@unsaac.edu.pe) */}
            {tab === "personal" && (
              <form
                id="panel-personal"
                role="tabpanel"
                aria-labelledby="tab-personal"
                className={styles.form}
                noValidate
                onSubmit={handleSubmitPersonal}
              >
                <div className={styles.infoBanner}>
                  <Briefcase size={16} aria-hidden="true" />
                  <p>
                    Acceso institucional reservado para operadores de Mesa de Partes, evaluadores
                    de facultad y administradores con cuenta <strong>@unsaac.edu.pe</strong>.
                  </p>
                </div>

                <div className={styles.field}>
                  <label htmlFor="login-email-personal">Correo Institucional UNSAAC</label>
                  <div className={styles.passwordWrap}>
                    <Mail size={16} className={styles.inputIcon} aria-hidden="true" />
                    <input
                      id="login-email-personal"
                      type="email"
                      autoComplete="email"
                      disabled={enviando}
                      placeholder="usuario@unsaac.edu.pe"
                      value={emailPersonal}
                      aria-invalid={Boolean(firstFieldError("email"))}
                      onChange={(event) => setEmailPersonal(event.target.value)}
                      required
                    />
                  </div>
                  {firstFieldError("email") && (
                    <span className={styles.fieldError}>{firstFieldError("email")}</span>
                  )}
                </div>

                <div className={styles.field}>
                  <label htmlFor="login-pass-personal">Contraseña institucional</label>
                  <div className={styles.passwordWrap}>
                    <Lock size={16} className={styles.inputIcon} aria-hidden="true" />
                    <input
                      id="login-pass-personal"
                      type={verPassPersonal ? "text" : "password"}
                      autoComplete="current-password"
                      disabled={enviando}
                      placeholder="Ingresa tu contraseña"
                      value={passwordPersonal}
                      aria-invalid={Boolean(firstFieldError("password"))}
                      onChange={(event) => setPasswordPersonal(event.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className={styles.eyeBtn}
                      onClick={() => setVerPassPersonal((prev) => !prev)}
                      aria-label={verPassPersonal ? "Ocultar contraseña" : "Mostrar contraseña"}
                    >
                      {verPassPersonal ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {firstFieldError("password") && (
                    <span className={styles.fieldError}>{firstFieldError("password")}</span>
                  )}
                </div>

                <button type="submit" className={styles.btnInstitutionalPrimary} disabled={enviando}>
                  {enviando ? (
                    <>
                      <Loader2 size={17} className={styles.spinner} aria-hidden="true" />
                      Validando acceso institucional…
                    </>
                  ) : (
                    <>
                      <Landmark size={17} aria-hidden="true" />
                      Ingresar con Correo Institucional UNSAAC
                      <ArrowRight size={17} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Bloque Consulta Rápida sin login (fiel a 212952.png) */}
            <div className={styles.quickBox}>
              <div className={styles.quickInfo}>
                <Search size={18} aria-hidden="true" />
                <div>
                  <strong>¿Solo deseas consultar un trámite?</strong>
                  <p>Revisa el estado de tu expediente con tu código único y clave web.</p>
                </div>
              </div>
              <button
                type="button"
                className={styles.btnQuick}
                onClick={() => {
                  setErrorConsulta("");
                  setConsultaAbierta(true);
                }}
              >
                Consulta Rápida
              </button>
            </div>

            <div className={styles.authFoot}>
              <span>
                <ShieldCheck size={14} aria-hidden="true" /> Servidor Seguro Oficial UNSAAC
              </span>
              <div className={styles.authFootLinks}>
                <Link href="/ayuda#normativa">Normativa TUPA</Link>
                <span aria-hidden="true">·</span>
                <Link href="/ayuda">Centro de Ayuda</Link>
              </div>
            </div>
          </section>
        </div>

        {/* Franja inferior de 3 tarjetas informativas (fiel a 212952.png) */}
        <section className={styles.featuresStrip} aria-label="Servicios destacados del portal">
          <Link href="/catalogo" className={styles.featureCard}>
            <span className={styles.featureIcon} aria-hidden="true">
              <FileText size={18} />
            </span>
            <div>
              <h3>Catálogo de Procedimientos</h3>
              <p>
                Requisitos, tasas y plazos oficiales de los 115 trámites aprobados por Consejo
                Universitario.
              </p>
            </div>
          </Link>

          <Link href="/ayuda#orientacion" className={styles.featureCard}>
            <span className={styles.featureIcon} aria-hidden="true">
              <CreditCard size={18} />
            </span>
            <div>
              <h3>Validación de Pagos BN</h3>
              <p>
                Registro de vouchers emitidos en Caja Central UNSAAC o agencias del Banco de la
                Nación.
              </p>
            </div>
          </Link>

          <Link href="/catalogo?canal_virtual=true" className={styles.featureCard}>
            <span className={styles.featureIcon} aria-hidden="true">
              <Clock size={18} />
            </span>
            <div>
              <h3>Mesa de Partes Virtual</h3>
              <p>
                Ingreso y recepción de solicitudes virtuales las 24 horas del día con trazabilidad en
                línea.
              </p>
            </div>
          </Link>
        </section>
      </div>

      {/* Footer compacto del Login */}
      <footer className={styles.loginFooter}>
        <div className={styles.loginFooterInner}>
          <p>
            <strong>UNSAAC - Gestión Documentaria y TUPA</strong> · Universidad Nacional de San
            Antonio Abad del Cusco
          </p>
          <div className={styles.footerLinks}>
            <Link href="/catalogo">Catálogo TUPA</Link>
            <Link href="/ayuda#normativa">Normativa</Link>
            <Link href="/ayuda">Canales de Atención</Link>
          </div>
        </div>
      </footer>

      {/* Modal de Consulta Rápida */}
      <dialog
        ref={consultaDialogRef}
        className={styles.modal}
        onClose={() => {
          if (!consultando) setConsultaAbierta(false);
        }}
        onClick={(event) => {
          if (event.target === consultaDialogRef.current && !consultando) {
            setConsultaAbierta(false);
          }
        }}
        aria-labelledby="titulo-consulta-rapida"
      >
        <div className={styles.modalInner}>
          <header className={styles.modalHeader}>
            <div className={styles.modalTitleGroup}>
              <span className={styles.modalIcon} aria-hidden="true">
                <KeyRound size={19} />
              </span>
              <div>
                <h2 id="titulo-consulta-rapida">Consulta Rápida de Expediente</h2>
                <p>Sin iniciar sesión · Ingresa los datos de tu cargo de recepción</p>
              </div>
            </div>
            <button
              type="button"
              className={styles.btnCerrar}
              disabled={consultando}
              onClick={() => setConsultaAbierta(false)}
              aria-label="Cerrar consulta rápida"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <form className={styles.modalForm} onSubmit={handleSubmitConsultaRapida}>
            {errorConsulta && (
              <div className={styles.errorAlert} role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                <span>{errorConsulta}</span>
              </div>
            )}

            <div className={styles.field}>
              <label htmlFor="modal-codigo-exp">Código de Expediente</label>
              <input
                id="modal-codigo-exp"
                type="text"
                autoComplete="off"
                spellCheck={false}
                disabled={consultando}
                placeholder="Ej. EXP-2026-000001"
                value={codigoConsulta}
                onChange={(event) => setCodigoConsulta(event.target.value.toUpperCase())}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="modal-clave-web">Clave de Seguridad Web</label>
              <input
                id="modal-clave-web"
                type="text"
                autoComplete="off"
                spellCheck={false}
                disabled={consultando}
                placeholder="Ej. UNS-9284-SEC"
                value={claveConsulta}
                onChange={(event) => setClaveConsulta(event.target.value.toUpperCase())}
                required
              />
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnSecundario}
                disabled={consultando}
                onClick={() => setConsultaAbierta(false)}
              >
                Cancelar
              </button>
              <button type="submit" className={styles.btnPrimario} disabled={consultando}>
                {consultando ? (
                  <>
                    <Loader2 size={16} className={styles.spinner} aria-hidden="true" />
                    Consultando…
                  </>
                ) : (
                  <>
                    Consultar estado <ArrowRight size={16} aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </dialog>
    </div>
  );
}
