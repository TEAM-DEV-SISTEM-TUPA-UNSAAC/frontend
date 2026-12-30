# Plan de pruebas y resultados — Sprint 2 (issue #18 / S2-12)

**Proyecto:** Portal Ciudadano TUPA UNSAAC  
**Issue:** #18 — `[QA] Plan de pruebas, validación CSV vs API y QA Responsive del Portal Ciudadano`  
**Sprint:** Sprint 2 (HU-06)  
**Fecha de ejecución:** 2026-12-30  
**Última actualización:** 2026-12-30 — re-ejecución sobre `origin/dev` `68da24c` tras el PR #16 (corrección de backend #15)  
**Estado global:** **PARCIAL — BACKEND/API VERIFICADO (BUG #15 CORREGIDO); FRONTEND Y RESPONSIVE BLOQUEADOS**

---

## 1. Resumen ejecutivo

Se ejecutó una auditoría real sobre una copia de trabajo del backend en `origin/dev` (`8116213`), con base de datos temporal sembrada desde los CSV oficiales, y una sonda HTTP real contra el frontend de la rama `feature/issue-18-qa-sprint-2` (base `main`, `ccb74ba`).

| Área | Planificados | Ejecutados | PASS | FAIL | BLOQUEADOS | Observación |
|---|---:|---:|---:|---:|---:|---|
| Integridad CSV ↔ API (muestra 15) | 15 | 15 | 15 | 0 | 0 | 16/16 campos coinciden por registro |
| Integridad CSV ↔ API ↔ UI (muestra 15) | 15 | 0 | 0 | 0 | 15 | No existe UI de catálogo/detalle |
| Pruebas de API (HTTP) | 58 | 58 | 58 | 0 | 0 | PASS; bug #15 corregido en `68da24c` y re-verificado |
| Suite Django existente | 28 | 28 | 28 | 0 | 0 | `python manage.py test -v 1` |
| Pruebas funcionales frontend | 12 | 0 | 0 | 0 | 12 | `/catalogo` y detalle devuelven 404 |
| Responsive / cross-browser | 6 | 0 | 0 | 0 | 6 | Sin UI implementada |

**Veredicto:**

- **CSV ↔ API:** APTO. La muestra de 15 procedimientos coincide en los 16 campos auditados; los 115 procedimientos, 439 requisitos y KPIs agregados son consistentes con los CSV.
- **API:** APTO (58/58 verificaciones HTTP y 28/28 tests Django). El bug **backend #15** fue corregido mediante PR #16 (`68da24c` en `dev`) y re-verificado: los cinco grupos devuelven los conteos esperados (admisión 40, certificados 23, posgrado 19, administrativo 17, grados 16).
- **Frontend / UI:** **NO VERIFICABLE**. El repositorio frontend solo contiene el starter de Next.js; `/catalogo`, `/catalogo/PA51000A49`, `/ayuda` y `/healp` devuelven 404.
- **Criterio de aceptación del issue** (100 % de casos P0/P1 en PASS): **NO CUMPLIDO** mientras sigan abiertos los bloqueos de frontend #14–#17.
- **Entregable documental:** este archivo, basado únicamente en ejecuciones reales.

---

## 2. Entorno y versiones

| Componente | Valor verificado |
|---|---|
| Sistema operativo | Windows (entorno local del equipo) |
| Fecha de prueba | 2026-12-30 |
| Frontend | Next.js `16.4.3`, React `19.3.0`, TypeScript `5.9.3`, Tailwind CSS `4`, pnpm `12.15.0` |
| Backend QA | Código de `origin/dev` en worktree temporal, commit `8116213` |
| Backend runtime | Python temp venv con Django `6.1.4`, DRF `3.18.3`, `django-cors-headers` `4.9.0` |
| Base de datos QA | SQLite temporal `tupa-qa.sqlite3` (migrada y sembrada) |
| Servidor API QA | `http://127.0.0.1:8000` (`manage.py runserver --noreload`) |
| Servidor frontend QA | `http://127.0.0.1:3100` (`next start`, build de producción) |
| Datos fuente | `api/data/tupa_procedimientos.csv` y `api/data/tupa_requisitos.csv` del backend |

**Rama frontend analizada:** `feature/issue-18-qa-sprint-2`, creada desde `origin/main` en `ccb74ba`.  
**Nota de entorno:** el repositorio frontend no tiene script `test` ni framework E2E instalado; la verificación disponible fue `pnpm lint`, `tsc --noEmit`, `pnpm build` y sonda HTTP.

---

## 3. Alcance, dependencias y criterios

### 3.1 Dependencias del issue #18

| Dependencia | Issue | Estado verificado | Impacto en QA |
|---|---|---|---|
| S2-05 — Seeder CSV | backend #6 | Cerrado; fix #15 / PR #16 en `dev` | Permitió sembrar 115 procedimientos y 439 requisitos |
| S2-06 — API paginada | backend #7 | Cerrado; código presente en `dev` | Endpoints disponibles y probados |
| S2-07 — Detalle, KPIs y filtros | backend #8 | Cerrado; fix #15 / PR #16 en `dev` | Endpoints disponibles; bug #15 corregido y verificado |
| S2-08 — Portal Ciudadano UI | frontend #14 | Abierto; sin implementación en `main` | Bloquea QA funcional/UI |
| S2-09 — Catálogo y paginación | frontend #15 | Abierto; sin implementación | Bloquea catálogo, pills y filtros |
| S2-10 — Ficha de detalle | frontend #16 | Abierto; sin implementación | Bloquea tabs, acordeones, CTA y 404 |
| S2-11 — Navegación/ayuda | frontend #17 | Abierto; sin implementación | Bloquea enlaces `/ayuda` y `/healp` |

### 3.2 Criterios de estado usados

- **PASS:** la comprobación se ejecutó y el resultado observado cumple lo esperado.
- **FAIL:** la comprobación se ejecutó y el resultado observado no cumple lo esperado.
- **BLOQUEADO:** no se pudo ejecutar porque falta una dependencia (por ejemplo, la UI no existe).
- **OBSERVACIÓN:** comportamiento técnicamente funcional pero con impacto de negocio o riesgo abierto, registrado como issue.

### 3.3 Fuera de alcance

- Pruebas de carga/estrés, seguridad ofensiva, accesibilidad con lector de pantalla y pruebas de backend admin no forman parte de este plan.
- No se modificaron funcionalidades existentes para “hacer pasar” pruebas.

---

## 4. Auditoría de integridad CSV ↔ API ↔ UI

### 4.1 Metodología

1. Se migró una base SQLite limpia y se ejecutó el importador oficial sobre los dos CSV.
2. Resultado del sembrado: **115 procedimientos**, **439 requisitos**, **64 virtuales**, **51 presenciales**, **17 gratuitos**, **1 con aprobación automática**, **76 PE**, **20 categorías**, **13 unidades**.
3. Se seleccionaron **15 códigos** cubriendo PA/PE, virtual/presencial, gratuito/pagado, plazos `1`, `5`, `10`, `15`, `20` y `30` días, silencios positivo/negativo/automático/no aplica, 1 y 7 sedes, y distintas dependencias.
4. Para cada código se compararon **16 campos** entre la fila CSV y la respuesta real de `GET /api/v1/catalogo/procedimientos/<codigo>/`: código, denominación, tipo, modalidad, unidad responsable, gratuidad, monto, plazo, silencio administrativo, canal virtual, portal de trámite, sedes de presentación, número de sedes, número de requisitos, requisitos y página PDF.
5. Se intentó la comparación con la UI; al no existir rutas de catálogo/detalle, la columna UI queda como **no verificable**.

### 4.2 Muestra y matriz de resultados

| # | Código | Denominación | Tipo | Modalidad | Dependencia responsable | Derecho | Plazo | Silencio | Sedes | Req. | CSV ↔ API | UI |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `PA51000A49` | Admisión de Titulados o Graduados | PA | PRESENCIAL | Decanato de la Facultad | S/ 453.00 | 5 días | POSITIVO | 1 | 5 | Coincide 16/16 | No verificable |
| 2 | `PA51004007` | Traslado Externo | PA | VIRTUAL | Vice Rectorado Académico | S/ 450.00 | 5 días | POSITIVO | 1 | 8 | Coincide 16/16 | No verificable |
| 3 | `PA510077C8` | Subsidio por Fallecimiento de Estudiante | PA | VIRTUAL | Rectorado | Gratuito (S/ 0.00) | 15 días | NEGATIVO | 1 | 5 | Coincide 16/16 | No verificable |
| 4 | `PA510042A6` | Subsanación de Asignaturas (para estudiantes por egresar) . | PA | VIRTUAL | Decanato de la Facultad | S/ 9.00 | 5 días | NEGATIVO | 7 | 4 | Coincide 16/16 | No verificable |
| 5 | `PA5100B165` | Modificación del Plan de Tesis o Trabajo de Investigación. | PA | VIRTUAL | Decanato de la Facultad | S/ 30.00 | 5 días | POSITIVO | 7 | 5 | Coincide 16/16 | No verificable |
| 6 | `PA51003F07` | Calificación de Expediente para Optar el Grado Académico de Bachiller y Rotulado de Diploma. | PA | VIRTUAL | Decanato de la Facultad | S/ 415.00 | 20 días | NEGATIVO | 7 | 6 | Coincide 16/16 | No verificable |
| 7 | `PA51008A2B` | Calificación de Expediente para Optar al Título Profesional: Modalidad de Sustentación de Tesis. | PA | VIRTUAL | Decanato de la Facultad | S/ 434.00 | 10 días | POSITIVO | 7 | 4 | Coincide 16/16 | No verificable |
| 8 | `PA5100BF31` | Calificación de Expediente para Optar al Título Profesional: Modalidad de Servicios a Nivel Profesional. | PA | VIRTUAL | Decanato de la Facultad | S/ 626.00 | 30 días | NEGATIVO | 7 | 7 | Coincide 16/16 | No verificable |
| 9 | `PA51007997` | Reválida de Títulos y Grados | PA | VIRTUAL | Rectorado | S/ 830.00 | 30 días | NEGATIVO | 7 | 6 | Coincide 16/16 | No verificable |
| 10 | `PA5100E965` | Acceso a la Información Pública creada u obtenida por la UNSAAC, que se encuentre en su posesión o bajo su control. | PA | PRESENCIAL | Dirección de Red de Comunicaciones | S/ 1.00 | 10 días | NEGATIVO | 7 | 2 | Coincide 16/16 | No verificable |
| 11 | `PA51005488` | Cese por Fallecimiento y Pago de Beneficios Sociales. | PA | PRESENCIAL | Rectorado | Gratuito (S/ 0.00) | 30 días | POSITIVO | 7 | 4 | Coincide 16/16 | No verificable |
| 12 | `PA510004B3` | Rectificación de Nombre, por Mandato Judicial, Notarial y Administrativo. | PA | VIRTUAL | Rectorado | S/ 96.00 | 5 días | AUTOMATICA | 1 | 3 | Coincide 16/16 | No verificable |
| 13 | `SE510018CA` | Carné Universitario | PE | PRESENCIAL | Dirección de Registros y Servicios Académicos | S/ 12.60 | 30 días | NO_APLICA | 7 | 4 | Coincide 16/16 | No verificable |
| 14 | `SE51008E52` | Carné de Biblioteca para Egresados | PE | VIRTUAL | Dirección de Biblioteca Central | S/ 9.00 | 1 día | NO_APLICA | 7 | 4 | Coincide 16/16 | No verificable |
| 15 | `SE510075F4` | Atención a Visitantes | PE | PRESENCIAL | Dirección de Biblioteca Central | Gratuito (S/ 0.00) | 1 día | NO_APLICA | 7 | 2 | Coincide 16/16 | No verificable |

### 4.3 Resultados por nivel

| Nivel | Resultado |
|---|---|
| CSV → API (detalle) | **15/15 PASS**; 0 discrepancias en 16 campos por registro |
| CSV → API (listado y KPIs) | **PASS**; totales 115/439 y agregados coinciden |
| API → UI | **BLOQUEADO**; 0/15 verificables porque `/catalogo` y `/catalogo/<codigo>` devuelven 404 |
| Requisitos | **PASS** en la muestra; cantidades y contenido devueltos coinciden con `tupa_requisitos.csv` |

### 4.4 Defecto detectado y corregido

**BUG-QA-01 — backend issue #15 (corregido y re-verificado)**  
En la auditoría inicial sobre `origin/dev` (`8116213`), todas las categorías se creaban con `grupo_portal=administrativo`: `GET /api/v1/catalogo/filtros/` devolvía un único grupo (`administrativo`, 115) y `?grupo_portal=grados` / `?grupo_portal=admision` devolvían 0. El CSV no trae una columna `grupo_portal`, pero el impacto era real en los pills/KPIs del portal.

- **Corrección:** PR #16 (`0a94521`, merge `68da24c` en `dev`) asigna el grupo de las 20 categorías y actualiza las categorías ya cargadas al reimportar.
- **Validación post-fix sobre `origin/dev` (`68da24c`), base resembrada desde CSV:**
  - `GET /api/v1/catalogo/filtros/` → 5 grupos: `admision` 40, `certificados` 23, `posgrado` 19, `administrativo` 17, `grados` 16.
  - `?grupo_portal=admision` → 40; `?grupo_portal=grados` → 16; `?grupo_portal=certificados` → 23; `?grupo_portal=posgrado` → 19; `?grupo_portal=administrativo` → 17.
  - KPIs: 115 procedimientos, 439 requisitos, 64 virtuales, 51 presenciales, 17 gratuitos; `categorias_principales` refleja los 5 grupos.
- **Re-ejecución:** 15/15 integridad y 58/58 casos HTTP PASS; `python manage.py test` → 28/28 PASS.
- **Notas de casos combinados:** API-03.03 (`grados` + `PA` + presencial) devuelve 0 por falta de coincidencias reales, mientras `grupo_portal=grados` solo devuelve 16; API-03.05 (`admision` + virtual + plazo 2a5) ahora devuelve 13.
- **Estado:** corregido en `dev` y validado; issue #15 cerrado.

---

## 5. Pruebas de API

### 5.1 Endpoints cubiertos

| Endpoint | Uso verificado |
|---|---|
| `GET /api/v1/health/` | Salud y CORS |
| `GET /api/v1/catalogo/procedimientos/` | Listado, paginación, filtros, búsqueda y orden |
| `GET /api/v1/catalogo/procedimientos/<codigo>/` | Detalle y 404 |
| `GET /api/v1/catalogo/kpis/` | KPIs agregados |
| `GET /api/v1/catalogo/filtros/` | Categorías, unidades, grupos y contadores |

### 5.2 Resumen de ejecución HTTP

| Grupo | Casos | PASS | FAIL | Evidencia principal |
|---|---:|---:|---:|---|
| API-01 Paginación | 6 | 6 | 0 | default 12, page 2, página 10 (7 ítems), página 11 → 404, `page_size=5`, tope 50 |
| API-02 Filtros individuales y alias | 29 | 29 | 0 | categoría por ID/slug, grupo, tipo, modalidad, plazo, gratuidad, pago, silencio, evaluación, unidad |
| API-03 Filtros combinados | 5 | 5 | 0 | 4 con resultados (incluye `admision` → 13); 1 sin coincidencias reales |
| API-04 Búsqueda | 9 | 9 | 0 | nombre, código, mayúsculas, tilde/sin tilde, `N° 20530`, vacío |
| API-05 Código inexistente | 1 | 1 | 0 | `PA99999999` → 404 JSON |
| API-06 CORS | 4 | 4 | 0 | origen permitido, preflight, origen no permitido, `127.0.0.1` |
| API-KPIS KPIs/filtros | 1 | 1 | 0 | 115/439, 64/51, 17 gratuitos, 1 automática, 76 PE, 8.45 días |
| API-EXTRA Ordenamiento | 3 | 3 | 0 | `ordering=codigo`, `-monto_principal`, inválido cae a código |
| **Total** | **58** | **58** | **0** | **58/58 PASS técnico** |

### 5.3 Casos representativos

| ID | Caso | Endpoint | Resultado esperado | Resultado obtenido | Estado |
|---|---|---|---|---|---|
| API-01.01 | Primera página default | `/procedimientos/` | 200, count 115, page_size 12, 10 páginas | 200, count 115, 12 ítems, 10 páginas | PASS |
| API-01.03 | Última página | `/procedimientos/?page=10` | 200, 7 ítems, `next=null` | 200, 7 ítems, `next=null` | PASS |
| API-01.04 | Página inexistente | `/procedimientos/?page=11` | 404 | 404, `{"detail":"Página inválida."}` | PASS |
| API-01.06 | `page_size` sobre máximo | `/procedimientos/?page_size=100` | tope 50, 3 páginas | 200, page_size 50, 3 páginas | PASS |
| API-02.03 | `grupo_portal` (primer grupo) | `/procedimientos/?grupo_portal=admision` | count 40 | count 40 | PASS |
| API-GRUPOS | Cinco filtros `grupo_portal` | `/procedimientos/?grupo_portal=<slug>` | admision 40, grados 16, certificados 23, posgrado 19, administrativo 17 | cinco conteos coinciden | PASS |
| API-02.04 | `tipo=PA` | `/procedimientos/?tipo=PA` | count 39 | count 39 | PASS |
| API-02.05 | `tipo=PE` | `/procedimientos/?tipo=PE` | count 76 | count 76 | PASS |
| API-02.07 | `canal_virtual=true` | `/procedimientos/?canal_virtual=true` | count 64 | count 64 | PASS |
| API-02.08 | `canal_virtual=false` | `/procedimientos/?canal_virtual=false` | count 51 | count 51 | PASS |
| API-02.11 | `plazo=inmediato` | `/procedimientos/?plazo=inmediato` | count 40 | count 40 | PASS |
| API-02.12 | `plazo=2a5` | `/procedimientos/?plazo=2a5` | count 32 | count 32 | PASS |
| API-02.13 | `plazo=mayor5` | `/procedimientos/?plazo=mayor5` | count 43 | count 43 | PASS |
| API-02.14 | `gratuito=true` | `/procedimientos/?gratuito=true` | count 17 | count 17 | PASS |
| API-02.24 | alias `evaluacion=inmediata` | `/procedimientos/?evaluacion=inmediata` | 1 (`PA510004B3`) | 1 | PASS |
| API-02.29 | multivalor `silencio=positivo,negativo` | `/procedimientos/?silencio=positivo%2Cnegativo` | count 38 | count 38 | PASS |
| API-03.01 | `q=tesis&modalidad=VIRTUAL&tipo=PA` | catálogo | count 9 | 9 códigos coincidentes | PASS |
| API-03.02 | virtual + gratuito + silencio negativo | catálogo | 2 (`PA51001D0B`, `PA510077C8`) | 2 coincidentes | PASS |
| API-03.03 | `grupo_portal=grados&tipo=PA&canal_virtual=false` | catálogo | 0 (sin coincidencias; `grados` solo devuelve 16) | 0 | PASS |
| API-03.04 | `q=constancia&modalidad=VIRTUAL&pago=hasta_50` | catálogo | 2 (`SE51009B57`, `SE5100E2CC`) | 2 coincidentes | PASS |
| API-03.05 | `grupo_portal=admision&canal_virtual=true&plazo=2a5` | catálogo | 13 | 13 códigos coincidentes | PASS |
| API-04.01 | Nombre completo con tilde | `/procedimientos/?q=Admisión de Titulados o Graduados` | 1 (`PA51000A49`) | 1 | PASS |
| API-04.04 | Mayúsculas sin tilde | `q=ADMISION DE TITULADOS O GRADUADOS` | mismo resultado que con tilde | 1, equivalencia confirmada | PASS |
| API-04.05/06 | `matrícula` vs `matricula` | búsqueda | 22 y equivalencia | 22 y equivalencia | PASS |
| API-04.07 | `N° 20530` | búsqueda | 5 | 5 códigos | PASS |
| API-04.08 | Sin resultados | `q=zzzz-no-existe-999` | count 0, lista vacía | count 0, lista vacía | PASS |
| API-05.01 | Código inexistente | `/procedimientos/PA99999999/` | 404 JSON | 404 `{"detail":"No Procedimiento matches the given query."}` | PASS |
| API-06.01 | CORS permitido | `/health/` con `Origin: http://localhost:3000` | `ACAO` igual al origen | `ACAO: http://localhost:3000` | PASS |
| API-06.02 | Preflight permitido | `OPTIONS /health/` | 200, métodos y headers | 200, `DELETE, GET, OPTIONS, PATCH, POST, PUT` y headers permitidos | PASS |
| API-06.03 | Origen no permitido | `Origin: https://malicious.example.com` | sin `ACAO` | GET/preflight 200 sin `ACAO` | PASS |
| API-06.04 | CORS catálogo/127.0.0.1 | `/procedimientos/?page_size=1` | ambos orígenes locales permitidos | ambos `ACAO` correctos | PASS |
| API-KPIS | KPIs y filtros | `/kpis/`, `/filtros/` | totales y agregados consistentes | 115, 439, 64, 51, 17, 1, 76, 8.45; filtros 20 categorías / 13 unidades / 5 grupos | PASS |
| API-EXTRA.01–03 | Orden y fallback | `ordering=codigo`, `-monto_principal`, inválido | orden correcto / fallback a código | verificado en respuestas reales | PASS |

### 5.4 Suite Django existente

| Comando | Resultado |
|---|---|
| `python manage.py test -v 1` sobre `origin/dev` (`68da24c`) | **28 pruebas ejecutadas, 28 PASS**, 0 fallos, 2.082 s |

---

## 6. Pruebas funcionales de frontend

### 6.1 Estado de ejecución

**BLOQUEADO.** El frontend en la rama de QA contiene únicamente la aplicación inicial de Next.js. Evidencia de sonda HTTP real contra `next start`:

| Ruta | HTTP | Contenido observado |
|---|---:|---|
| `/` | 200 | Título `Create Next App`; textos `To get started, edit` / `Deploy now`; sin `TUPA` ni datos del catálogo |
| `/catalogo` | 404 | Ruta no implementada |
| `/catalogo/PA51000A49` | 404 | Ruta no implementada |
| `/ayuda` | 404 | Ruta no implementada |
| `/healp` | 404 | Ruta inexistente; no existe redirección |

### 6.2 Casos planificados

| ID | Caso funcional | Dependencia | Estado | Criterio de PASS cuando se desbloquee |
|---|---|---|---|---|
| FF-01 | Home: KPIs reales, buscador y accesos frecuentes | #14 | BLOQUEADO | KPIs coinciden con `/kpis/`; búsqueda navega al catálogo con `q` |
| FF-02 | Home: chips de categorías principales | #14/#15 | BLOQUEADO | Chips enlazan a `/catalogo?grupo_portal=...` con conteos reales |
| FF-03 | Catálogo: render de tarjetas y paginación | #15 | BLOQUEADO | 12 tarjetas iniciales, paginación hasta página 10, sin duplicados |
| FF-04 | Catálogo: pills, búsqueda y filtros combinados | #15 | BLOQUEADO | Filtros actualizan URL y resultados; gratis/pago y modalidad correctos |
| FF-05 | Catálogo: estados carga, vacío, error y reintento | #15 | BLOQUEADO | Skeletons, mensaje de vacío y reintento visibles y funcionales |
| FF-06 | “Más filtros”: modal en escritorio y bottom sheet en móvil | #15 | BLOQUEADO | Selección, aplicar y limpiar; URL persistente |
| FF-07 | Ficha de detalle: cabecera, metadatos y pestañas | #16 | BLOQUEADO | Datos coinciden con API; 3 pestañas navegables |
| FF-08 | Detalle: requisitos y derechos en acordeones | #16 | BLOQUEADO | Requisitos y montos completos, sin truncar |
| FF-09 | Detalle: CTA de trámite externo | #16 | BLOQUEADO | Enlace abre `portal_tramite` en nueva pestaña con `noopener` |
| FF-10 | Detalle: código inexistente | #16 | BLOQUEADO | Vista 404 amigable con enlace de regreso |
| FF-11 | Navegación: `/ayuda` y ausencia de `/healp` | #17 | BLOQUEADO | `/ayuda` devuelve 200; `/healp` redirige o no existe en el DOM |
| FF-12 | Navegación: navbar/footer y enlaces internos | #17 | BLOQUEADO | Todos los enlaces del portal resuelven; sin enlaces rotos |

---

## 7. Pruebas responsive y cross-browser

**Estado: BLOQUEADO.** No hay UI del portal que renderizar; no se ejecutaron capturas ni matrices de navegadores. El repositorio no incluye Playwright/Cypress ni otro runner E2E.

| ID | Matriz | Estado | Verificaciones previstas |
|---|---|---|---|
| RESP-01 | Móvil `390x844` | BLOQUEADO | Sin scroll horizontal; tarjetas apiladas; menú hamburguesa; bottom sheet usable; pestañas con scroll horizontal si aplica |
| RESP-02 | Tablet `768x1024` | BLOQUEADO | Grilla adaptativa; filtros utilizables; detalle legible sin desbordes |
| RESP-03 | Escritorio `1440x900` | BLOQUEADO | Grilla de 3 columnas o según diseño; modal de filtros centrado; navbar completa |
| CB-01 | Chrome/Chromium | BLOQUEADO | Render, fuentes, navegación, formularios y acordeones |
| CB-02 | Firefox | BLOQUEADO | Paridad visual/funcional y scroll de pestañas |
| CB-03 | Edge | BLOQUEADO | Paridad visual/funcional y enlaces externos |

---

## 8. Defectos y bloqueos

| ID | Tipo | Referencia | Descripción | Impacto | Estado |
|---|---|---|---|---|---|
| BUG-QA-01 | Bug backend | backend #15 / PR #16 | `grupo_portal` asignaba todas las categorías a `administrativo`; filtros `grados`/`admision` devolvían 0 | Alto: rompía pills y enlaces por grupo | **Corregido en `dev` (`68da24c`) y verificado** |
| BLOCK-01 | Bloqueo funcional | frontend #14 | Home del Portal Ciudadano no implementada | QA de home/KPIs bloqueado | Abierto |
| BLOCK-02 | Bloqueo funcional | frontend #15 | Catálogo, filtros y paginación no implementados | QA de catálogo/UI bloqueado | Abierto |
| BLOCK-03 | Bloqueo funcional | frontend #16 | Ficha de detalle no implementada | QA de detalle/404 bloqueado | Abierto |
| BLOCK-04 | Bloqueo funcional | frontend #17 | Navegación, ayuda y enlaces no implementados | QA de navegación bloqueado | Abierto |

**Nota:** no se crearon issues de “bug” duplicados para la ausencia de frontend porque ya existen los issues de dependencia #14–#17. El defecto real encontrado en backend se registró como backend #15, fue corregido con el PR #16 y se re-verificó con base resembrada sobre `origin/dev` (`68da24c`).

---

## 9. Conclusión y acciones pendientes

1. **Backend/API:** aprobado en integridad CSV↔API y en ejecución técnica (58/58 HTTP, 28/28 Django). El bug backend #15 está corregido en `dev` (`68da24c`) y los cinco filtros `grupo_portal` devuelven los conteos esperados.
2. **Frontend:** no evaluable; requiere completar e integrar #14, #15, #16 y #17 en la rama de QA.
3. **Responsive/cross-browser:** no evaluable hasta que exista la UI; ejecutar RESP-01..03 y CB-01..03 y adjuntar evidencia (capturas o resultados) en una actualización de este documento.
4. **Re-ejecución obligatoria:** cuando se desbloqueen los puntos anteriores, repetir la matriz de 15 registros con la columna UI marcada PASS/FAIL real y eliminar el estado BLOQUEADO.
5. **Cierre del issue #18:** no cerrar hasta que no queden P0/P1 abiertos y este plan refleje los resultados finales verificados.

---

## 10. Anexo — comandos de reproducción

```powershell
# Backend QA (worktree temporal de origin/dev)
python manage.py migrate
python manage.py import_tupa
python manage.py test -v 1
python manage.py runserver 127.0.0.1:8000 --noreload

# Frontend QA
pnpm install --frozen-lockfile
pnpm lint
pnpm exec tsc --noEmit
pnpm build
pnpm start -p 3100
```

**Sonda frontend ejecutada:** peticiones HTTP reales a `/`, `/catalogo`, `/catalogo/PA51000A49`, `/ayuda` y `/healp`; resultados en la sección 6.1.  
**Auditoría CSV/API:** comparación automatizada contra el CSV oficial con 15 códigos y 58 comprobaciones HTTP; resultados consolidados en las secciones 4 y 5.
