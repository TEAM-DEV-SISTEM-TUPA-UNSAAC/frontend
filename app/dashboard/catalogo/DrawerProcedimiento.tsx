"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  CircleAlert,
  CloudUpload,
  ExternalLink,
  FileText,
  ListChecks,
  Loader2,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  actualizarAdminProcedimiento,
  actualizarAdminRequisito,
  crearAdminProcedimiento,
  crearAdminRequisito,
  eliminarAdminRequisito,
  getAdminProcedimientoByCodigo,
} from "@/lib/adminCatalogoApi";
import type {
  AdminProcedimientoDetalle,
  AdminRequisito,
  CrearProcedimientoPayload,
} from "@/types/adminCatalogo";
import type {
  CategoriaConConteo,
  ModalidadAtencion,
  SilencioAdministrativo,
  TipoTramite,
  UnidadResponsableResumen,
} from "@/types/catalogo";
import styles from "./catalogoAdmin.module.css";

type DrawerTab = "general" | "requisitos";

export interface DrawerProcedimientoProps {
  modo: "crear" | "editar";
  codigo?: string | null;
  esAdmin: boolean;
  categorias: CategoriaConConteo[];
  unidades: UnidadResponsableResumen[];
  onClose: () => void;
  onSaved: (procedimiento: AdminProcedimientoDetalle, mensaje: string) => void;
  onRequisitosChanged: () => void;
}

interface FormState {
  codigo: string;
  tipo: TipoTramite;
  categoria: string;
  unidad_responsable: string;
  denominacion: string;
  descripcion: string;
  es_gratuito: boolean;
  monto_principal: string;
  conceptos_pago: string;
  plazo_dias_habiles: string;
  silencio_administrativo: SilencioAdministrativo;
  canal_virtual: boolean;
  modalidad: ModalidadAtencion;
  base_legal: string;
  activo: boolean;
}

interface RequisitoDraft {
  orden: string;
  descripcion: string;
  es_obligatorio: boolean;
  nota_aclaratoria: string;
}

function createEmptyForm(
  categorias: CategoriaConConteo[],
  unidades: UnidadResponsableResumen[]
): FormState {
  return {
    codigo: "",
    tipo: "PA",
    categoria: categorias[0] ? String(categorias[0].id) : "",
    unidad_responsable: unidades[0] ? String(unidades[0].id) : "",
    denominacion: "",
    descripcion: "",
    es_gratuito: false,
    monto_principal: "",
    conceptos_pago: "",
    plazo_dias_habiles: "5",
    silencio_administrativo: "NEGATIVO",
    canal_virtual: true,
    modalidad: "VIRTUAL",
    base_legal: "",
    activo: true,
  };
}

function formFromDetalle(detalle: AdminProcedimientoDetalle): FormState {
  return {
    codigo: detalle.codigo,
    tipo: detalle.tipo,
    categoria: String(detalle.categoria.id),
    unidad_responsable: String(detalle.unidad_responsable.id),
    denominacion: detalle.denominacion,
    descripcion: detalle.descripcion ?? "",
    es_gratuito: detalle.es_gratuito,
    monto_principal: detalle.es_gratuito
      ? "0.00"
      : Number(detalle.monto_principal).toFixed(2),
    conceptos_pago: detalle.conceptos_pago ?? "",
    plazo_dias_habiles: String(detalle.plazo_dias_habiles),
    silencio_administrativo: detalle.silencio_administrativo,
    canal_virtual: detalle.canal_virtual,
    modalidad: detalle.modalidad,
    base_legal: detalle.base_legal ?? "",
    activo: detalle.activo,
  };
}

export default function DrawerProcedimiento(props: DrawerProcedimientoProps) {
  const drawerKey = props.modo === "crear" ? "crear" : `editar:${props.codigo ?? ""}`;
  return <DrawerProcedimientoContenido key={drawerKey} {...props} />;
}

