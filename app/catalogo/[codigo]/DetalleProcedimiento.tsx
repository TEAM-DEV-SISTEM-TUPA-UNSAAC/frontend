"use client";

import RequisitoAccordion from "@/components/RequisitoAccordion/RequisitoAccordion";
import { ApiError, getProcedimientoByCodigo } from "@/lib/api";
import { PORTAL_TRAMITE_URL } from "@/lib/constants";
import {
  formatModalidadBadge,
  formatMonto,
  formatPlazo,
  formatSilencioAdministrativo,
  formatTipoTramite,
  pluralize,
} from "@/lib/formatters";
import type { ProcedimientoDetalle } from "@/types/catalogo";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type TabId = "requisitos" | "canales" | "legal";

const TABS: Array<{ id: TabId; label: string; shortLabel: string }> = [
  {
    id: "requisitos",
    label: "Requisitos y Documentos",
    shortLabel: "Requisitos",
  },
  { id: "canales", label: "Canales y Pagos", shortLabel: "Canales y Pagos" },
  {
    id: "legal",
    label: "Marco Legal y Plazos",
    shortLabel: "Marco Legal",
  },
];

function DetalleSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl animate-pulse px-4 py-8 sm:px-6 lg:px-8">
      <div className="h-4 w-64 rounded bg-slate-200" />
      <div className="mt-6 flex gap-2">
        <div className="h-6 w-28 rounded bg-slate-200" />
        <div className="h-6 w-36 rounded bg-slate-200" />
      </div>
      <div className="mt-4 h-9 w-full max-w-3xl rounded bg-slate-200" />
      <div className="mt-3 h-5 w-full max-w-2xl rounded bg-slate-100" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="h-96 rounded-2xl border border-slate-200 bg-white" />
        <div className="hidden h-72 rounded-2xl border border-slate-200 bg-white lg:block" />
      </div>
    </div>
  );
}

interface DetalleProcedimientoProps {
  codigo: string;
}

