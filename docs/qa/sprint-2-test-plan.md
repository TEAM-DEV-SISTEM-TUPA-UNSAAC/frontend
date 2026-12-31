# Plan de pruebas y resultados — Sprint 2 (issue #18 / S2-12)

**Proyecto:** Portal Ciudadano TUPA UNSAAC  
**Issue:** #18 — `[QA] Plan de pruebas, validación CSV vs API y QA Responsive del Portal Ciudadano`  
**Sprint:** Sprint 2 (HU-06)  
**Fecha de ejecución:** 2026-12-30 (backend/API) y 2026-12-31 (QA final frontend/UI, responsive y cross-browser)  
**Última actualización:** 2026-12-31 — QA final sobre `feature/sprint-2-portal-ui` (`b0ec7c1`, PR #33) contra API QA de `origin/dev` (`6d1dd56`)  
**Estado global:** **APROBADO — QA FINAL PASS**

---

## 1. Resumen ejecutivo

Se ejecutó una auditoría real del backend sobre `origin/dev`, con base de datos temporal sembrada desde los CSV oficiales, y el QA final del frontend sobre la rama `feature/sprint-2-portal-ui` (`b0ec7c1`, PR #33), sirviendo un build de producción de Next.js contra la API QA local.

| Área | Planificados | Ejecutados | PASS | FAIL | BLOQUEADOS | Observación |
|---|---:|---:|---:|---:|---:|---|
| Integridad CSV ↔ API (muestra 15) | 15 | 15 | 15 | 0 | 0 | 16/16 campos coinciden por registro |
| Integridad CSV ↔ API ↔ UI (muestra 15) | 15 | 15 | 15 | 0 | 0 | 17 checks por registro: **255/255** comprobaciones PASS |
| Pruebas de API (HTTP) | 58 | 58 | 58 | 0 | 0 | PASS; bug #15 corregido en `68da24c` y re-verificado |
| Suite Django existente | 28 | 28 | 28 | 0 | 0 | `python manage.py test -v 1` |
| Pruebas funcionales frontend (FF-01..FF-12) | 12 | 12 | 12 | 0 | 0 | Suite Playwright completa: **129/129** PASS |
| QA UI automatizado (Edge, suite completa) | 129 | 129 | 129 | 0 | 0 | Home, catálogo, modal, estados, detalle, ayuda, 404, enlaces |
| Responsive (RESP-01..03) | 3 | 3 | 3 | 0 | 0 | 390×844, 768×1024 y 1440×900 sin scroll horizontal |
| Cross-browser (CB-01..03) | 3 | 3 | 3 | 0 | 0 | Chromium 23/23; Firefox 23/23; Edge suite completa 129/129 |

**Veredicto:**

- **CSV ↔ API:** APTO. La muestra de 15 procedimientos coincide en los 16 campos auditados; los 115 procedimientos, 439 requisitos y KPIs agregados son consistentes con los CSV.
- **CSV ↔ API ↔ UI:** APTO. Los 15 registros de la muestra coinciden en UI con la API y el CSV: **15/15 registros y 255/255 checks PASS** (denominación, código, tipo, modalidad, monto, plazo, unidad, categoría, requisitos, sedes, canal virtual, CTA, silencio, marco legal y página PDF).
- **API:** APTO (58/58 verificaciones HTTP y 28/28 tests Django). El bug **backend #15** fue corregido mediante PR #16 (`68da24c` en `dev`) y re-verificado: los cinco grupos devuelven los conteos esperados (admisión 40, certificados 23, posgrado 19, administrativo 17, grados 16).
- **Frontend / UI:** APTO. Suite funcional y responsive de **129/129 checks PASS** sobre Edge; `tsc --noEmit`, `pnpm lint` y `pnpm build` PASS; 14 capturas de evidencia.
- **Responsive / cross-browser:** APTO. Sin scroll horizontal ni elementos fuera de viewport en 390/768/1440; paridad smoke en Chromium (23/23) y Firefox (23/23), además de la suite completa en Edge (129/129).
- **Criterio de aceptación del issue** (100 % de casos P0/P1 en PASS): **CUMPLIDO** sobre la rama QA.
- **Entregable documental:** este archivo más los resultados JSON y capturas versionados en `docs/qa/evidence/`.

---

## 2. Entorno y versiones

| Componente | Valor verificado |
|---|---|
| Sistema operativo | Windows (entorno local del equipo) |
| Fecha de prueba | Backend/API: 2026-12-30 · QA final UI/responsive/cross-browser: 2026-12-31 |
| Frontend | Next.js `16.5.3`, React `19.3.0`, TypeScript `5.9.3`, Tailwind CSS `4`, pnpm `12.15.0` |
| Rama frontend QA | `feature/sprint-2-portal-ui`, commit `b0ec7c1` (PR #33 hacia `dev`), base `dev` `1dcdc07` |
| Servidor frontend QA | `http://localhost:3000` (`next start`, build de producción) |
| Backend QA | Código de `origin/dev` en worktree temporal, commit `6d1dd56` (incluye fix #15 en `68da24c` y CI #4) |
| Backend runtime | Python temp venv con Django `6.1.4`, DRF `3.18.3`, `django-cors-headers` `4.9.0` |
| Base de datos QA | SQLite temporal `tupa-qa-final.sqlite3` (migrada y sembrada desde CSV) |
| Servidor API QA | `http://127.0.0.1:8000` (`manage.py runserver --noreload`) |
| Automatización QA | Playwright-core `1.66.1` · Microsoft Edge (suite completa) · Chrome for Testing `161.0.8219.4` (Chromium) · Firefox `162.0.1` |
| Datos fuente | `api/data/tupa_procedimientos.csv` y `api/data/tupa_requisitos.csv` del backend |

**Rama frontend analizada:** `feature/sprint-2-portal-ui` (`b0ec7c1`), para el issue #16 con correcciones de catálogo #15; el resto del portal proviene de los PRs integrados en `dev` (`1dcdc07`).  
**Nota de entorno:** el repositorio frontend no tiene script `test` ni framework E2E versionado; la verificación se ejecutó con Playwright-core instalado temporalmente y los resultados quedaron versionados en `docs/qa/evidence/`. También se ejecutaron `pnpm lint`, `pnpm exec tsc --noEmit` y `pnpm build`.

---

## 3. Alcance, dependencias y criterios

### 3.1 Dependencias del issue #18

| Dependencia | Issue | Estado verificado | Impacto en QA |
|---|---|---|---|
| S2-05 — Seeder CSV | backend #6 | Cerrado; fix #15 / PR #16 en `dev` (`68da24c`) | Permitió sembrar 115 procedimientos y 439 requisitos |
| S2-06 — API paginada | backend #7 | Cerrado; código presente en `dev` (`6d1dd56`) | Endpoints disponibles y probados |
| S2-07 — Detalle, KPIs y filtros | backend #8 | Cerrado; fix #15 / PR #16 en `dev` (`68da24c`) | Endpoints disponibles; bug #15 corregido y verificado |
| S2-08 — Portal Ciudadano UI | frontend #14 | Implementado en `dev` (`1dcdc07`, Home real y KPIs) | QA funcional ejecutado y PASS |
| S2-09 — Catálogo y paginación | frontend #15 | Implementado en `dev` + ajustes de filtros/estados en PR #33 | QA de catálogo, pills, filtros y paginación PASS |
| S2-10 — Ficha de detalle | frontend #16 | Implementado en `feature/sprint-2-portal-ui` (`b0ec7c1`, PR #33), pendiente de merge | QA de detalle, tabs, acordeones, CTA y 404 PASS en la rama |
| S2-11 — Navegación/ayuda | frontend #17 | Implementado en `dev` (`1dcdc07`, `/ayuda` y navbar/footer) | QA de `/ayuda`, `/healp` y enlaces internos PASS |

### 3.2 Criterios de estado usados

- **PASS:** la comprobación se ejecutó y el resultado observado cumple lo esperado.
- **FAIL:** la comprobación se ejecutó y el resultado observado no cumple lo esperado.
- **BLOQUEADO:** no se pudo ejecutar porque falta una dependencia (por ejemplo, la UI no existe).
- **OBSERVACIÓN:** comportamiento técnicamente funcional pero con impacto de negocio o riesgo abierto, registrado en este documento.

### 3.3 Fuera de alcance

- Pruebas de carga/estrés, seguridad ofensiva, accesibilidad con lector de pantalla y pruebas de backend admin no forman parte de este plan.
- No se modificaron funcionalidades existentes para “hacer pasar” pruebas; los defectos encontrados durante QA se corrigieron en el código y se re-ejecutaron.

---

## 4. Auditoría de integridad CSV ↔ API ↔ UI

### 4.1 Metodología

1. Se migró una base SQLite limpia (`tupa-qa-final.sqlite3`) y se ejecutó el importador oficial sobre los dos CSV.
2. Resultado del sembrado: **115 procedimientos**, **439 requisitos**, **64 virtuales**, **51 presenciales**, **17 gratuitos**, **1 con aprobación automática**, **76 PE**, **20 categorías**, **13 unidades**.
3. Se seleccionaron **15 códigos** cubriendo PA/PE, virtual/presencial, gratuito/pagado, plazos `1`, `5`, `10`, `15`, `20` y `30` días, silencios positivo/negativo/automático/no aplica, 1 y 7 sedes, y distintas dependencias.
4. Para cada código se compararon **16 campos** entre la fila CSV y la respuesta real de `GET /api/v1/catalogo/procedimientos/<codigo>/`: código, denominación, tipo, modalidad, unidad responsable, gratuidad, monto, plazo, silencio administrativo, canal virtual, portal de trámite, sedes de presentación, número de sedes, número de requisitos, requisitos y página PDF.
5. Para la matriz UI se obtuvo el detalle real desde la API y se navegó a `/catalogo/<codigo>`. En cada registro se verificaron **17 checks**: denominación en H1, código, modalidad, tipo, monto, plazo, unidad responsable, categoría, cantidad de requisitos, contenido del primer requisito al abrir su acordeón, cantidad de sedes, contenido de las sedes en la pestaña Canales, estado del canal virtual, CTA (enlace externo seguro o botón presencial), silencio administrativo en Marco Legal, tipo de trámite en Marco Legal y página del PDF.
6. La ejecución se realizó el 2026-12-31 sobre el build de producción en `http://localhost:3000` contra la API QA en `http://127.0.0.1:8000`. Resultado: **15/15 registros PASS, 255/255 checks PASS** (`docs/qa/evidence/qa-ui-matrix-results.json`).

### 4.2 Muestra y matriz de resultados

| # | Código | Denominación | Tipo | Modalidad | Dependencia responsable | Derecho | Plazo | Silencio | Sedes | Req. | CSV ↔ API | UI (17 checks) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `PA51000A49` | Admisión de Titulados o Graduados | PA | PRESENCIAL | Decanato de la Facultad | S/ 453.00 | 5 días | POSITIVO | 1 | 5 | Coincide 16/16 | PASS 17/17 |
| 2 | `PA51004007` | Traslado Externo | PA | VIRTUAL | Vice Rectorado Académico | S/ 450.00 | 5 días | POSITIVO | 1 | 8 | Coincide 16/16 | PASS 17/17 |
| 3 | `PA510077C8` | Subsidio por Fallecimiento de Estudiante | PA | VIRTUAL | Rectorado | Gratuito (S/ 0.00) | 15 días | NEGATIVO | 1 | 5 | Coincide 16/16 | PASS 17/17 |
| 4 | `PA510042A6` | Subsanación de Asignaturas (para estudiantes por egresar) . | PA | VIRTUAL | Decanato de la Facultad | S/ 9.00 | 5 días | NEGATIVO | 7 | 4 | Coincide 16/16 | PASS 17/17 |
| 5 | `PA5100B165` | Modificación del Plan de Tesis o Trabajo de Investigación. | PA | VIRTUAL | Decanato de la Facultad | S/ 30.00 | 5 días | POSITIVO | 7 | 5 | Coincide 16/16 | PASS 17/17 |
| 6 | `PA51003F07` | Calificación de Expediente para Optar el Grado Académico de Bachiller y Rotulado de Diploma. | PA | VIRTUAL | Decanato de la Facultad | S/ 415.00 | 20 días | NEGATIVO | 7 | 6 | Coincide 16/16 | PASS 17/17 |
| 7 | `PA51008A2B` | Calificación de Expediente para Optar al Título Profesional: Modalidad de Sustentación de Tesis. | PA | VIRTUAL | Decanato de la Facultad | S/ 434.00 | 10 días | POSITIVO | 7 | 4 | Coincide 16/16 | PASS 17/17 |
| 8 | `PA5100BF31` | Calificación de Expediente para Optar al Título Profesional: Modalidad de Servicios a Nivel Profesional. | PA | VIRTUAL | Decanato de la Facultad | S/ 626.00 | 30 días | NEGATIVO | 7 | 7 | Coincide 16/16 | PASS 17/17 |
| 9 | `PA51007997` | Reválida de Títulos y Grados | PA | VIRTUAL | Rectorado | S/ 830.00 | 30 días | NEGATIVO | 7 | 6 | Coincide 16/16 | PASS 17/17 |
| 10 | `PA5100E965` | Acceso a la Información Pública creada u obtenida por la UNSAAC, que se encuentre en su posesión o bajo su control. | PA | PRESENCIAL | Dirección de Red de Comunicaciones | S/ 1.00 | 10 días | NEGATIVO | 7 | 2 | Coincide 16/16 | PASS 17/17 |
| 11 | `PA51005488` | Cese por Fallecimiento y Pago de Beneficios Sociales. | PA | PRESENCIAL | Rectorado | Gratuito (S/ 0.00) | 30 días | POSITIVO | 7 | 4 | Coincide 16/16 | PASS 17/17 |
| 12 | `PA510004B3` | Rectificación de Nombre, por Mandato Judicial, Notarial y Administrativo. | PA | VIRTUAL | Rectorado | S/ 96.00 | 5 días | AUTOMATICA | 1 | 3 | Coincide 16/16 | PASS 17/17 |
| 13 | `SE510018CA` | Carné Universitario | PE | PRESENCIAL | Dirección de Registros y Servicios Académicos | S/ 12.60 | 30 días | NO_APLICA | 7 | 4 | Coincide 16/16 | PASS 17/17 |
| 14 | `SE51008E52` | Carné de Biblioteca para Egresados | PE | VIRTUAL | Dirección de Biblioteca Central | S/ 9.00 | 1 día | NO_APLICA | 7 | 4 | Coincide 16/16 | PASS 17/17 |
| 15 | `SE510075F4` | Atención a Visitantes | PE | PRESENCIAL | Dirección de Biblioteca Central | Gratuito (S/ 0.00) | 1 día | NO_APLICA | 7 | 2 | Coincide 16/16 | PASS 17/17 |

### 4.3 Resultados por nivel

| Nivel | Resultado |
|---|---|
| CSV → API (detalle) | **15/15 PASS**; 0 discrepancias en 16 campos por registro |
| CSV → API (listado y KPIs) | **PASS**; totales 115/439 y agregados coinciden |
| CSV → API → UI (detalle) | **15/15 PASS**; **255/255 checks PASS** (17 checks por registro) |
| Requisitos | **PASS** en la muestra; cantidades y contenido del primer requisito coinciden con la API, y el total de 439 coincide con los CSV |

### 4.4 Defecto detectado y corregido

**BUG-QA-01 — backend issue #15 (corregido y re-verificado)**  
En la auditoría inicial sobre `origin/dev` (`8116213`), todas las categorías se creaban con `grupo_portal=administrativo`: `GET /api/v1/catalogo/filtros/` devolvía un único grupo (`administrativo`, 115) y `?grupo_portal=grados` / `?grupo_portal=admision` devolvían 0. El CSV no trae una columna `grupo_portal`, pero el impacto era real en los pills/KPIs del portal.

- **Corrección:** PR #16 (`0a94521`, merge `68da24c` en `dev`) asigna el grupo de las 20 categorías y actualiza las categorías ya cargadas al reimportar.
- **Validación post-fix sobre `origin/dev`, base resembrada desde CSV:**
  - `GET /api/v1/catalogo/filtros/` → 5 grupos: `admision` 40, `certificados` 23, `posgrado` 19, `administrativo` 17, `grados` 16.
  - `?grupo_portal=admision` → 40; `?grupo_portal=grados` → 16; `?grupo_portal=certificados` → 23; `?grupo_portal=posgrado` → 19; `?grupo_portal=administrativo` → 17.
  - KPIs: 115 procedimientos, 439 requisitos, 64 virtuales, 51 presenciales, 17 gratuitos; `categorias_principales` refleja los 5 grupos.
- **Re-ejecución:** 15/15 integridad y 58/58 casos HTTP PASS; `python manage.py test` → 28/28 PASS.
- **Notas de casos combinados:** API-03.03 (`grados` + `PA` + presencial) devuelve 0 por falta de coincidencias reales, mientras `grupo_portal=grados` solo devuelve 16; API-03.05 (`admision` + virtual + plazo 2a5) ahora devuelve 13.
- **Estado:** corregido en `dev` (`68da24c`, presente en `6d1dd56`) y validado; issue #15 cerrado.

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
| `python manage.py test -v 1` sobre `origin/dev` (`6d1dd56`; fix #15 en `68da24c`) | **28 pruebas ejecutadas, 28 PASS**, 0 fallos, 2.082 s |

---

## 6. Pruebas funcionales de frontend

### 6.1 Estado de ejecución

**PASS — 129/129 checks.** El QA final se ejecutó el 2026-12-31 sobre el build de producción de `feature/sprint-2-portal-ui` (`b0ec7c1`), servido en `http://localhost:3000` y conectado a la API QA local. La suite automatizada en Edge verificó Home, catálogo, búsqueda, pills, paginación, modal de filtros, estados de carga/error/vacío, detalle, pestañas, acordeones, CTA, 404, `/ayuda`, `/healp`, enlaces internos y responsive.

| Verificación | Resultado | Evidencia |
|---|---|---|
| `pnpm exec tsc --noEmit` | PASS | Sin errores de tipos |
| `pnpm lint` | PASS | Sin errores de ESLint |
| `pnpm build` | PASS | Build de producción correcto; rutas `/`, `/catalogo`, `/catalogo/[codigo]`, `/catalogo/requisitos`, `/ayuda`, `/_not-found` |
| Suite Playwright Edge | **129/129 PASS**, 0 FAIL | `docs/qa/evidence/qa-ui-results.json` (`total=129`, `passed=129`) |
| Capturas | 14 PNG | `docs/qa/evidence/screenshots/` |
| Matriz UI de 15 registros | **15/15 PASS**, 255/255 checks | `docs/qa/evidence/qa-ui-matrix-results.json` |

### 6.2 Casos funcionales

| ID | Caso funcional | Dependencia | Estado | Resultado observado |
|---|---|---|---|---|
| FF-01 | Home: KPIs reales, buscador y accesos frecuentes | #14 | PASS | H1 `Texto Único de Procedimientos Administrativos (TUPA)`; KPIs 115 procedimientos, 64 digitales, 17 gratuitos, 8.45 días hábiles; 3 frecuentes; búsqueda `bachiller` navega a `/catalogo?q=bachiller` y muestra 1 tarjeta |
| FF-02 | Home: chips de categorías principales | #14/#15 | PASS | Chips con conteos reales: admisión 40, certificados 23, posgrado 19, administrativo 17, grados 16; chip Grados muestra 16 resultados y 12 tarjetas |
| FF-03 | Catálogo: render de tarjetas y paginación | #15 | PASS | 12 tarjetas iniciales; página 1 de 10; siguiente/anterior operativos; página 10 con 7 tarjetas; sin duplicados |
| FF-04 | Catálogo: pills, búsqueda y filtros combinados | #15 | PASS | Pill Virtuales 64, Gratuitos 17, Grados 16, Admisión 40; búsqueda con/sin tilde 22; URL directa con filtros sincroniza controles y recarga 13 resultados; gratuito y pago mutuamente excluyentes (pago reemplaza gratuito → 51; URL sin `gratuito`) |
| FF-05 | Catálogo: estados carga, vacío, error y reintento | #15 | PASS | Skeletons visibles durante carga; estado vacío con 0 resultados; error 500 simulado muestra mensaje y `Reintentar` recupera 115; página fuera de rango muestra `Página no disponible` y `Ir a la primera página` recupera 115 |
| FF-06 | “Más filtros”: modal en escritorio y bottom sheet en móvil | #15 | PASS | Modal `Más Filtros (Avanzados)` con 5 grupos y 13 dependencias; aplicar `virtual + plazo 2a5` → 25 y badge 2; reabre con selección; Escape cierra sin alterar URL; en 390 funciona como bottom sheet dentro del viewport; limpiar filtros vuelve a 115 |
| FF-07 | Ficha de detalle: cabecera, metadatos y pestañas | #16 | PASS | P1/P2/P3 muestran título, código, modalidad, monto y plazo; 3 pestañas (`Requisitos`, `Canales y pagos`, `Marco legal`) navegables; mapa cargado en Canales; pestaña Legal con silencio, unidad, plazo y PDF |
| FF-08 | Detalle: requisitos y derechos en acordeones | #16 | PASS | P1 con 5 acordeones y P2 con 8; inician cerrados; abren/cierran mostrando descripción completa; P3 gratuito muestra mensaje de gratuidad; matriz de 15 verifica cantidad y primer requisito |
| FF-09 | Detalle: CTA de trámite externo | #16 | PASS | P1 presencial: botón `Ver sedes de atención presencial` abre Canales; P2 virtual: `Ir al portal de trámites` con `href=https://tupa.unsaac.edu.pe`, `target=_blank`, `rel="noopener noreferrer"`; P2 en móvil muestra CTA virtual en barra inferior |
| FF-10 | Detalle: código inexistente | #16 | PASS | Mensaje 404 amigable con código y enlace `Volver al catálogo` que recupera 115 resultados / 12 tarjetas |
| FF-11 | Navegación: `/ayuda` y ausencia de `/healp` | #17 | PASS | `/ayuda` muestra `Ayuda y orientación`, `Consulta sobre un trámite` y `Normativa del TUPA`, sin enlaces a `/healp`; `/healp` devuelve 404; 404 global amigable |
| FF-12 | Navegación: navbar/footer y enlaces internos | #17 | PASS | 24 enlaces internos revisados en Home/Catálogo/Detalle/Ayuda sin enlaces rotos; sin referencias internas a `/healp`; redirect legacy `/catalogo/requisitos` → `/catalogo/PA51000A49` |

### 6.3 Correcciones aplicadas durante el QA

- **Filtros gratuito/pago:** la pill rápida `Gratuitos (S/ 0.00)` ahora limpia el filtro `pagos`, y en el modal elegir un rango pagado elimina `gratuito`. Verificado con 17 gratuitos, 51 pagos hasta S/ 50 y exclusión mutua en URL.
- **Página fuera de rango:** `?page=999` ya no muestra un error genérico; presenta `Página no disponible` con acción `Ir a la primera página` y recupera el catálogo.
- **Accesibilidad de estado:** contador móvil y resumen de resultados usan `role="status"` y `aria-live="polite"`.
- **Integración del detalle:** se retiraron componentes duplicados obsoletos, se conservó el catálogo upstream y se integró `DetalleProcedimiento` con tabs, acordeones, mapa, CTA y barra móvil.
- **Compatibilidad legacy:** `/catalogo/requisitos` redirige a la ficha de `PA51000A49`; `/healp` no existe y devuelve 404.

---

## 7. Pruebas responsive y cross-browser

**Estado: PASS.** Sin scroll horizontal (`scrollWidth === viewport`) ni elementos fuera del viewport en las vistas probadas; 390 con menú hamburguesa, bottom sheet de filtros y barra inferior de detalle; 768 y 1440 con grilla y detalle legibles.

| ID | Matriz | Estado | Verificaciones ejecutadas |
|---|---|---|---|
| RESP-01 | Móvil `390×844` | PASS | Home, Ayuda, Catálogo, Detalle P1/P2 y Canales sin scroll horizontal ni elementos fuera del viewport; menú móvil abre y navega a Ayuda; bottom sheet de filtros cabe y se ancla al borde inferior; barra inferior de detalle visible/dentro del viewport y CTA abre Canales |
| RESP-02 | Tablet `768×1024` | PASS | Home, Catálogo, Detalle P1 y Canales sin scroll horizontal ni elementos fuera del viewport; grilla y contenido legibles |
| RESP-03 | Escritorio `1440×900` | PASS | Home, Catálogo, Detalle P1/P2 sin scroll horizontal ni elementos fuera del viewport; 12 tarjetas por página; modal y navbar operativos |
| CB-01 | Chrome/Chromium | PASS | Chrome for Testing `161.0.8219.4` vía Playwright Chromium: 23/23 checks smoke PASS (Home, catálogo, pill Virtuales, modal/Escape, paginación, detalle P2, acordeón, canales, CTA externo, legal, Ayuda, `/healp`, 390 sin overflow, bottom sheet, barra móvil, sin errores de consola/página) |
| CB-02 | Firefox | PASS | Firefox `162.0.1`: 23/23 checks smoke PASS con el mismo flujo y sin errores de consola/página |
| CB-03 | Edge | PASS | Microsoft Edge: suite funcional y responsive completa **129/129 PASS** + evidencia en 14 capturas |

**Evidencia cross-browser:** `docs/qa/evidence/qa-cross-browser-results.json` (`total=46`, `passed=46`, `failed=0`; 23 checks por Chromium y 23 por Firefox, ejecutado el 2026-12-31). La suite completa de 129 checks se ejecutó en Edge; Chromium y Firefox cubren el smoke funcional/responsive equivalente.

---

## 8. Defectos, bloqueos y observaciones

| ID | Tipo | Referencia | Descripción | Impacto | Estado |
|---|---|---|---|---|---|
| BUG-QA-01 | Bug backend | backend #15 / PR #16 | `grupo_portal` asignaba todas las categorías a `administrativo`; filtros `grados`/`admision` devolvían 0 | Alto: rompía pills y enlaces por grupo | **Corregido en `dev` (`68da24c`) y verificado** |
| BUG-QA-02 | Bug frontend | PR #33 / #15 | Pill `Gratuitos` no limpiaba `pagos` y el modal permitía combinar gratuito con rango pagado | Medio: resultados y URL inconsistentes | **Corregido en PR #33 y verificado** (FF-04, FF-06) |
| BUG-QA-03 | Bug frontend | PR #33 / #15 | Página fuera de rango del catálogo mostraba estado de error genérico sin recuperación | Medio: mala experiencia en enlaces antiguos | **Corregido en PR #33 y verificado** (FF-05) |
| OBS-01 | Observación API | backend/contrato actual | `portal_tramite` viaja como booleano; el frontend muestra el CTA con la URL institucional fija `https://tupa.unsaac.edu.pe` cuando es `true` | Bajo: compatible con el contrato actual y aceptado en QA | Aceptado; revisar si en el futuro se requieren URLs por procedimiento |
| OBS-02 | Observación UX | frontend #17 | `/ayuda` implementada cubre orientación básica, normativa y búsqueda; no incluye FAQ extensa | Bajo: el criterio de #18 solo exige 200 y ausencia de `/healp` | Aceptado |
| BLOCK-01 | Bloqueo funcional | frontend #14 | Home del Portal Ciudadano | — | **Resuelto — QA PASS** |
| BLOCK-02 | Bloqueo funcional | frontend #15 | Catálogo, filtros y paginación | — | **Resuelto — QA PASS** |
| BLOCK-03 | Bloqueo funcional | frontend #16 | Ficha de detalle | — | **Resuelto en rama QA; pendiente merge de PR #33** |
| BLOCK-04 | Bloqueo funcional | frontend #17 | Navegación, ayuda y enlaces | — | **Resuelto — QA PASS** |

**Nota:** el defecto real de backend se registró como backend #15 y se corrigió con el PR #16. Los defectos de catálogo detectados durante el QA final se corrigieron directamente en el PR #33 y se re-verificaron en la suite de 129 checks; no quedan bloqueos abiertos para el alcance del issue #18.

---

## 9. Conclusión y acciones pendientes

1. **Backend/API:** aprobado en integridad CSV↔API y en ejecución técnica (58/58 HTTP, 28/28 Django). El bug backend #15 está corregido en `dev` (`68da24c`, incluido en `6d1dd56`) y los cinco filtros `grupo_portal` devuelven los conteos esperados.
2. **Frontend:** aprobado con **129/129 checks PASS** en Edge, **15/15 registros** en la matriz CSV↔API↔UI (**255/255 checks**) y validaciones `tsc`, `lint` y `build` sin errores.
3. **Responsive/cross-browser:** aprobado en 390/768/1440 y en Edge (suite completa), Chromium (23/23 smoke) y Firefox (23/23 smoke), con evidencia versionada en `docs/qa/evidence/`.
4. **Acciones de proceso pendientes:** mergear el PR #33 del frontend hacia `dev` (integración del detalle #16 y correcciones #15) y el PR de documentación hacia `main`; después de esos merges el issue #18 puede cerrarse sin bloqueos de QA.
5. **Re-ejecución:** no queda ninguna re-ejecución pendiente para este alcance. Si cambian el contrato de la API o el catálogo/detalle de forma material, repetir la matriz de 15 registros y la suite de 129 checks.

---

## 10. Anexo — comandos de reproducción y evidencia

```powershell
# Backend QA (worktree temporal de origin/dev)
python manage.py migrate
python manage.py import_tupa
python manage.py test -v 1
python manage.py runserver 127.0.0.1:8000 --noreload

# Frontend QA (rama feature/sprint-2-portal-ui)
pnpm install --frozen-lockfile
pnpm lint
pnpm exec tsc --noEmit
pnpm build
pnpm start -p 3000
```

**Automatización QA ejecutada localmente con Playwright-core 1.66.1:**

- Suite funcional y responsive completa en Edge: **129 checks** (Home, catálogo, filtros, modal, estados, detalle, 404, ayuda, enlaces, 390/768/1440).
- Matriz CSV/API/UI: **15 registros**, 17 checks por registro, **255 checks**.
- Cross-browser smoke: Chromium **23 checks** + Firefox **23 checks**, **46 checks**.

**Evidencia versionada:**

- `docs/qa/evidence/qa-ui-results.json` — resultado de la suite completa (129 checks).
- `docs/qa/evidence/qa-ui-matrix-results.json` — resultado de la matriz de 15 registros (255 checks).
- `docs/qa/evidence/qa-cross-browser-results.json` — resultado Chromium/Firefox (46 checks).
- `docs/qa/evidence/screenshots/` — 14 capturas de Home, Catálogo, Detalle, Ayuda, modal y responsive 390/768.

**Nota:** los scripts de automatización se ejecutaron desde un directorio temporal de QA; los resultados y capturas quedaron versionados en este repositorio para auditoría del issue #18.