function DrawerProcedimientoContenido({
  modo,
  codigo,
  esAdmin,
  categorias,
  unidades,
  onClose,
  onSaved,
  onRequisitosChanged,
}: DrawerProcedimientoProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  const [modoActual, setModoActual] = useState<"crear" | "editar">(modo);
  const [codigoActual, setCodigoActual] = useState<string>(codigo ?? "");
  const [tab, setTab] = useState<DrawerTab>("general");

  const [detalle, setDetalle] = useState<AdminProcedimientoDetalle | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(modo === "editar");
  const [errorCarga, setErrorCarga] = useState("");
  const [reloadCount, setReloadCount] = useState(0);

  const [form, setForm] = useState<FormState>(() =>
    createEmptyForm(categorias, unidades)
  );
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [mensajeExito, setMensajeExito] = useState("");

  // Estado CRUD de requisitos
  const [mostrarNuevoReq, setMostrarNuevoReq] = useState(false);
  const [nuevoReq, setNuevoReq] = useState<RequisitoDraft>({
    orden: "",
    descripcion: "",
    es_obligatorio: true,
    nota_aclaratoria: "",
  });
  const [editandoReqId, setEditandoReqId] = useState<number | null>(null);
  const [editReqDraft, setEditReqDraft] = useState<RequisitoDraft>({
    orden: "",
    descripcion: "",
    es_obligatorio: true,
    nota_aclaratoria: "",
  });
  const [confirmandoEliminarId, setConfirmandoEliminarId] = useState<number | null>(null);
  const [procesandoReq, setProcesandoReq] = useState(false);
  const [errorReq, setErrorReq] = useState("");

  const soloLectura = !esAdmin;

  // Bloqueo de scroll, Escape y Focus-Trap accesible
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";

    const getFocusables = () => {
      const el = sheetRef.current;
      if (!el) return [];
      return Array.from(
        el.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((item) => item.offsetParent !== null);
    };

    requestAnimationFrame(() => {
      const focusables = getFocusables();
      (focusables[0] ?? sheetRef.current)?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (!guardando && !procesandoReq) {
          event.preventDefault();
          onClose();
        }
        return;
      }
      if (event.key === "Tab") {
        const focusables = getFocusables();
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [guardando, procesandoReq, onClose]);

  // Carga del detalle completo al editar
  useEffect(() => {
    if (modoActual !== "editar" || !codigoActual) return;
    const controller = new AbortController();

    void getAdminProcedimientoByCodigo(codigoActual, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setDetalle(data);
        setForm(formFromDetalle(data));
        setErrorCarga("");
        setCargandoDetalle(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setErrorCarga(
          error instanceof ApiError
            ? error.message
            : "No se pudo cargar la ficha técnica del procedimiento."
        );
        setCargandoDetalle(false);
      });

    return () => controller.abort();
  }, [modoActual, codigoActual, reloadCount]);

  // Opciones combinadas (asegura que la categoría/unidad actual siempre esté en el select)
  const categoriasOpciones = useMemo(() => {
    if (!detalle) return categorias;
    const exists = categorias.some((c) => c.id === detalle.categoria.id);
    return exists ? categorias : [{ ...detalle.categoria, count: 0 }, ...categorias];
  }, [categorias, detalle]);

  const unidadesOpciones = useMemo(() => {
    if (!detalle) return unidades;
    const exists = unidades.some((u) => u.id === detalle.unidad_responsable.id);
    return exists ? unidades : [detalle.unidad_responsable, ...unidades];
  }, [unidades, detalle]);

  const categoriaSeleccionada =
    form.categoria || (categoriasOpciones[0] ? String(categoriasOpciones[0].id) : "");
  const unidadSeleccionada =
    form.unidad_responsable || (unidadesOpciones[0] ? String(unidadesOpciones[0].id) : "");

  const requisitosOrdenados = useMemo<AdminRequisito[]>(() => {
    if (!detalle) return [];
    return [...detalle.requisitos].sort((a, b) => a.orden - b.orden);
  }, [detalle]);

  function firstFieldError(campo: string): string | null {
    return fieldErrors[campo]?.[0] ?? null;
  }

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setMensajeExito("");
    setErrorGeneral("");
    setFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function handleToggleGratuito(checked: boolean) {
    setMensajeExito("");
    setErrorGeneral("");
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.monto_principal;
      delete next.es_gratuito;
      return next;
    });
    setForm((prev) => ({
      ...prev,
      es_gratuito: checked,
      monto_principal: checked ? "0.00" : prev.monto_principal === "0.00" ? "" : prev.monto_principal,
    }));
  }

  function handleToggleCanalVirtual(checked: boolean) {
    setMensajeExito("");
    setForm((prev) => ({
      ...prev,
      canal_virtual: checked,
      modalidad: checked
        ? prev.modalidad === "PRESENCIAL"
          ? "VIRTUAL"
          : prev.modalidad
        : "PRESENCIAL",
    }));
  }

  function handleDescartarCambios() {
    setErrorGeneral("");
    setFieldErrors({});
    setMensajeExito("");
    if (modoActual === "editar" && detalle) {
      setForm(formFromDetalle(detalle));
    } else {
      onClose();
    }
  }

  async function handleGuardarGeneral(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (soloLectura || guardando) return;

    setErrorGeneral("");
    setFieldErrors({});
    setMensajeExito("");

    const erroresLocales: Record<string, string[]> = {};
    const codigoLimpio = form.codigo.trim().toUpperCase();
    const denomLimpia = form.denominacion.trim();
    const plazoNum = Number(form.plazo_dias_habiles);
    const montoNum = form.es_gratuito ? 0 : Number(form.monto_principal);

    if (modoActual === "crear" && !/^[A-Z0-9][A-Z0-9._-]{1,19}$/.test(codigoLimpio)) {
      erroresLocales.codigo = [
        "Ingresa un código oficial válido (ej. PA51004007, sin espacios).",
      ];
    }
    if (!denomLimpia) {
      erroresLocales.denominacion = ["La denominación del procedimiento es obligatoria."];
    }
    if (!categoriaSeleccionada) {
      erroresLocales.categoria = ["Selecciona una categoría del TUPA."];
    }
    if (!unidadSeleccionada) {
      erroresLocales.unidad_responsable = ["Selecciona la unidad responsable."];
    }
    if (!Number.isInteger(plazoNum) || plazoNum < 1) {
      erroresLocales.plazo_dias_habiles = ["El plazo debe ser un número entero mayor o igual a 1."];
    }
    if (!form.es_gratuito && (!Number.isFinite(montoNum) || montoNum <= 0)) {
      erroresLocales.monto_principal = [
        "Un procedimiento no gratuito debe tener una tasa mayor a S/ 0.00.",
      ];
    }

    if (Object.keys(erroresLocales).length > 0) {
      setFieldErrors(erroresLocales);
      return;
    }

    const payloadBase: CrearProcedimientoPayload = {
      codigo: codigoLimpio,
      tipo: form.tipo,
      categoria: Number(categoriaSeleccionada),
      unidad_responsable: Number(unidadSeleccionada),
      denominacion: denomLimpia,
      descripcion: form.descripcion.trim(),
      es_gratuito: form.es_gratuito,
      monto_principal: form.es_gratuito ? "0.00" : montoNum.toFixed(2),
      conceptos_pago: form.conceptos_pago.trim(),
      plazo_dias_habiles: plazoNum,
      silencio_administrativo: form.silencio_administrativo,
      canal_virtual: form.canal_virtual,
      modalidad: form.modalidad,
      base_legal: form.base_legal.trim(),
      activo: form.activo,
    };

    setGuardando(true);
    try {
      if (modoActual === "crear") {
        const creado = await crearAdminProcedimiento(payloadBase);
        setDetalle(creado);
        setModoActual("editar");
        setCodigoActual(creado.codigo);
        setForm(formFromDetalle(creado));
        const msg = `Procedimiento ${creado.codigo} creado correctamente.`;
        setMensajeExito(`${msg} Ya puedes gestionar sus requisitos en la pestaña 2.`);
        onSaved(creado, msg);
      } else {
        const { codigo: _omitido, ...patchPayload } = payloadBase;
        void _omitido;
        const actualizado = await actualizarAdminProcedimiento(
          codigoActual,
          patchPayload
        );
        setDetalle(actualizado);
        setForm(formFromDetalle(actualizado));
        const msg = `Ficha normativa ${actualizado.codigo} actualizada.`;
        setMensajeExito(msg);
        onSaved(actualizado, msg);
      }
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setErrorGeneral(error.message);
        if (error.fieldErrors) setFieldErrors(error.fieldErrors);
      } else {
        setErrorGeneral("No se pudieron guardar los cambios en el catálogo.");
      }
    } finally {
      setGuardando(false);
    }
  }

  async function handleCrearRequisito(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (soloLectura || !detalle || procesandoReq) return;
    setErrorReq("");

    const desc = nuevoReq.descripcion.trim();
    if (!desc) {
      setErrorReq("La descripción del requisito es obligatoria.");
      return;
    }

    const ordenRaw = nuevoReq.orden.trim();
    const ordenNum = ordenRaw ? Number(ordenRaw) : null;
    if (ordenRaw && (!Number.isInteger(ordenNum) || (ordenNum ?? 0) < 1)) {
      setErrorReq("El número de orden debe ser un entero mayor o igual a 1.");
      return;
    }

    setProcesandoReq(true);
    try {
      const creado = await crearAdminRequisito(detalle.codigo, {
        orden: ordenNum,
        descripcion: desc,
        es_obligatorio: nuevoReq.es_obligatorio,
        nota_aclaratoria: nuevoReq.nota_aclaratoria.trim(),
      });
      setDetalle((prev) =>
        prev
          ? {
              ...prev,
              n_requisitos: prev.requisitos.length + 1,
              requisitos: [...prev.requisitos, creado].sort((a, b) => a.orden - b.orden),
            }
          : prev
      );
      setNuevoReq({
        orden: "",
        descripcion: "",
        es_obligatorio: true,
        nota_aclaratoria: "",
      });
      setMostrarNuevoReq(false);
      onRequisitosChanged();
    } catch (error: unknown) {
      setErrorReq(
        error instanceof ApiError
          ? error.message
          : "No se pudo agregar el requisito."
      );
    } finally {
      setProcesandoReq(false);
    }
  }

  function iniciarEdicionReq(req: AdminRequisito) {
    setErrorReq("");
    setConfirmandoEliminarId(null);
    setEditandoReqId(req.id);
    setEditReqDraft({
      orden: String(req.orden),
      descripcion: req.descripcion,
      es_obligatorio: req.es_obligatorio,
      nota_aclaratoria: req.nota_aclaratoria ?? "",
    });
  }

  async function handleGuardarEdicionReq(requisitoId: number) {
    if (soloLectura || !detalle || procesandoReq) return;
    setErrorReq("");

    const desc = editReqDraft.descripcion.trim();
    const ordenNum = Number(editReqDraft.orden);
    if (!desc) {
      setErrorReq("La descripción del requisito no puede estar vacía.");
      return;
    }
    if (!Number.isInteger(ordenNum) || ordenNum < 1) {
      setErrorReq("El orden debe ser un entero mayor o igual a 1.");
      return;
    }

    setProcesandoReq(true);
    try {
      const actualizado = await actualizarAdminRequisito(requisitoId, {
        orden: ordenNum,
        descripcion: desc,
        es_obligatorio: editReqDraft.es_obligatorio,
        nota_aclaratoria: editReqDraft.nota_aclaratoria.trim(),
      });
      setDetalle((prev) =>
        prev
          ? {
              ...prev,
              requisitos: prev.requisitos
                .map((item) => (item.id === requisitoId ? actualizado : item))
                .sort((a, b) => a.orden - b.orden),
            }
          : prev
      );
      setEditandoReqId(null);
      onRequisitosChanged();
    } catch (error: unknown) {
      setErrorReq(
        error instanceof ApiError
          ? error.message
          : "No se pudo actualizar el requisito."
      );
    } finally {
      setProcesandoReq(false);
    }
  }

  async function handleConfirmarEliminarReq(requisitoId: number) {
    if (soloLectura || !detalle || procesandoReq) return;
    setErrorReq("");
    setProcesandoReq(true);
    try {
      await eliminarAdminRequisito(requisitoId);
      setDetalle((prev) =>
        prev
          ? {
              ...prev,
              n_requisitos: Math.max(0, prev.requisitos.length - 1),
              requisitos: prev.requisitos.filter((item) => item.id !== requisitoId),
            }
          : prev
      );
      setConfirmandoEliminarId(null);
      if (editandoReqId === requisitoId) setEditandoReqId(null);
      onRequisitosChanged();
    } catch (error: unknown) {
      setErrorReq(
        error instanceof ApiError
          ? error.message
          : "No se pudo eliminar el requisito."
      );
      setConfirmandoEliminarId(null);
    } finally {
      setProcesandoReq(false);
    }
  }

  const tituloDrawer =
    modoActual === "crear"
      ? "Nuevo Procedimiento TUPA"
      : detalle
        ? `Ficha Técnica · ${detalle.codigo}`
        : `Ficha Técnica · ${codigoActual}`;

  return (
    <div
      className={styles.drawerOverlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-titulo-proc"
      onClick={(event) => {
        if (event.target === event.currentTarget && !guardando && !procesandoReq) {
          onClose();
        }
      }}
    >
      <div ref={sheetRef} tabIndex={-1} className={styles.drawerSheet}>
        {/* Cabecera Navy del Slide-over */}
        <header className={styles.drawerHeader}>
          <div className={styles.drawerTitleBlock}>
            <div className={styles.drawerTopTags}>
              <span className={styles.drawerTagCode}>
                {modoActual === "crear" ? "ALTA NORMATIVA" : detalle?.codigo ?? codigoActual}
              </span>
              {detalle && (
                <span
                  className={
                    detalle.activo ? styles.drawerTagActivo : styles.drawerTagBorrador
                  }
                >
                  {detalle.activo ? "Activo en catálogo" : "En borrador"}
                </span>
              )}
              {soloLectura && (
                <span className={styles.drawerTagReadOnly}>
                  <Lock size={12} aria-hidden="true" /> Solo lectura
                </span>
              )}
            </div>
            <h2 id="drawer-titulo-proc">{tituloDrawer}</h2>
            <p className={styles.drawerSubtitle}>
              {modoActual === "crear"
                ? "Registra un nuevo procedimiento o servicio exclusivo en el compendio institucional."
                : detalle?.denominacion || "Cargando ficha normativa…"}
            </p>
          </div>
          <button
            type="button"
            className={styles.drawerCloseBtn}
            disabled={guardando || procesandoReq}
            onClick={onClose}
            aria-label="Cerrar editor lateral"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        {/* Aviso de solo lectura para OPERADOR / EVALUADOR */}
        {soloLectura && (
          <div className={styles.readOnlyBanner} role="status">
            <ShieldAlert size={17} aria-hidden="true" />
            <p>
              <strong>Modo solo lectura:</strong> Tu cuenta no tiene rol{" "}
              <strong>Administrador (ADMIN)</strong>. Puedes consultar la ficha normativa y sus
              requisitos, pero las modificaciones están restringidas.
            </p>
          </div>
        )}

        {/* Pestañas del Drawer */}
        <div
          className={styles.drawerTabs}
          role="tablist"
          aria-label="Secciones de la ficha técnica"
          onKeyDown={(event) => {
            if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
              event.preventDefault();
              const next: DrawerTab = tab === "general" ? "requisitos" : "general";
              setTab(next);
              document.getElementById(`drawer-tab-${next}`)?.focus();
            }
          }}
        >
          <button
            type="button"
            id="drawer-tab-general"
            role="tab"
            tabIndex={tab === "general" ? 0 : -1}
            aria-selected={tab === "general"}
            aria-controls="drawer-panel-general"
            className={`${styles.drawerTabBtn} ${
              tab === "general" ? styles.drawerTabActive : ""
            }`}
            onClick={() => setTab("general")}
          >
            <FileText size={15} aria-hidden="true" />
            <span>1. Datos Generales, Tasa y Plazos</span>
          </button>
          <button
            type="button"
            id="drawer-tab-requisitos"
            role="tab"
            tabIndex={tab === "requisitos" ? 0 : -1}
            aria-selected={tab === "requisitos"}
            aria-controls="drawer-panel-requisitos"
            className={`${styles.drawerTabBtn} ${
              tab === "requisitos" ? styles.drawerTabActive : ""
            }`}
            onClick={() => setTab("requisitos")}
          >
            <ListChecks size={15} aria-hidden="true" />
            <span>
              2. Requisitos ({detalle ? detalle.requisitos.length : 0})
            </span>
          </button>
        </div>

        {/* Cuerpo scrollable del Drawer */}
        <div className={styles.drawerBody}>
          {cargandoDetalle ? (
            <div className={styles.drawerLoading} role="status" aria-live="polite">
              <Loader2 size={26} className={styles.spinner} aria-hidden="true" />
              <p>Cargando ficha técnica del procedimiento…</p>
            </div>
          ) : errorCarga ? (
            <div className={styles.drawerErrorBox} role="alert">
              <CircleAlert size={22} aria-hidden="true" />
              <div>
                <strong>No pudimos cargar este procedimiento</strong>
                <p>{errorCarga}</p>
              </div>
              <button
                type="button"
                className={styles.btnSecundario}
                onClick={() => {
                  setCargandoDetalle(true);
                  setErrorCarga("");
                  setReloadCount((n) => n + 1);
                }}
              >
                Reintentar
              </button>
            </div>
          ) : tab === "general" ? (
            <form
              id="form-ficha-procedimiento"
              role="tabpanel"
              aria-labelledby="drawer-tab-general"
              className={styles.drawerForm}
              noValidate
              onSubmit={handleGuardarGeneral}
            >
              {mensajeExito && (
                <div className={styles.alertSuccess} role="status" aria-live="polite">
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <span>{mensajeExito}</span>
                </div>
              )}

              {errorGeneral && (
                <div className={styles.alertError} role="alert">
                  <CircleAlert size={17} aria-hidden="true" />
                  <span>{errorGeneral}</span>
                </div>
              )}

              <div className={styles.formRow3}>
                <div className={styles.field}>
                  <label htmlFor="proc-codigo">
                    Código TUPA Oficial
                    {modoActual === "editar" && (
                      <span className={styles.lockHint}>Bloqueado SUT</span>
                    )}
                  </label>
                  <input
                    id="proc-codigo"
                    type="text"
                    className={styles.codeInput}
                    value={form.codigo}
                    maxLength={20}
                    readOnly={modoActual === "editar"}
                    disabled={soloLectura || guardando}
                    placeholder="Ej. PA51004007"
                    aria-invalid={Boolean(firstFieldError("codigo"))}
                    onChange={(event) =>
                      updateField("codigo", event.target.value.toUpperCase())
                    }
                    required
                  />
                  {firstFieldError("codigo") && (
                    <span className={styles.fieldError}>{firstFieldError("codigo")}</span>
                  )}
                </div>

                <div className={styles.field}>
                  <label htmlFor="proc-tipo">Tipo de Trámite</label>
                  <select
                    id="proc-tipo"
                    value={form.tipo}
                    disabled={soloLectura || guardando}
                    onChange={(event) =>
                      updateField("tipo", event.target.value as TipoTramite)
                    }
                  >
                    <option value="PA">Procedimiento Administrativo (PA)</option>
                    <option value="PE">Servicio en Exclusividad (PE)</option>
                  </select>
                </div>

                <div className={styles.field}>
                  <label htmlFor="proc-categoria">Categoría</label>
                  <select
                    id="proc-categoria"
                    value={categoriaSeleccionada}
                    disabled={soloLectura || guardando}
                    aria-invalid={Boolean(firstFieldError("categoria"))}
                    onChange={(event) => updateField("categoria", event.target.value)}
                  >
                    {categoriasOpciones.map((cat) => (
                      <option key={cat.id} value={String(cat.id)}>
                        {cat.nombre}
                      </option>
                    ))}
                  </select>
                  {firstFieldError("categoria") && (
                    <span className={styles.fieldError}>
                      {firstFieldError("categoria")}
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="proc-denominacion">Denominación Completa del Procedimiento</label>
                <input
                  id="proc-denominacion"
                  type="text"
                  maxLength={255}
                  value={form.denominacion}
                  disabled={soloLectura || guardando}
                  placeholder="Ej. Traslado Externo Ordinario Nacional"
                  aria-invalid={Boolean(firstFieldError("denominacion"))}
                  onChange={(event) => updateField("denominacion", event.target.value)}
                  required
                />
                {firstFieldError("denominacion") && (
                  <span className={styles.fieldError}>
                    {firstFieldError("denominacion")}
                  </span>
                )}
              </div>

              <div className={styles.field}>
                <label htmlFor="proc-descripcion">Descripción breve (opcional)</label>
                <textarea
                  id="proc-descripcion"
                  rows={2}
                  value={form.descripcion}
                  disabled={soloLectura || guardando}
                  placeholder="Resumen ciudadano de alcance y finalidad del trámite."
                  onChange={(event) => updateField("descripcion", event.target.value)}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="proc-unidad">Unidad Orgánica Responsable</label>
                <select
                  id="proc-unidad"
                  value={unidadSeleccionada}
                  disabled={soloLectura || guardando}
                  aria-invalid={Boolean(firstFieldError("unidad_responsable"))}
                  onChange={(event) =>
                    updateField("unidad_responsable", event.target.value)
                  }
                >
                  {unidadesOpciones.map((u) => (
                    <option key={u.id} value={String(u.id)}>
                      {u.nombre}
                      {u.sigla ? ` (${u.sigla})` : ""}
                    </option>
                  ))}
                </select>
                {firstFieldError("unidad_responsable") && (
                  <span className={styles.fieldError}>
                    {firstFieldError("unidad_responsable")}
                  </span>
                )}
              </div>

              {/* Tasa y Plazos */}
              <div className={styles.formRow3}>
                <div className={styles.field}>
                  <label htmlFor="proc-monto">Tasa Administrativa (S/)</label>
                  <div className={styles.currencyInput}>
                    <span aria-hidden="true">S/</span>
                    <input
                      id="proc-monto"
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.es_gratuito ? "0.00" : form.monto_principal}
                      disabled={soloLectura || guardando || form.es_gratuito}
                      placeholder="0.00"
                      aria-invalid={Boolean(firstFieldError("monto_principal"))}
                      onChange={(event) =>
                        updateField("monto_principal", event.target.value)
                      }
                    />
                  </div>
                  <label className={styles.inlineCheck}>
                    <input
                      type="checkbox"
                      checked={form.es_gratuito}
                      disabled={soloLectura || guardando}
                      onChange={(event) => handleToggleGratuito(event.target.checked)}
                    />
                    <span>Trámite gratuito (S/ 0.00)</span>
                  </label>
                  {firstFieldError("monto_principal") && (
                    <span className={styles.fieldError}>
                      {firstFieldError("monto_principal")}
                    </span>
                  )}
                </div>

                <div className={styles.field}>
                  <label htmlFor="proc-plazo">Plazo (días hábiles)</label>
                  <input
                    id="proc-plazo"
                    type="number"
                    min="1"
                    max="365"
                    value={form.plazo_dias_habiles}
                    disabled={soloLectura || guardando}
                    aria-invalid={Boolean(firstFieldError("plazo_dias_habiles"))}
                    onChange={(event) =>
                      updateField("plazo_dias_habiles", event.target.value)
                    }
                    required
                  />
                  {firstFieldError("plazo_dias_habiles") && (
                    <span className={styles.fieldError}>
                      {firstFieldError("plazo_dias_habiles")}
                    </span>
                  )}
                </div>

                <div className={styles.field}>
                  <label htmlFor="proc-silencio">Silencio Administrativo</label>
                  <select
                    id="proc-silencio"
                    value={form.silencio_administrativo}
                    disabled={soloLectura || guardando}
                    onChange={(event) =>
                      updateField(
                        "silencio_administrativo",
                        event.target.value as SilencioAdministrativo
                      )
                    }
                  >
                    <option value="NEGATIVO">Negativo</option>
                    <option value="POSITIVO">Positivo</option>
                    <option value="AUTOMATICA">Aprobación Automática</option>
                    <option value="NO_APLICA">No aplica (servicio)</option>
                  </select>
                </div>
              </div>

              <div className={styles.formRow2}>
                <div className={styles.field}>
                  <label htmlFor="proc-modalidad">Modalidad de Atención</label>
                  <select
                    id="proc-modalidad"
                    value={form.modalidad}
                    disabled={soloLectura || guardando}
                    onChange={(event) =>
                      updateField(
                        "modalidad",
                        event.target.value as ModalidadAtencion
                      )
                    }
                  >
                    <option value="VIRTUAL">Virtual</option>
                    <option value="PRESENCIAL">Presencial</option>
                    <option value="MIXTO">Mixto (Virtual y Presencial)</option>
                  </select>
                </div>

                <div className={styles.field}>
                  <label htmlFor="proc-conceptos">Conceptos de Pago (opcional)</label>
                  <input
                    id="proc-conceptos"
                    type="text"
                    value={form.conceptos_pago}
                    disabled={soloLectura || guardando}
                    placeholder="Ej. Derecho de tramitación en Caja UNSAAC o BN"
                    onChange={(event) => updateField("conceptos_pago", event.target.value)}
                  />
                </div>
              </div>

              <div className={styles.field}>
                <label htmlFor="proc-base-legal">Base Legal</label>
                <textarea
                  id="proc-base-legal"
                  rows={3}
                  value={form.base_legal}
                  disabled={soloLectura || guardando}
                  placeholder="Ej. Ley Universitaria N° 30220, TUO de la Ley N° 27444, R.U. N° 0842-2024-UNSAAC."
                  onChange={(event) => updateField("base_legal", event.target.value)}
                />
              </div>

              {/* Switches normativos destacados */}
              <div className={styles.switchStack}>
                <div className={`${styles.switchCard} ${styles.switchCardBlue}`}>
                  <div className={styles.switchInfo}>
                    <span className={styles.switchIcon} aria-hidden="true">
                      <CloudUpload size={18} />
                    </span>
                    <div>
                      <strong>Habilitar Recepción por Canal Virtual</strong>
                      <p>
                        Permite a ciudadanos y estudiantes presentar este trámite en línea
                        desde el Portal TUPA Digital.
                      </p>
                    </div>
                  </div>
                  <label className={styles.switchControl}>
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label="Habilitar Recepción por Canal Virtual"
                      checked={form.canal_virtual}
                      disabled={soloLectura || guardando}
                      onChange={(event) =>
                        handleToggleCanalVirtual(event.target.checked)
                      }
                    />
                    <span className={styles.switchSlider} />
                  </label>
                </div>

                <div className={styles.switchCard}>
                  <div className={styles.switchInfo}>
                    <span className={styles.switchIconNeutral} aria-hidden="true">
                      <CheckCircle2 size={18} />
                    </span>
                    <div>
                      <strong>Procedimiento Activo</strong>
                      <p>
                        Si se desactiva, pasa a estado borrador y deja de mostrarse en el
                        catálogo público ciudadano.
                      </p>
                    </div>
                  </div>
                  <label className={styles.switchControl}>
                    <input
                      type="checkbox"
                      role="switch"
                      aria-label="Procedimiento Activo"
                      checked={form.activo}
                      disabled={soloLectura || guardando}
                      onChange={(event) => updateField("activo", event.target.checked)}
                    />
                    <span className={styles.switchSlider} />
                  </label>
                </div>
              </div>
            </form>
          ) : (
            <div
              id="drawer-panel-requisitos"
              role="tabpanel"
              aria-labelledby="drawer-tab-requisitos"
              className={styles.requisitosTab}
            >
              {modoActual === "crear" || !detalle ? (
                <div className={styles.reqEmptyCard}>
                  <ListChecks size={28} aria-hidden="true" />
                  <h3>Guarda primero el procedimiento</h3>
                  <p>
                    Una vez registrado el procedimiento en la pestaña 1, podrás agregar y
                    ordenar sus requisitos obligatorios y facultativos.
                  </p>
                  <button
                    type="button"
                    className={styles.btnSecundario}
                    onClick={() => setTab("general")}
                  >
                    Volver a Datos Generales
                  </button>
                </div>
              ) : (
                <>
                  <div className={styles.reqHeader}>
                    <div>
                      <h3>Catálogo de Requisitos Obligatorios y Facultativos</h3>
                      <p>
                        {requisitosOrdenados.length}{" "}
                        {requisitosOrdenados.length === 1
                          ? "requisito configurado"
                          : "requisitos configurados"}
                      </p>
                    </div>
                    {esAdmin && (
                      <button
                        type="button"
                        className={styles.btnAddReq}
                        disabled={procesandoReq}
                        onClick={() => {
                          setErrorReq("");
                          setMostrarNuevoReq((v) => !v);
                        }}
                      >
                        <Plus size={15} aria-hidden="true" />
                        <span>{mostrarNuevoReq ? "Ocultar formulario" : "Agregar Requisito"}</span>
                      </button>
                    )}
                  </div>

                  {errorReq && (
                    <div className={styles.alertError} role="alert">
                      <CircleAlert size={16} aria-hidden="true" />
                      <span>{errorReq}</span>
                    </div>
                  )}

                  {/* Formulario inline de nuevo requisito */}
                  {esAdmin && mostrarNuevoReq && (
                    <form
                      className={styles.reqInlineForm}
                      onSubmit={handleCrearRequisito}
                      noValidate
                    >
                      <h4>Nuevo requisito para {detalle.codigo}</h4>
                      <div className={styles.reqFormRow}>
                        <div className={styles.field}>
                          <label htmlFor="nuevo-req-orden">Orden (opcional)</label>
                          <input
                            id="nuevo-req-orden"
                            type="number"
                            min="1"
                            placeholder={`Auto (${
                              (requisitosOrdenados[requisitosOrdenados.length - 1]?.orden ?? 0) + 1
                            })`}
                            value={nuevoReq.orden}
                            disabled={procesandoReq}
                            onChange={(event) =>
                              setNuevoReq((prev) => ({ ...prev, orden: event.target.value }))
                            }
                          />
                        </div>
                        <div className={styles.field}>
                          <label htmlFor="nuevo-req-tipo">Carácter</label>
                          <select
                            id="nuevo-req-tipo"
                            value={nuevoReq.es_obligatorio ? "obligatorio" : "opcional"}
                            disabled={procesandoReq}
                            onChange={(event) =>
                              setNuevoReq((prev) => ({
                                ...prev,
                                es_obligatorio: event.target.value === "obligatorio",
                              }))
                            }
                          >
                            <option value="obligatorio">Obligatorio</option>
                            <option value="opcional">Facultativo / Opcional</option>
                          </select>
                        </div>
                      </div>

                      <div className={styles.field}>
                        <label htmlFor="nuevo-req-desc">Descripción del requisito</label>
                        <textarea
                          id="nuevo-req-desc"
                          rows={2}
                          value={nuevoReq.descripcion}
                          disabled={procesandoReq}
                          placeholder="Ej. Solicitud dirigida al Rector mediante Formato Único de Trámite (FUT)."
                          onChange={(event) =>
                            setNuevoReq((prev) => ({
                              ...prev,
                              descripcion: event.target.value,
                            }))
                          }
                          required
                        />
                      </div>

                      <div className={styles.field}>
                        <label htmlFor="nuevo-req-nota">Nota aclaratoria (opcional)</label>
                        <input
                          id="nuevo-req-nota"
                          type="text"
                          value={nuevoReq.nota_aclaratoria}
                          disabled={procesandoReq}
                          placeholder="Ej. Adjuntar escaneado legible en formato PDF."
                          onChange={(event) =>
                            setNuevoReq((prev) => ({
                              ...prev,
                              nota_aclaratoria: event.target.value,
                            }))
                          }
                        />
                      </div>

                      <div className={styles.reqFormActions}>
                        <button
                          type="button"
                          className={styles.btnSecundario}
                          disabled={procesandoReq}
                          onClick={() => setMostrarNuevoReq(false)}
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          className={styles.btnPrimario}
                          disabled={procesandoReq}
                        >
                          {procesandoReq ? (
                            <Loader2 size={15} className={styles.spinner} aria-hidden="true" />
                          ) : (
                            <Plus size={15} aria-hidden="true" />
                          )}
                          <span>Guardar requisito</span>
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Lista ordenada de requisitos */}
                  {requisitosOrdenados.length === 0 ? (
                    <div className={styles.reqEmptyCard}>
                      <FileText size={26} aria-hidden="true" />
                      <h3>Sin requisitos registrados</h3>
                      <p>Este procedimiento aún no tiene requisitos en el compendio.</p>
                    </div>
                  ) : (
                    <ol className={styles.reqList}>
                      {requisitosOrdenados.map((req) => {
                        const enEdicion = editandoReqId === req.id;
                        const confirmandoEliminar = confirmandoEliminarId === req.id;

                        return (
                          <li key={req.id} className={styles.reqItem}>
                            {enEdicion ? (
                              <div className={styles.reqEditBox}>
                                <div className={styles.reqFormRow}>
                                  <div className={styles.field}>
                                    <label htmlFor={`edit-orden-${req.id}`}>Orden</label>
                                    <input
                                      id={`edit-orden-${req.id}`}
                                      type="number"
                                      min="1"
                                      value={editReqDraft.orden}
                                      disabled={procesandoReq}
                                      onChange={(event) =>
                                        setEditReqDraft((prev) => ({
                                          ...prev,
                                          orden: event.target.value,
                                        }))
                                      }
                                    />
                                  </div>
                                  <div className={styles.field}>
                                    <label htmlFor={`edit-oblig-${req.id}`}>Carácter</label>
                                    <select
                                      id={`edit-oblig-${req.id}`}
                                      value={
                                        editReqDraft.es_obligatorio
                                          ? "obligatorio"
                                          : "opcional"
                                      }
                                      disabled={procesandoReq}
                                      onChange={(event) =>
                                        setEditReqDraft((prev) => ({
                                          ...prev,
                                          es_obligatorio:
                                            event.target.value === "obligatorio",
                                        }))
                                      }
                                    >
                                      <option value="obligatorio">Obligatorio</option>
                                      <option value="opcional">Facultativo / Opcional</option>
                                    </select>
                                  </div>
                                </div>

                                <div className={styles.field}>
                                  <label htmlFor={`edit-desc-${req.id}`}>Descripción</label>
                                  <textarea
                                    id={`edit-desc-${req.id}`}
                                    rows={2}
                                    value={editReqDraft.descripcion}
                                    disabled={procesandoReq}
                                    onChange={(event) =>
                                      setEditReqDraft((prev) => ({
                                        ...prev,
                                        descripcion: event.target.value,
                                      }))
                                    }
                                  />
                                </div>

                                <div className={styles.field}>
                                  <label htmlFor={`edit-nota-${req.id}`}>
                                    Nota aclaratoria
                                  </label>
                                  <input
                                    id={`edit-nota-${req.id}`}
                                    type="text"
                                    value={editReqDraft.nota_aclaratoria}
                                    disabled={procesandoReq}
                                    onChange={(event) =>
                                      setEditReqDraft((prev) => ({
                                        ...prev,
                                        nota_aclaratoria: event.target.value,
                                      }))
                                    }
                                  />
                                </div>

                                <div className={styles.reqFormActions}>
                                  <button
                                    type="button"
                                    className={styles.btnSecundario}
                                    disabled={procesandoReq}
                                    onClick={() => setEditandoReqId(null)}
                                  >
                                    Cancelar
                                  </button>
                                  <button
                                    type="button"
                                    className={styles.btnPrimario}
                                    disabled={procesandoReq}
                                    onClick={() => void handleGuardarEdicionReq(req.id)}
                                  >
                                    <Check size={15} aria-hidden="true" />
                                    <span>Guardar</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className={styles.reqItemMain}>
                                  <span className={styles.reqOrderBadge}>{req.orden}</span>
                                  <div className={styles.reqTextBlock}>
                                    <p className={styles.reqDesc}>{req.descripcion}</p>
                                    {req.nota_aclaratoria && (
                                      <p className={styles.reqNote}>
                                        {req.nota_aclaratoria}
                                      </p>
                                    )}
                                  </div>
                                  <span
                                    className={
                                      req.es_obligatorio
                                        ? styles.badgeObligatorio
                                        : styles.badgeOpcional
                                    }
                                  >
                                    {req.es_obligatorio ? "OBLIGATORIO" : "FACULTATIVO"}
                                  </span>
                                  {esAdmin && (
                                    <div className={styles.reqItemActions}>
                                      <button
                                        type="button"
                                        className={styles.iconActionBtn}
                                        disabled={procesandoReq}
                                        onClick={() => iniciarEdicionReq(req)}
                                        aria-label={`Editar requisito ${req.orden}`}
                                      >
                                        <Pencil size={15} aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        className={`${styles.iconActionBtn} ${styles.iconActionDanger}`}
                                        disabled={procesandoReq}
                                        onClick={() => {
                                          setErrorReq("");
                                          setConfirmandoEliminarId(req.id);
                                        }}
                                        aria-label={`Eliminar requisito ${req.orden}`}
                                      >
                                        <Trash2 size={15} aria-hidden="true" />
                                      </button>
                                    </div>
                                  )}
                                </div>

                                {confirmandoEliminar && (
                                  <div className={styles.confirmDeleteBar} role="alert">
                                    <span>
                                      ¿Confirmas eliminar el requisito #{req.orden}?
                                    </span>
                                    <div className={styles.confirmDeleteBtns}>
                                      <button
                                        type="button"
                                        className={styles.btnMini}
                                        disabled={procesandoReq}
                                        onClick={() => setConfirmandoEliminarId(null)}
                                      >
                                        Cancelar
                                      </button>
                                      <button
                                        type="button"
                                        className={styles.btnMiniDanger}
                                        disabled={procesandoReq}
                                        onClick={() =>
                                          void handleConfirmarEliminarReq(req.id)
                                        }
                                      >
                                        {procesandoReq ? "Eliminando…" : "Sí, eliminar"}
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer del Drawer */}
        <footer className={styles.drawerFooter}>
          <div className={styles.drawerFooterLeft}>
            {esAdmin && tab === "general" && (
              <button
                type="button"
                className={styles.btnSecundario}
                disabled={guardando || cargandoDetalle}
                onClick={handleDescartarCambios}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Descartar cambios</span>
              </button>
            )}
            {soloLectura && (
              <button
                type="button"
                className={styles.btnSecundario}
                onClick={onClose}
              >
                Cerrar ficha
              </button>
            )}
          </div>

          <div className={styles.drawerFooterRight}>
            {detalle && detalle.activo && (
              <Link
                href={`/catalogo/${encodeURIComponent(detalle.codigo)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.btnPreview}
              >
                <ExternalLink size={15} aria-hidden="true" />
                <span>Previsualizar en Catálogo</span>
              </Link>
            )}

            {esAdmin && tab === "general" && !cargandoDetalle && !errorCarga && (
              <button
                type="submit"
                form="form-ficha-procedimiento"
                className={styles.btnPrimario}
                disabled={guardando}
              >
                {guardando ? (
                  <>
                    <Loader2 size={16} className={styles.spinner} aria-hidden="true" />
                    <span>Guardando…</span>
                  </>
                ) : (
                  <>
                    <Save size={16} aria-hidden="true" />
                    <span>
                      {modoActual === "crear"
                        ? "Crear procedimiento"
                        : "Guardar actualización"}
                    </span>
                  </>
                )}
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
