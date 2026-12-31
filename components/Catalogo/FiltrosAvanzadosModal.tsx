"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, X, Zap } from "lucide-react";
import type {
  CatalogoFiltrosState,
  EvaluacionAlias,
  GrupoPortalSlug,
  ModalidadAtencion,
  OpcionesFiltro,
  PagoRango,
  PlazoRango,
  SilencioAdministrativo,
  TipoTramite,
} from "@/types/catalogo";
import { GRUPOS_PORTAL_FALLBACK } from "@/lib/formatters";
import styles from "./FiltrosAvanzadosModal.module.css";

interface FiltrosAvanzadosModalProps {
  isOpen: boolean;
  filtros: CatalogoFiltrosState;
  opciones: OpcionesFiltro | null;
  onClose: () => void;
  onApply: (next: CatalogoFiltrosState) => void;
  onClearAll: () => void;
}

type AccordionSection =
  | "categoria"
  | "plazo"
  | "pago"
  | "tipo"
  | "evaluacion"
  | "dependencia"
  | "silencio";

function toggleInArray<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export default function FiltrosAvanzadosModal(props: FiltrosAvanzadosModalProps) {
  if (!props.isOpen) {
    return null;
  }
  return <FiltrosAvanzadosModalContent {...props} />;
}

function FiltrosAvanzadosModalContent({
  filtros,
  opciones,
  onClose,
  onApply,
  onClearAll,
}: FiltrosAvanzadosModalProps) {
  const [draft, setDraft] = useState<CatalogoFiltrosState>(() => filtros);
  const [openSection, setOpenSection] = useState<AccordionSection | null>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";

    const getFocusableElements = () => {
      const container = sheetRef.current;
      if (!container) return [];
      return Array.from(
        container.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);
    };

    requestAnimationFrame(() => {
      const focusables = getFocusableElements();
      (focusables[0] ?? sheetRef.current)?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "Tab") {
        const focusables = getFocusableElements();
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
  }, [onClose]);

  const gruposDisponibles =
    opciones && opciones.grupos_portal.length > 0
      ? opciones.grupos_portal
      : GRUPOS_PORTAL_FALLBACK.map((g) => ({ ...g, count: 0 }));

  const unidadesDisponibles = opciones?.unidades_responsables ?? [];

  const handleToggleSection = (section: AccordionSection) => {
    setOpenSection((prev) => (prev === section ? null : section));
  };

  const handleDesktopModalidadToggle = (kind: "virtual" | "presencial" | "mixto") => {
    if (kind === "virtual") {
      setDraft((prev) => ({
        ...prev,
        canalVirtual: prev.canalVirtual === true ? null : true,
      }));
      return;
    }
    const target: ModalidadAtencion = kind === "presencial" ? "PRESENCIAL" : "MIXTO";
    setDraft((prev) => ({
      ...prev,
      modalidades: toggleInArray(prev.modalidades, target),
    }));
  };

  const handleMobileModalidadRadio = (mode: "all" | "virtual" | "presencial") => {
    setDraft((prev) => {
      if (mode === "all") {
        return { ...prev, canalVirtual: null, modalidades: [] };
      }
      if (mode === "virtual") {
        return { ...prev, canalVirtual: true, modalidades: [] };
      }
      return { ...prev, canalVirtual: false, modalidades: [] };
    });
  };

  const mobileModalidadValue: "all" | "virtual" | "presencial" =
    draft.canalVirtual === true
      ? "virtual"
      : draft.canalVirtual === false || draft.modalidades.includes("PRESENCIAL")
        ? "presencial"
        : "all";

  const handleTogglePago = (rango: PagoRango) => {
    if (rango === "gratuito") {
      setDraft((prev) => {
        const active = prev.gratuito === true || prev.pagos.includes("gratuito");
        return {
          ...prev,
          gratuito: active ? null : true,
          pagos: [],
        };
      });
      return;
    }
    setDraft((prev) => ({
      ...prev,
      pagos: toggleInArray(prev.pagos, rango),
      gratuito: null,
    }));
  };

  const isPagoGratuitoChecked = draft.gratuito === true || draft.pagos.includes("gratuito");

  const handleResetDraft = () => {
    onClearAll();
    onClose();
  };

  const handleApplyClick = () => {
    onApply({ ...draft, page: 1 });
    onClose();
  };

  const summaryLabel = (count: number) => (count === 0 ? "Todos" : `${count} selecc.`);

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="filtros-avanzados-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={sheetRef} tabIndex={-1} className={styles.sheet}>
        <div className={styles.mobileHandle} aria-hidden="true" />

        <div className={styles.header}>
          <div>
            <h2 id="filtros-avanzados-title" className={styles.title}>
              Más Filtros (Avanzados)
            </h2>
            <p className={styles.subtitle}>
              Combina opciones para acotar los trámites que aparecen en el catálogo.
            </p>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Cerrar filtros avanzados"
          >
            <span className={styles.closeText}>Cerrar</span>
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* ================================================================
            DESKTOP LAYOUT (3 columnas como en Figma 213403.png)
            ================================================================ */}
        <div className={styles.desktopBody}>
          {/* Columna 1 */}
          <div className={styles.column}>
            <section className={styles.groupCard}>
              <h3 className={styles.groupTitle}>Categoría</h3>
              <div className={styles.optionsList}>
                {gruposDisponibles.map((grupo) => (
                  <label key={grupo.slug} className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={draft.gruposPortal.includes(grupo.slug)}
                      onChange={() =>
                        setDraft((prev) => ({
                          ...prev,
                          gruposPortal: toggleInArray<GrupoPortalSlug>(
                            prev.gruposPortal,
                            grupo.slug
                          ),
                        }))
                      }
                    />
                    <span className={styles.optionText}>{grupo.nombre}</span>
                    {grupo.count > 0 && (
                      <span className={styles.optionCount}>{grupo.count}</span>
                    )}
                  </label>
                ))}
              </div>
            </section>

            <section className={styles.groupCard}>
              <h3 className={styles.groupTitle}>Modalidad</h3>
              <div className={styles.optionsList}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={draft.canalVirtual === true}
                    onChange={() => handleDesktopModalidadToggle("virtual")}
                  />
                  <span className={styles.optionText}>Canal Virtual Habilitado</span>
                </label>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={draft.modalidades.includes("PRESENCIAL")}
                    onChange={() => handleDesktopModalidadToggle("presencial")}
                  />
                  <span className={styles.optionText}>Presencial Obligatorio</span>
                </label>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={draft.modalidades.includes("MIXTO")}
                    onChange={() => handleDesktopModalidadToggle("mixto")}
                  />
                  <span className={styles.optionText}>Modalidad Mixta</span>
                </label>
              </div>
            </section>

            <section className={styles.groupCard}>
              <h3 className={styles.groupTitle}>Plazo de atención</h3>
              <div className={styles.optionsList}>
                {(
                  [
                    { value: "inmediato", label: "Inmediato (1 día hábil)" },
                    { value: "2a5", label: "De 2 a 5 días hábiles" },
                    { value: "mayor5", label: "Mayor a 5 días hábiles" },
                  ] as Array<{ value: PlazoRango; label: string }>
                ).map((item) => (
                  <label key={item.value} className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={draft.plazos.includes(item.value)}
                      onChange={() =>
                        setDraft((prev) => ({
                          ...prev,
                          plazos: toggleInArray(prev.plazos, item.value),
                        }))
                      }
                    />
                    <span className={styles.optionText}>{item.label}</span>
                  </label>
                ))}
              </div>
            </section>
          </div>

          {/* Columna 2 */}
          <div className={styles.column}>
            <section className={styles.groupCard}>
              <h3 className={styles.groupTitle}>Derecho de pago</h3>
              <div className={styles.optionsList}>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={isPagoGratuitoChecked}
                    onChange={() => handleTogglePago("gratuito")}
                  />
                  <span className={styles.optionText}>Gratuitos (S/ 0.00)</span>
                </label>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={draft.pagos.includes("hasta_50")}
                    onChange={() => handleTogglePago("hasta_50")}
                  />
                  <span className={styles.optionText}>Hasta S/ 50.00</span>
                </label>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={draft.pagos.includes("50_a_100")}
                    onChange={() => handleTogglePago("50_a_100")}
                  />
                  <span className={styles.optionText}>De S/ 50.01 a S/ 100.00</span>
                </label>
                <label className={styles.checkboxLabel}>
                  <input
                    type="checkbox"
                    checked={draft.pagos.includes("mas_100")}
                    onChange={() => handleTogglePago("mas_100")}
                  />
                  <span className={styles.optionText}>Más de S/ 100.00</span>
                </label>
              </div>
            </section>

            <section className={styles.groupCard}>
              <h3 className={styles.groupTitle}>Tipo de trámite</h3>
              <div className={styles.optionsList}>
                {(
                  [
                    { value: "PA", label: "Procedimiento Administrativo (PA)" },
                    { value: "PE", label: "Servicio en Exclusividad (PE)" },
                  ] as Array<{ value: TipoTramite; label: string }>
                ).map((item) => (
                  <label key={item.value} className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={draft.tipos.includes(item.value)}
                      onChange={() =>
                        setDraft((prev) => ({
                          ...prev,
                          tipos: toggleInArray(prev.tipos, item.value),
                        }))
                      }
                    />
                    <span className={styles.optionText}>{item.label}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className={styles.groupCard}>
              <h3 className={styles.groupTitle}>Evaluación del trámite</h3>
              <div className={styles.optionsList}>
                {(
                  [
                    { value: "inmediata", label: "Emisión Inmediata", icon: true },
                    { value: "regular", label: "Evaluación Regular (con resolución)" },
                    { value: "positivo", label: "Evaluación previa (silencio positivo)" },
                  ] as Array<{ value: EvaluacionAlias; label: string; icon?: boolean }>
                ).map((item) => (
                  <label key={item.value} className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={draft.evaluaciones.includes(item.value)}
                      onChange={() =>
                        setDraft((prev) => ({
                          ...prev,
                          evaluaciones: toggleInArray(prev.evaluaciones, item.value),
                        }))
                      }
                    />
                    <span className={styles.optionText}>
                      {item.label}
                      {item.icon && (
                        <Zap size={13} className={styles.inlineZap} aria-hidden="true" />
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          </div>

          {/* Columna 3 */}
          <div className={styles.column}>
            <section className={styles.groupCard}>
              <h3 className={styles.groupTitle}>Dependencia interna</h3>
              <div className={`${styles.optionsList} ${styles.scrollableList}`}>
                {unidadesDisponibles.length > 0 ? (
                  unidadesDisponibles.map((unidad) => (
                    <label key={unidad.id} className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={draft.unidades.includes(unidad.id)}
                        onChange={() =>
                          setDraft((prev) => ({
                            ...prev,
                            unidades: toggleInArray(prev.unidades, unidad.id),
                          }))
                        }
                      />
                      <span className={styles.optionText}>{unidad.nombre}</span>
                    </label>
                  ))
                ) : (
                  <p className={styles.emptyHelper}>
                    Cargando dependencias desde el servidor...
                  </p>
                )}
              </div>
            </section>

            <section className={styles.groupCard}>
              <h3 className={styles.groupTitle}>Silencio administrativo</h3>
              <div className={styles.optionsList}>
                {(
                  [
                    { value: "NEGATIVO", label: "Sin respuesta: se considera denegado" },
                    { value: "POSITIVO", label: "Sin respuesta: se considera aprobado" },
                  ] as Array<{ value: SilencioAdministrativo; label: string }>
                ).map((item) => (
                  <label key={item.value} className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={draft.silencios.includes(item.value)}
                      onChange={() =>
                        setDraft((prev) => ({
                          ...prev,
                          silencios: toggleInArray(prev.silencios, item.value),
                        }))
                      }
                    />
                    <span className={styles.optionText}>{item.label}</span>
                  </label>
                ))}
              </div>
            </section>
          </div>
        </div>

        {/* ================================================================
            MOBILE BOTTOM SHEET LAYOUT (390px como en Figma 213425.png)
            ================================================================ */}
        <div className={styles.mobileBody}>
          <div className={styles.mobileModalityCard}>
            <span className={styles.mobileSectionEyebrow}>MODALIDAD</span>
            <label className={styles.radioLabel}>
              <input
                type="radio"
                name="mobile-modalidad"
                checked={mobileModalidadValue === "all"}
                onChange={() => handleMobileModalidadRadio("all")}
              />
              <span>Todas las modalidades</span>
            </label>
            <label className={styles.radioLabel}>
              <input
                type="radio"
                name="mobile-modalidad"
                checked={mobileModalidadValue === "virtual"}
                onChange={() => handleMobileModalidadRadio("virtual")}
              />
              <span>Canal Virtual Habilitado</span>
            </label>
            <label className={styles.radioLabel}>
              <input
                type="radio"
                name="mobile-modalidad"
                checked={mobileModalidadValue === "presencial"}
                onChange={() => handleMobileModalidadRadio("presencial")}
              />
              <span>Presencial Obligatorio</span>
            </label>
          </div>

          {/* Acordeones móviles */}
          <div className={styles.accordionGroup}>
            <div className={styles.accordionItem}>
              <button
                type="button"
                className={styles.accordionTrigger}
                onClick={() => handleToggleSection("categoria")}
                aria-expanded={openSection === "categoria"}
              >
                <span className={styles.accordionTitle}>Categoría</span>
                <span className={styles.accordionRight}>
                  <span className={styles.accordionSummary}>
                    {summaryLabel(draft.gruposPortal.length)}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`${styles.chevron} ${
                      openSection === "categoria" ? styles.chevronOpen : ""
                    }`}
                  />
                </span>
              </button>
              {openSection === "categoria" && (
                <div className={styles.accordionContent}>
                  {gruposDisponibles.map((grupo) => (
                    <label key={grupo.slug} className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={draft.gruposPortal.includes(grupo.slug)}
                        onChange={() =>
                          setDraft((prev) => ({
                            ...prev,
                            gruposPortal: toggleInArray(prev.gruposPortal, grupo.slug),
                          }))
                        }
                      />
                      <span className={styles.optionText}>{grupo.nombre}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.accordionItem}>
              <button
                type="button"
                className={styles.accordionTrigger}
                onClick={() => handleToggleSection("plazo")}
                aria-expanded={openSection === "plazo"}
              >
                <span className={styles.accordionTitle}>Plazo de atención</span>
                <span className={styles.accordionRight}>
                  <span className={styles.accordionSummary}>
                    {summaryLabel(draft.plazos.length)}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`${styles.chevron} ${
                      openSection === "plazo" ? styles.chevronOpen : ""
                    }`}
                  />
                </span>
              </button>
              {openSection === "plazo" && (
                <div className={styles.accordionContent}>
                  {(
                    [
                      { value: "inmediato", label: "Inmediato (1 día hábil)" },
                      { value: "2a5", label: "De 2 a 5 días hábiles" },
                      { value: "mayor5", label: "Mayor a 5 días hábiles" },
                    ] as Array<{ value: PlazoRango; label: string }>
                  ).map((item) => (
                    <label key={item.value} className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={draft.plazos.includes(item.value)}
                        onChange={() =>
                          setDraft((prev) => ({
                            ...prev,
                            plazos: toggleInArray(prev.plazos, item.value),
                          }))
                        }
                      />
                      <span className={styles.optionText}>{item.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.accordionItem}>
              <button
                type="button"
                className={styles.accordionTrigger}
                onClick={() => handleToggleSection("pago")}
                aria-expanded={openSection === "pago"}
              >
                <span className={styles.accordionTitle}>Derecho de pago</span>
                <span className={styles.accordionRight}>
                  <span className={styles.accordionSummary}>
                    {summaryLabel(
                      draft.pagos.length +
                        (draft.gratuito === true && !draft.pagos.includes("gratuito") ? 1 : 0)
                    )}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`${styles.chevron} ${
                      openSection === "pago" ? styles.chevronOpen : ""
                    }`}
                  />
                </span>
              </button>
              {openSection === "pago" && (
                <div className={styles.accordionContent}>
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={isPagoGratuitoChecked}
                      onChange={() => handleTogglePago("gratuito")}
                    />
                    <span className={styles.optionText}>Gratuitos (S/ 0.00)</span>
                  </label>
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={draft.pagos.includes("hasta_50")}
                      onChange={() => handleTogglePago("hasta_50")}
                    />
                    <span className={styles.optionText}>Hasta S/ 50.00</span>
                  </label>
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={draft.pagos.includes("50_a_100")}
                      onChange={() => handleTogglePago("50_a_100")}
                    />
                    <span className={styles.optionText}>De S/ 50.01 a S/ 100.00</span>
                  </label>
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={draft.pagos.includes("mas_100")}
                      onChange={() => handleTogglePago("mas_100")}
                    />
                    <span className={styles.optionText}>Más de S/ 100.00</span>
                  </label>
                </div>
              )}
            </div>

            <div className={styles.accordionItem}>
              <button
                type="button"
                className={styles.accordionTrigger}
                onClick={() => handleToggleSection("tipo")}
                aria-expanded={openSection === "tipo"}
              >
                <span className={styles.accordionTitle}>Tipo de trámite</span>
                <span className={styles.accordionRight}>
                  <span className={styles.accordionSummary}>
                    {summaryLabel(draft.tipos.length)}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`${styles.chevron} ${
                      openSection === "tipo" ? styles.chevronOpen : ""
                    }`}
                  />
                </span>
              </button>
              {openSection === "tipo" && (
                <div className={styles.accordionContent}>
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={draft.tipos.includes("PA")}
                      onChange={() =>
                        setDraft((prev) => ({ ...prev, tipos: toggleInArray(prev.tipos, "PA") }))
                      }
                    />
                    <span className={styles.optionText}>Procedimiento Administrativo (PA)</span>
                  </label>
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      checked={draft.tipos.includes("PE")}
                      onChange={() =>
                        setDraft((prev) => ({ ...prev, tipos: toggleInArray(prev.tipos, "PE") }))
                      }
                    />
                    <span className={styles.optionText}>Servicio en Exclusividad (PE)</span>
                  </label>
                </div>
              )}
            </div>

            <div className={styles.accordionItem}>
              <button
                type="button"
                className={styles.accordionTrigger}
                onClick={() => handleToggleSection("evaluacion")}
                aria-expanded={openSection === "evaluacion"}
              >
                <span className={styles.accordionTitle}>Evaluación del trámite</span>
                <span className={styles.accordionRight}>
                  <span className={styles.accordionSummary}>
                    {summaryLabel(draft.evaluaciones.length + draft.silencios.length)}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`${styles.chevron} ${
                      openSection === "evaluacion" ? styles.chevronOpen : ""
                    }`}
                  />
                </span>
              </button>
              {openSection === "evaluacion" && (
                <div className={styles.accordionContent}>
                  {(
                    [
                      { value: "inmediata", label: "Emisión Inmediata" },
                      { value: "regular", label: "Evaluación Regular (con resolución)" },
                      { value: "positivo", label: "Evaluación previa (silencio positivo)" },
                    ] as Array<{ value: EvaluacionAlias; label: string }>
                  ).map((item) => (
                    <label key={item.value} className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={draft.evaluaciones.includes(item.value)}
                        onChange={() =>
                          setDraft((prev) => ({
                            ...prev,
                            evaluaciones: toggleInArray(prev.evaluaciones, item.value),
                          }))
                        }
                      />
                      <span className={styles.optionText}>{item.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.accordionItem}>
              <button
                type="button"
                className={styles.accordionTrigger}
                onClick={() => handleToggleSection("dependencia")}
                aria-expanded={openSection === "dependencia"}
              >
                <span className={styles.accordionTitle}>Dependencia interna</span>
                <span className={styles.accordionRight}>
                  <span className={styles.accordionSummary}>
                    {summaryLabel(draft.unidades.length)}
                  </span>
                  <ChevronDown
                    size={16}
                    className={`${styles.chevron} ${
                      openSection === "dependencia" ? styles.chevronOpen : ""
                    }`}
                  />
                </span>
              </button>
              {openSection === "dependencia" && (
                <div className={styles.accordionContent}>
                  {unidadesDisponibles.map((unidad) => (
                    <label key={unidad.id} className={styles.checkboxLabel}>
                      <input
                        type="checkbox"
                        checked={draft.unidades.includes(unidad.id)}
                        onChange={() =>
                          setDraft((prev) => ({
                            ...prev,
                            unidades: toggleInArray(prev.unidades, unidad.id),
                          }))
                        }
                      />
                      <span className={styles.optionText}>{unidad.nombre}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className={styles.footer}>
          <button
            type="button"
            className={styles.clearBtn}
            onClick={handleResetDraft}
          >
            Limpiar filtros
          </button>
          <button
            type="button"
            className={styles.applyBtn}
            onClick={handleApplyClick}
          >
            Aplicar filtros
          </button>
        </div>
      </div>
    </div>
  );
}
