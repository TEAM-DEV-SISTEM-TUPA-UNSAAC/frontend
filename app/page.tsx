import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowRight, BookOpen, Briefcase, Clock, FileCheck, FileText, GraduationCap,
  LayoutGrid, ListChecks, Search, Smartphone, UserRound, Wallet,
} from "lucide-react";
import ProcedimientoCard from "@/components/Catalogo/ProcedimientoCard";
import ConsultaRapidaWidget from "@/components/Solicitudes/ConsultaRapidaWidget";
import { getCatalogoKPIs } from "@/lib/api";
import type { GrupoPortalConCategorias } from "@/types/catalogo";
import styles from "./home.module.css";

const numberFormat = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });

const groupIcons = {
  admision: UserRound,
  grados: GraduationCap,
  certificados: FileCheck,
  posgrado: BookOpen,
  administrativo: Briefcase,
};

const steps = [
  {
    icon: ListChecks,
    title: "Consulta y reúne los requisitos",
    text: "Busca tu trámite en el catálogo y revisa los documentos solicitados.",
  },
  {
    icon: Wallet,
    title: "Revisa la tasa",
    text: "Si hay un pago, verifica el monto y las indicaciones en la ficha del trámite.",
  },
  {
    icon: FileText,
    title: "Presenta tu solicitud",
    text: "Consulta los canales habilitados y la sede donde puedes presentar tus documentos.",
  },
];

function groupHref(slug: string) {
  return `/catalogo?${new URLSearchParams({ grupo_portal: slug })}`;
}

function Hero({ groups = [] }: { groups?: GrupoPortalConCategorias[] }) {
  return (
    <section className={styles.hero}>
      <div className={styles.heroContent}>
        <h1>Texto Único de Procedimientos Administrativos (TUPA)</h1>
        <p>
          Consulta los requisitos, las tasas, los plazos y los canales de atención
          de la Universidad Nacional de San Antonio Abad del Cusco.
        </p>

        <form action="/catalogo" method="get" role="search" aria-label="Buscar en el catálogo"
          className={styles.search}>
          <div className={styles.searchField}>
            <Search size={20} aria-hidden="true" />
            <input type="search" name="q" aria-label="Nombre o código del trámite"
              placeholder="Nombre o código del trámite" />
          </div>
          <button type="submit">
            Buscar en el catálogo <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>

        {groups.length > 0 && (
          <ul className={styles.suggestions} aria-label="Búsquedas sugeridas">
            {groups.slice(0, 4).map((group) => (
              <li key={group.slug}>
                <Link href={groupHref(group.slug)}>{group.nombre}</Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

async function HomeContent() {
  const kpis = await getCatalogoKPIs().catch(() => null);

  if (!kpis) {
    return (
      <>
        <Hero />
        <section id="categorias" className={styles.section} aria-labelledby="categorias-titulo">
          <h2 id="categorias-titulo">Categorías principales</h2>
          <p className={styles.notice} role="status">
            Por el momento no se pueden cargar los indicadores, las categorías ni los trámites destacados.
          </p>
          <Link className={styles.textLink} href="/catalogo">Explorar el catálogo</Link>
        </section>
      </>
    );
  }

  const groups = kpis.categorias_principales;
  const frequent = kpis.procedimientos_frecuentes;
  const indicators = [
    { label: "Total de procedimientos", value: kpis.total_procedimientos, icon: LayoutGrid },
    { label: "Trámites digitales", value: kpis.canal_virtual_count, icon: Smartphone },
    { label: "Trámites gratuitos", value: kpis.gratuitos_count, icon: Wallet },
    { label: "Plazo promedio", value: kpis.plazo_promedio_dias, icon: Clock, unit: "días hábiles" },
  ];

  return (
    <>
      <Hero groups={groups} />
      <dl className={styles.indicators} aria-label="Indicadores del TUPA">
        {indicators.map(({ label, value, icon: Icon, unit }) => (
          <div key={label} className={styles.indicator}>
            <dt>{label}</dt>
            <dd>
              <strong>{numberFormat.format(value)}</strong>
              {unit && <span>{unit}</span>}
            </dd>
            <Icon size={19} aria-hidden="true" />
          </div>
        ))}
      </dl>

      <section id="categorias" className={styles.section} aria-labelledby="categorias-titulo">
        <div className={styles.sectionHeading}>
          <h2 id="categorias-titulo">Categorías principales</h2>
          <Link className={styles.textLink} href="/catalogo">
            Explorar el catálogo <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        {groups.length === 0 ? (
          <p className={styles.notice}>Aún no hay categorías con trámites publicados.</p>
        ) : (
          <ul className={styles.categories}>
            {groups.map((group) => {
              const Icon = groupIcons[group.slug] ?? LayoutGrid;
              return (
                <li key={group.slug}>
                  <Link href={groupHref(group.slug)} className={styles.category}>
                    <span className={styles.categoryIcon}><Icon size={21} aria-hidden="true" /></span>
                    <h3>{group.nombre}</h3>
                    <span className={styles.categoryCount}>
                      {numberFormat.format(group.count)} {group.count === 1 ? "procedimiento" : "procedimientos"}
                      <ArrowRight size={17} aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={styles.section} aria-labelledby="frecuentes-titulo">
        <h2 id="frecuentes-titulo">Procedimientos frecuentes</h2>
        {frequent.length === 0 ? (
          <p className={styles.notice}>Aún no hay trámites destacados.</p>
        ) : (
          <div className={styles.frequent}>
            {frequent.map((item) => (
              <ProcedimientoCard key={item.codigo} procedimiento={item} detalle />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function HomeSkeleton() {
  return (
    <>
      <Hero />
      <div className={styles.indicators} role="status" aria-label="Cargando indicadores del TUPA">
        {[1, 2, 3, 4].map((item) => (
          <div key={item} className={`${styles.indicator} ${styles.skeletonCard}`} aria-hidden="true">
            <span className={styles.skeletonLine} />
            <span className={styles.skeletonValue} />
          </div>
        ))}
      </div>
    </>
  );
}

export default function Home() {
  return (
    <div className={styles.container}>
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent />
      </Suspense>

      <section className={styles.guide} aria-labelledby="guia-titulo">
        <h2 id="guia-titulo">¿Cómo tramitar una solicitud en la UNSAAC?</h2>
        <ol>
          {steps.map(({ icon: Icon, title, text }) => (
            <li key={title}>
              <Icon size={22} aria-hidden="true" />
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
        <Link href="/ayuda" className={styles.textLink}>
          Ayuda y orientación <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>

      <ConsultaRapidaWidget />
    </div>
  );
}
