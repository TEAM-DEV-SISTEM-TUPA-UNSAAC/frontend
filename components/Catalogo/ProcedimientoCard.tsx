"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import type { ProcedimientoResumen } from "@/types/catalogo";
import {
  formatPlazoDias,
  formatRequisitosCount,
  formatTasaSoles,
  getModalidadBadgeLabel,
} from "@/lib/formatters";
import styles from "./ProcedimientoCard.module.css";

interface ProcedimientoCardProps {
  procedimiento: ProcedimientoResumen;
  detalle?: boolean;
}

export default function ProcedimientoCard({ procedimiento, detalle = false }: ProcedimientoCardProps) {
  const router = useRouter();
  const detailHref = `/catalogo/${encodeURIComponent(procedimiento.codigo)}`;
  const esVirtual = procedimiento.canal_virtual;
  const modalidadLabel = getModalidadBadgeLabel(esVirtual, procedimiento.modalidad);
  const tasaTexto = formatTasaSoles(procedimiento.monto_principal, procedimiento.es_gratuito);
  const plazoTexto = formatPlazoDias(procedimiento.plazo_dias_habiles);
  const requisitosTexto = formatRequisitosCount(procedimiento.n_requisitos);

  const handleCardClick = (e: React.MouseEvent<HTMLElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("a, button")) {
      return;
    }
    router.push(detailHref);
  };

  return (
    <article className={styles.card} onClick={handleCardClick}>
      <div className={styles.topBadges}>
        <span className={styles.codeBadge}>Cód. {procedimiento.codigo}</span>
        <span
          className={`${styles.modalityBadge} ${
            esVirtual ? styles.modalityVirtual : styles.modalityPresencial
          }`}
        >
          {modalidadLabel}
        </span>
      </div>

      <div className={styles.body}>
        <span className={styles.categoryEyebrow}>
          {procedimiento.categoria.nombre}
        </span>
        <h3 className={styles.title}>
          <Link href={detailHref} className={styles.titleLink}>
            {procedimiento.denominacion}
          </Link>
        </h3>
        <p className={styles.unitName}>{procedimiento.unidad_responsable.nombre}</p>
      </div>

      <div className={styles.footer}>
        <div className={styles.metaLine}>
          <span
            className={`${styles.priceValue} ${
              procedimiento.es_gratuito ? styles.priceFree : ""
            }`}
          >
            {tasaTexto}
          </span>
          <span className={styles.metaDot} aria-hidden="true">
            •
          </span>
          <span className={styles.metaItem}>{plazoTexto}</span>
          <span className={styles.metaDot} aria-hidden="true">
            •
          </span>
          <span className={styles.metaItem}>{requisitosTexto}</span>
        </div>

        {esVirtual && !detalle ? (
          <Link href={detailHref} className={styles.ctaPrimary}>
            <span>Iniciar Trámite Virtual</span>
            <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
          </Link>
        ) : (
          <Link href={detailHref} className={styles.ctaSecondary}>
            <span>{detalle ? "Ver ficha del trámite" : "Ver Requisitos y Pasos"}</span>
          </Link>
        )}
      </div>
    </article>
  );
}
