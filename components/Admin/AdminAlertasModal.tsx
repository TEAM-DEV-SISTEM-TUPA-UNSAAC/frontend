"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Filter,
  Loader2,
  X,
} from "lucide-react";
import { useAdminAlertas } from "@/components/Admin/AdminAlertasContext";
import type { ExpedienteAdminListItem } from "@/types/admin";
import styles from "./AdminAlertasModal.module.css";

function formatShortDate(isoDate: string | null): string {
  if (!isoDate) return "Sin fecha límite";
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getUrgencyLabel(item: ExpedienteAdminListItem): string {
  if (item.nivel_urgencia === "VENCIDO") {
    const dias = item.dias_restantes !== null ? Math.abs(item.dias_restantes) : 0;
    return dias > 0 ? `VENCIDO · ${dias} d` : "VENCIDO";
  }
  if (item.nivel_urgencia === "HOY") {
    return "VENCE HOY";
  }
  return `CRÍTICO · ${item.porcentaje_plazo}%`;
}

export default function AdminAlertasModal() {
  const { alertas, isLoading, error, modalOpen, closeModal, refreshAlertas } =
    useAdminAlertas();

  useEffect(() => {
    if (!modalOpen) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeModal();
      }
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [modalOpen, closeModal]);

  if (!modalOpen) return null;

  const count = alertas?.count ?? 0;
  const items = alertas?.results ?? [];

  return (
    <div
      className={styles.backdrop}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          closeModal();
        }
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-alertas-criticas"
      >
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <span
              className={`${styles.headerIcon} ${count === 0 && !isLoading ? styles.headerIconOk : ""}`}
              aria-hidden="true"
            >
              {count === 0 && !isLoading ? (
                <CheckCircle2 size={20} />
              ) : (
                <AlertTriangle size={20} />
              )}
            </span>
            <div>
              <h2 id="titulo-modal-alertas-criticas" className={styles.title}>
                Alerta crítica de plazo
              </h2>
              <p className={styles.subtitle}>
                {isLoading
                  ? "Verificando expedientes con Silencio Administrativo Positivo…"
                  : count > 0
                    ? `${count} ${
                        count === 1 ? "expediente supera" : "expedientes superan"
                      } el 90 % del plazo normativo o vence en menos de 24 h hábiles.`
                    : "Todos los expedientes con Silencio Positivo se encuentran dentro de plazo."}
              </p>
            </div>
          </div>

          <button
            type="button"
            className={styles.closeBtn}
            onClick={closeModal}
            aria-label="Cerrar detalle de alertas críticas"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className={styles.body}>
          {isLoading ? (
            <div className={styles.emptyState} role="status" aria-live="polite">
              <Loader2 size={22} className="animate-spin text-slate-500" aria-hidden="true" />
              <p>Consultando alertas activas…</p>
            </div>
          ) : error ? (
            <div className={styles.errorBox} role="alert">
              <span>{error}</span>
              <button
                type="button"
                className={styles.retryBtn}
                onClick={() => void refreshAlertas()}
              >
                Reintentar
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className={styles.emptyState}>
              <strong>Sin alertas críticas activas</strong>
              <p>
                No hay expedientes activos bajo Silencio Administrativo Positivo en
                riesgo inminente de aprobación ficta.
              </p>
            </div>
          ) : (
            <ul className={styles.list}>
              {items.map((item) => (
                <li key={item.numero_expediente} className={styles.itemCard}>
                  <div className={styles.itemTop}>
                    <span className={styles.itemCode}>{item.numero_expediente}</span>
                    <span
                      className={`${styles.urgencyBadge} ${
                        item.nivel_urgencia === "VENCIDO" ? styles.urgencyVencido : ""
                      }`}
                    >
                      {getUrgencyLabel(item)}
                    </span>
                  </div>

                  <p className={styles.itemProc}>
                    {item.procedimiento.codigo} · {item.procedimiento.denominacion}
                  </p>

                  <div className={styles.itemMeta}>
                    <span>{item.nombre_administrado}</span>
                    <span>DNI {item.dni_administrado}</span>
                    {item.unidad_actual && <span>{item.unidad_actual.nombre}</span>}
                  </div>

                  <p className={styles.itemReason}>
                    <Clock size={14} aria-hidden="true" />
                    <span>
                      {item.motivo_alerta ||
                        `Avance del ${item.porcentaje_plazo}% (${item.dias_transcurridos}/${item.plazo_dias_habiles} días hábiles)`}
                    </span>
                  </p>

                  <div className={styles.itemFooter}>
                    <span className={styles.deadlineText}>
                      Límite legal: <strong>{formatShortDate(item.fecha_limite_legal)}</strong>{" "}
                      ({item.dias_transcurridos}/{item.plazo_dias_habiles} días hábiles)
                    </span>
                    <Link
                      href={`/dashboard/expedientes/${encodeURIComponent(
                        item.numero_expediente
                      )}`}
                      className={styles.itemAction}
                      onClick={closeModal}
                    >
                      Atender dictamen <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className={styles.footer}>
          {count > 0 && (
            <Link
              href="/dashboard?solo_criticos=true"
              className={styles.btnFilterCriticos}
              onClick={closeModal}
            >
              <Filter size={15} aria-hidden="true" /> Ver solo críticos en bandeja
            </Link>
          )}
          <button
            type="button"
            className={styles.btnSecondary}
            onClick={closeModal}
          >
            Volver a expedientes
          </button>
        </div>
      </div>
    </div>
  );
}