export default function DetalleProcedimiento({
  codigo,
}: DetalleProcedimientoProps) {
  const [activeTab, setActiveTab] = useState<TabId>("requisitos");
  const [reloadToken, setReloadToken] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data: ProcedimientoDetalle;
  } | null>(null);
  const [failure, setFailure] = useState<{
    key: string;
    message: string;
    notFound: boolean;
  } | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  const requestKey = `${codigo}|${reloadToken}`;
  const loading =
    result?.key !== requestKey && failure?.key !== requestKey;
  const activeData =
    !loading && result?.key === requestKey ? result.data : null;
  const activeFailure =
    !loading && failure?.key === requestKey ? failure : null;

  useEffect(() => {
    const controller = new AbortController();
    getProcedimientoByCodigo(codigo, { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) {
          return;
        }
        setResult({ key: requestKey, data });
        setFailure(null);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setFailure({
          key: requestKey,
          message:
            error instanceof ApiError
              ? error.message
              : "Ocurrió un error inesperado al cargar el trámite.",
          notFound: error instanceof ApiError && error.status === 404,
        });
        setResult(null);
      });
    return () => controller.abort();
  }, [codigo, requestKey]);

  if (loading) {
    return <DetalleSkeleton />;
  }

  if (activeFailure?.notFound) {
    return (
      <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h4M8 3h8l4 4v14H4V3h4Zm0 0v4h8V3" />
          </svg>
        </div>
        <p className="mt-5 font-mono text-sm font-semibold text-blue-700">
          Código {codigo}
        </p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
          No encontramos este trámite
        </h1>
        <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base">
          El código ingresado no corresponde a un procedimiento activo del
          catálogo TUPA. Verifica el código o vuelve al catálogo para buscar tu
          trámite.
        </p>
        <div className="mt-6 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/catalogo"
            className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Volver al catálogo
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            Ir al inicio
          </Link>
        </div>
      </section>
    );
  }

  if (activeFailure) {
    return (
      <section
        role="alert"
        className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-20 text-center sm:px-6"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-700">
          <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.3 3.9 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          </svg>
        </div>
        <h1 className="mt-5 text-2xl font-bold text-slate-900">
          No pudimos cargar el trámite
        </h1>
        <p className="mt-2 max-w-md text-sm text-slate-600">
          {activeFailure.message}
        </p>
        <button
          type="button"
          onClick={() => setReloadToken((token) => token + 1)}
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          Reintentar
        </button>
      </section>
    );
  }

  if (!activeData) {
    return null;
  }

  const procedimiento = activeData;
  const esVirtual = procedimiento.canal_virtual;
  const montoTexto = formatMonto(
    procedimiento.monto_principal,
    procedimiento.es_gratuito,
  );

  const openPresentialTab = () => {
    setActiveTab("canales");
    window.requestAnimationFrame(() => {
      tabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const renderCta = (compact = false) => {
    const baseClass = `inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
      compact ? "min-h-11 py-2 text-xs leading-tight" : "min-h-11 py-2.5 text-sm"
    }`;

    if (esVirtual) {
      return (
        <Link
          href={`/catalogo/${encodeURIComponent(procedimiento.codigo)}/tramite`}
          className={`${baseClass} bg-blue-700 text-white shadow-sm hover:bg-blue-800`}
        >
          <span>Iniciar Solicitud Virtual</span>
          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 12h16m-6-6 6 6-6 6" />
          </svg>
        </Link>
      );
    }

    return (
      <button
        type="button"
        onClick={openPresentialTab}
        className={`${baseClass} border border-blue-200 bg-white text-blue-800 hover:border-blue-300 hover:bg-blue-50`}
      >
        Ver sedes de atención presencial
      </button>
    );
  };

  return (
    <div className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-7 sm:px-6 lg:px-8 lg:pb-16">
      <nav aria-label="Miga de pan" className="text-sm text-slate-500">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="hover:text-blue-700">
              Inicio
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href="/catalogo" className="hover:text-blue-700">
              Catálogo TUPA
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="font-mono font-semibold text-slate-700">
            {procedimiento.codigo}
          </li>
        </ol>
      </nav>

      <header className="mt-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
            Cód. {procedimiento.codigo}
          </span>
          <span
            className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
              esVirtual
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            {formatModalidadBadge(procedimiento.modalidad)}
          </span>
          <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
            {procedimiento.tipo} · {formatTipoTramite(procedimiento.tipo)}
          </span>
        </div>

        <p className="mt-4 text-sm font-semibold text-blue-700">
          {procedimiento.categoria.nombre}
        </p>
        <h1 className="mt-1.5 max-w-4xl break-words text-2xl font-bold leading-tight tracking-tight text-slate-950 sm:text-3xl lg:text-4xl">
          {procedimiento.denominacion}
        </h1>
        <p className="mt-3 max-w-3xl break-words text-sm leading-relaxed text-slate-600 sm:text-base">
          {procedimiento.descripcion ||
            `Consulta los requisitos, canales de atención y plazos para realizar este trámite ante ${procedimiento.unidad_responsable.nombre}.`}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2 lg:hidden">
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Monto
            </p>
            <p
              className={`mt-1 break-words text-xs font-bold sm:text-sm ${
                procedimiento.es_gratuito
                  ? "text-emerald-700"
                  : "text-slate-900"
              }`}
            >
              {montoTexto}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Plazo
            </p>
            <p className="mt-1 break-words text-xs font-bold text-slate-900 sm:text-sm">
              {formatPlazo(procedimiento.plazo_dias_habiles)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Requisitos
            </p>
            <p className="mt-1 text-xs font-bold text-slate-900 sm:text-sm">
              {pluralize(procedimiento.n_requisitos, "documento", "documentos")}
            </p>
          </div>
        </div>
      </header>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div
          ref={tabsRef}
          className="min-w-0 scroll-mt-24 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        >
          <div
            role="tablist"
            aria-label="Información del trámite"
            className="flex overflow-x-auto border-b border-slate-200 bg-slate-50/70"
            onKeyDown={(event) => {
              const currentIdx = TABS.findIndex((t) => t.id === activeTab);
              let nextIdx: number | null = null;
              if (event.key === "ArrowRight") {
                nextIdx = (currentIdx + 1) % TABS.length;
              } else if (event.key === "ArrowLeft") {
                nextIdx = (currentIdx - 1 + TABS.length) % TABS.length;
              } else if (event.key === "Home") {
                nextIdx = 0;
              } else if (event.key === "End") {
                nextIdx = TABS.length - 1;
              }
              if (nextIdx !== null) {
                event.preventDefault();
                const nextTab = TABS[nextIdx];
                setActiveTab(nextTab.id);
                document.getElementById(`tab-${nextTab.id}`)?.focus();
              }
            }}
          >
            {TABS.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  tabIndex={selected ? 0 : -1}
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative min-w-max flex-1 whitespace-nowrap px-4 py-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-700 sm:px-5 ${
                    selected
                      ? "bg-white text-blue-800"
                      : "text-slate-600 hover:bg-white/70 hover:text-slate-900"
                  }`}
                >
                  <span className="hidden sm:inline">{tab.label}</span>
                  <span className="sm:hidden">{tab.shortLabel}</span>
                  {selected ? (
                    <span
                      className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-blue-700"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="p-5 sm:p-6">
            {activeTab === "requisitos" ? (
              <div
                id="panel-requisitos"
                role="tabpanel"
                aria-labelledby="tab-requisitos"
              >
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Requisitos y documentos
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      Despliega cada requisito para revisar el detalle completo.
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                    {pluralize(procedimiento.n_requisitos, "requisito", "requisitos")}
                  </span>
                </div>

                {procedimiento.requisitos.length > 0 ? (
                  <div className="mt-4 space-y-3">
                    {procedimiento.requisitos.map((requisito) => (
                      <RequisitoAccordion
                        key={requisito.id}
                        requisito={requisito}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                    Este trámite no registra requisitos adicionales en el
                    catálogo TUPA.
                  </p>
                )}
              </div>
            ) : null}

            {activeTab === "canales" ? (
              <div
                id="panel-canales"
                role="tabpanel"
                aria-labelledby="tab-canales"
                className="space-y-6"
              >
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Canales y pagos
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Revisa cómo realizar el pago y dónde presentar tu trámite.
                  </p>
                </div>

                <div
                  className={`rounded-xl border p-4 ${
                    procedimiento.es_gratuito
                      ? "border-emerald-200 bg-emerald-50/70"
                      : "border-blue-200 bg-blue-50/60"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      Derecho de tramitación
                    </h3>
                    <span
                      className={`text-base font-bold ${
                        procedimiento.es_gratuito
                          ? "text-emerald-700"
                          : "text-blue-900"
                      }`}
                    >
                      {montoTexto}
                    </span>
                  </div>
                  {procedimiento.es_gratuito ? (
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      Este procedimiento es gratuito. No se requiere efectuar
                      pago alguno por el derecho de tramitación.
                    </p>
                  ) : (
                    <>
                      <p className="mt-2 text-sm leading-relaxed text-slate-700">
                        Realiza el pago en la Caja Central UNSAAC o en el Banco
                        de la Nación, según las indicaciones de la unidad
                        responsable. Conserva el comprobante para presentarlo
                        junto con tu solicitud.
                      </p>
                      {procedimiento.conceptos_pago ? (
                        <p className="mt-3 break-words whitespace-pre-line rounded-lg bg-white/70 px-3 py-2 text-sm text-slate-700">
                          {procedimiento.conceptos_pago}
                        </p>
                      ) : null}
                    </>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      Canal virtual
                    </h3>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        esVirtual
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {esVirtual ? "Habilitado" : "Atención presencial"}
                    </span>
                  </div>
                  {esVirtual ? (
                    <>
                      <p className="mt-2 text-sm leading-relaxed text-slate-700">
                        Este trámite admite solicitud virtual. Puedes iniciar
                        tu solicitud en línea desde el portal institucional.
                      </p>
                      <a
                        href={PORTAL_TRAMITE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-blue-700 underline-offset-4 hover:text-blue-900 hover:underline"
                      >
                        Ir al portal de trámites
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M7 17 17 7M9 7h8v8" />
                        </svg>
                      </a>
                    </>
                  ) : (
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      La presentación de la solicitud se realiza de forma
                      presencial en las sedes de atención indicadas.
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">
                        Sedes de presentación
                      </h3>
                      <p className="mt-1 text-sm text-slate-500">
                        {pluralize(
                          procedimiento.sedes_presentacion.length,
                          "sede disponible",
                          "sedes disponibles",
                        )}
                      </p>
                    </div>
                    {procedimiento.portal_tramite ? (
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">
                        También disponible en portal
                      </span>
                    ) : null}
                  </div>

                  {procedimiento.sedes_presentacion.length > 0 ? (
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                      {procedimiento.sedes_presentacion.map((sede) => (
                        <li
                          key={sede.id}
                          className="min-w-0 rounded-xl border border-slate-200 bg-white p-3.5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                sede.es_filial
                                  ? "bg-sky-50 text-sky-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {sede.es_filial ? "Filial" : "Sede central"}
                            </span>
                            <span className="break-words text-sm font-semibold text-slate-900">
                              {sede.ubicacion}
                            </span>
                          </div>
                          <p className="mt-1.5 break-words text-sm text-slate-600">
                            {sede.unidad_presentacion}
                          </p>
                          {sede.direccion ? (
                            <p className="mt-1 break-words text-xs text-slate-500">
                              {sede.direccion}
                            </p>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                      No se registran sedes presenciales para este trámite.
                    </p>
                  )}
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  <div className="border-b border-slate-200 px-4 py-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      Ubicación de referencia
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Campus Perayoc · Ciudad Universitaria UNSAAC
                    </p>
                  </div>
                  <div className="relative aspect-[16/9] w-full bg-slate-100">
                    <Image
                      src="/perayoc_map.jpg"
                      alt="Mapa de referencia del Campus Perayoc de la UNSAAC"
                      fill
                      unoptimized
                      sizes="(max-width: 1024px) 100vw, 640px"
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {activeTab === "legal" ? (
              <div
                id="panel-legal"
                role="tabpanel"
                aria-labelledby="tab-legal"
              >
                <h2 className="text-lg font-bold text-slate-900">
                  Marco legal y plazos
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Información normativa y datos de evaluación del trámite.
                </p>

                <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Calificación
                    </dt>
                    <dd className="mt-1.5 break-words text-sm font-semibold text-slate-900">
                      {formatTipoTramite(procedimiento.tipo)} ({procedimiento.tipo})
                    </dd>
                  </div>
                  <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Silencio administrativo
                    </dt>
                    <dd className="mt-1.5 break-words text-sm font-semibold text-slate-900">
                      {formatSilencioAdministrativo(
                        procedimiento.silencio_administrativo,
                      )}
                    </dd>
                  </div>
                  <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Unidad responsable
                    </dt>
                    <dd className="mt-1.5 break-words text-sm font-semibold text-slate-900">
                      {procedimiento.unidad_responsable.nombre}
                      {procedimiento.unidad_responsable.sigla
                        ? ` (${procedimiento.unidad_responsable.sigla})`
                        : ""}
                    </dd>
                  </div>
                  <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Plazo de atención
                    </dt>
                    <dd className="mt-1.5 break-words text-sm font-semibold text-slate-900">
                      {formatPlazo(procedimiento.plazo_dias_habiles)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 rounded-xl border border-slate-200 p-4">
                  <h3 className="text-sm font-bold text-slate-900">
                    Base legal
                  </h3>
                  <p className="mt-2 break-words whitespace-pre-line text-sm leading-relaxed text-slate-700">
                    {procedimiento.base_legal ||
                      "Consultar el compendio TUPA vigente de la UNSAAC para la normativa aplicable a este procedimiento."}
                  </p>
                </div>

                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="text-sm font-bold text-slate-900">
                    Referencia en el compendio TUPA
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {procedimiento.pagina_pdf
                      ? `Este procedimiento figura en la página ${procedimiento.pagina_pdf} del compendio TUPA vigente.`
                      : "La página de referencia no se encuentra especificada en el catálogo."}
                  </p>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        <aside className="sticky top-24 hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:block">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Resumen del trámite
          </p>

          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Monto
            </p>
            <p
              className={`mt-1 break-words text-2xl font-bold ${
                procedimiento.es_gratuito
                  ? "text-emerald-700"
                  : "text-slate-950"
              }`}
            >
              {montoTexto}
            </p>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Plazo
            </p>
            <p className="mt-1 text-lg font-bold text-slate-900">
              {formatPlazo(procedimiento.plazo_dias_habiles)}
            </p>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600">
            <p className="break-words">
              <span className="font-semibold text-slate-900">
                {procedimiento.unidad_responsable.nombre}
              </span>
            </p>
            <p className="mt-1">
              {pluralize(procedimiento.n_requisitos, "requisito", "requisitos")}
            </p>
          </div>

          <div className="mt-5 border-t border-slate-100 pt-5">
            {renderCta()}
            {esVirtual ? (
              <p className="mt-2 text-center text-xs text-slate-500">
                Requiere iniciar sesión ciudadana
              </p>
            ) : null}
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 py-3 shadow-[0_-4px_20px_rgba(15,23,42,0.1)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Monto
                </p>
                <p
                  className={`break-words text-xs font-bold leading-tight ${
                    procedimiento.es_gratuito
                      ? "text-emerald-700"
                      : "text-slate-900"
                  }`}
                >
                  {montoTexto}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Plazo
                </p>
                <p className="break-words text-xs font-bold leading-tight text-slate-900">
                  {formatPlazo(procedimiento.plazo_dias_habiles)}
                </p>
              </div>
            </div>
          </div>
          <div className="min-w-0 flex-[1.5]">{renderCta(true)}</div>
        </div>
      </div>
    </div>
  );
}
