import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError, getProcedimientoByCodigo } from "@/lib/api";
import { formatPlazoDias, formatTasaSoles } from "@/lib/formatters";
import styles from "../../consulta.module.css";

type FichaParams = { params: Promise<{ codigo: string }> };

async function Ficha({ params }: FichaParams) {
  const { codigo } = await params;
  const tramite = await getProcedimientoByCodigo(codigo, { cache: "no-store" }).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    return null;
  });

  if (!tramite) {
    return (
      <div className={styles.container}>
        <section className={styles.panel}>
          <h1>Ficha del trámite</h1>
          <p>Por el momento no se puede cargar la ficha. <Link href="/catalogo">Volver al catálogo</Link></p>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <nav className={styles.breadcrumb} aria-label="Ruta de navegación">
        <Link href="/">Inicio</Link><span aria-hidden="true">›</span>
        <Link href="/catalogo">Catálogo TUPA</Link><span aria-hidden="true">›</span>
        <span aria-current="page">{tramite.codigo}</span>
      </nav>

      <header className={styles.panel}>
        <div className={styles.badges}>
          <span>Cód. {tramite.codigo}</span>
          <span>{tramite.modalidad_label}</span>
        </div>
        <h1>{tramite.denominacion}</h1>
        {tramite.descripcion && <p>{tramite.descripcion}</p>}
      </header>

      <nav className={styles.contents} aria-label="Secciones de la ficha">
        <a href="#requisitos">Requisitos y documentos</a>
        <a href="#canales">Canales y pagos</a>
        <a href="#marco-legal">Marco legal y plazos</a>
      </nav>

      <div className={styles.detailGrid}>
        <div>
          <section id="requisitos" className={styles.panel}>
            <h2>Requisitos y documentos</h2>
            {tramite.requisitos.length === 0 && <p>No hay requisitos registrados para este trámite.</p>}
            {tramite.requisitos.map(({ id, orden, descripcion, es_obligatorio, nota_aclaratoria }) => (
              <details className={styles.requirement} key={id}>
                <summary>{orden}. <span>{descripcion}</span></summary>
                <p>{es_obligatorio ? "Obligatorio" : "Opcional"}</p>
                <p className={styles.preline}>{descripcion}</p>
                {nota_aclaratoria && <p className={styles.preline}>{nota_aclaratoria}</p>}
              </details>
            ))}
          </section>

          <section id="canales" className={styles.panel}>
            <h2>Canales y pagos</h2>
            <p>{tramite.modalidad_label}</p>
            {tramite.conceptos_pago && <p className={styles.preline}>{tramite.conceptos_pago}</p>}
            {tramite.sedes_presentacion.length > 0 && (
              <ul>
                {tramite.sedes_presentacion.map((sede) => (
                  <li key={sede.id}>{sede.nombre}{sede.direccion && ` · ${sede.direccion}`}</li>
                ))}
              </ul>
            )}
          </section>

          <section id="marco-legal" className={styles.panel}>
            <h2>Marco legal y plazos</h2>
            <p>{tramite.silencio_administrativo_label} · {formatPlazoDias(tramite.plazo_dias_habiles)}</p>
            <p>{tramite.unidad_responsable.nombre}</p>
            {tramite.base_legal && <p className={styles.preline}>{tramite.base_legal}</p>}
            {tramite.pagina_pdf != null && <p>Compendio TUPA, página {tramite.pagina_pdf}.</p>}
          </section>
        </div>

        <aside className={styles.panel} aria-label="Costo y plazo">
          <dl className={styles.facts}>
            <div>
              <dt>Monto</dt>
              <dd>{formatTasaSoles(tramite.monto_principal, tramite.es_gratuito)}</dd>
            </div>
            <div>
              <dt>Plazo</dt>
              <dd>{formatPlazoDias(tramite.plazo_dias_habiles)}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}

export default function ProcedimientoPage({ params }: FichaParams) {
  return (
    <Suspense fallback={<div className={styles.container}><p role="status">Cargando ficha…</p></div>}>
      <Ficha params={params} />
    </Suspense>
  );
}
