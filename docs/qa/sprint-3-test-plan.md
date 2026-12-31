# Plan de pruebas Sprint 3 — Auth/RBAC, PDFs, días hábiles, Subsanación y Staging

**Proyecto:** Portal Ciudadano TUPA UNSAAC  
**Issue:** #32 — [QA] Plan de pruebas Sprint 3  
**Repositorios revisados:** `backend(1).zip` y `frontend(1).zip`  
**Fecha de revisión estática:** 2026-12-30  
**Estado:** PLAN PREPARADO — ejecución integral bloqueada por funcionalidades transaccionales aún no presentes en los ZIP.

---

## 1. Objetivo

Definir y ejecutar la validación del ciclo ciudadano transaccional en local y Staging, cubriendo autenticación, autorización por roles, carga segura de PDF, plazos hábiles, trazabilidad, cargo, subsanación y experiencia móvil.

No se marca ningún caso como PASS si no existe evidencia de ejecución real. La inspección de código se registra como **REVISIÓN ESTÁTICA**, no como prueba funcional.

## 2. Resumen de revisión inicial de los ZIP

| Área | Hallazgo en los archivos entregados | Estado inicial |
|---|---|---|
| Autenticación JWT | `simplejwt` y configuración de vigencia están presentes en settings; no aparecen rutas/token views de login o refresh. | BLOQUEADO |
| Registro y login ciudadano | No se encontraron endpoints ni pantallas de registro/login. | BLOQUEADO |
| RBAC y aislamiento | No se encontraron endpoints de expedientes protegidos ni permisos por rol. | BLOQUEADO |
| Consulta rápida | No se encontró endpoint ni interfaz de consulta por clave. | BLOQUEADO |
| Wizard de 4 pasos | El frontend solo contiene Home, catálogo, detalle, ayuda y redirección legacy de requisitos. | BLOQUEADO |
| Carga PDF | Existe `DocumentoAdjunto.archivo` como `FileField`; en el modelo inspeccionado no se observan validadores de extensión, MIME, firma PDF o tamaño máximo de 15 MB ni endpoint de carga. | BLOQUEADO |
| Expedientes y trazabilidad | Existen modelos `Expediente`, `DocumentoAdjunto`, `TrazabilidadExpediente` y su administración; no hay rutas API de expedientes en `api/urls.py`. | PARCIAL / BLOQUEADO para flujo ciudadano |
| Días hábiles | Existe `api/business_days.py` y pruebas unitarias para fines de semana, feriados, fecha límite y plazo de subsanación de 48 h. | IMPLEMENTACIÓN PRESENTE; ejecución Sprint 3 pendiente |
| Cargo y QR | No se encontró vista/página de cargo ni implementación de QR en las rutas del frontend inspeccionadas. | BLOQUEADO |
| Subsanación | El modelo contempla estado `OBSERVADO` y `SUBSANADO`; Admin tiene acción para marcar observado con plazo. No se encontró flujo ciudadano/API para adjuntar y enviar subsanación. | PARCIAL / BLOQUEADO |
| Mobile 390 px | Hay evidencia QA del Sprint 2 para el portal público a 390 px; no existe recorrido transaccional Sprint 3 que pueda validarse. | PARCIAL |
| Staging | No se proporcionó URL ni credenciales de Staging. | BLOQUEADO |

**Rutas backend observadas:** `health/`, `catalogo/procedimientos/`, detalle de procedimiento, KPIs y filtros.  
**Rutas frontend observadas:** `/`, `/ayuda`, `/catalogo`, `/catalogo/[codigo]` y `/catalogo/requisitos` (redirige a un detalle).

## 3. Prioridades y criterios de resultado

- **P0:** seguridad, acceso indebido, exposición de expedientes, autenticación y pérdida/corrupción de documentos.
- **P1:** recorrido principal de trámite, pagos, carga PDF, plazos, cargo y subsanación.
- **P2:** presentación, mensajes, responsive y detalles de experiencia.

Estados:
- **PASS:** ejecutado y resultado observado conforme.
- **FAIL:** ejecutado y resultado observado no conforme.
- **BLOQUEADO:** no ejecutable por falta de endpoint, interfaz, configuración, datos o acceso.
- **NO EJECUTADO:** caso definido pero aún sin ejecución.
- **REVISIÓN ESTÁTICA:** únicamente se inspeccionó código o configuración.

Criterio de aceptación del issue: 100% de P0/P1 en PASS tanto en local como en Staging. Los casos bloqueados no cuentan como PASS.

---

## 4. Casos de prueba

### 4.1 Auth y seguridad RBAC

| ID | Prioridad | Caso / pasos | Resultado esperado | Estado inicial |
|---|---|---|---|---|
| AUTH-01 | P0 | Registrar ciudadano con datos válidos. | Cuenta creada; respuesta segura sin exponer contraseña. | BLOQUEADO |
| AUTH-02 | P0 | Registrar con DNI/correo duplicado y datos inválidos. | Rechazo controlado y mensajes de validación. | BLOQUEADO |
| AUTH-03 | P0 | Login ciudadano mediante DNI y contraseña correctos. | Token emitido y sesión autenticada. | BLOQUEADO |
| AUTH-04 | P0 | Login con contraseña incorrecta o usuario inexistente. | Rechazo genérico; no revelar si la cuenta existe. | BLOQUEADO |
| AUTH-05 | P0 | Login de usuario institucional `@unsaac.edu.pe`. | Autenticación y rol institucional correctos. | BLOQUEADO |
| AUTH-06 | P1 | Acceder a una ruta protegida con `?next=` válido. | Redirigir al destino permitido tras login. | BLOQUEADO |
| AUTH-07 | P1 | Intentar `?next=https://sitio-externo.example`. | Rechazar destino externo; prevenir open redirect. | BLOQUEADO |
| RBAC-01 | P0 | Ciudadano A consulta su propio expediente. | Acceso permitido solo a sus datos. | BLOQUEADO |
| RBAC-02 | P0 | Ciudadano B consulta expediente de A por ID/número. | HTTP 403 o 404 según política; nunca revelar datos. | BLOQUEADO |
| RBAC-03 | P0 | Ciudadano B intenta subsanar expediente de A. | Operación denegada y sin cambios. | BLOQUEADO |
| RBAC-04 | P0 | Ciudadano intenta acceder a funciones de operador/evaluador/admin. | Acceso denegado. | BLOQUEADO |
| RBAC-05 | P1 | Operador/evaluador accede a funciones permitidas para su rol. | Permisos limitados al alcance asignado. | BLOQUEADO |
| AUTH-08 | P1 | Renovar access token con refresh válido y luego con refresh inválido/expirado. | Renovación controlada; token inválido rechazado. | BLOQUEADO |
| QUICK-01 | P0 | Consultar expediente con clave de consulta correcta. | Mostrar únicamente información pública permitida. | BLOQUEADO |
| QUICK-02 | P0 | Consultar con clave incorrecta o expediente inexistente. | Rechazo sin filtrar datos ni confirmar información sensible. | BLOQUEADO |

### 4.2 Wizard de cuatro pasos y carga de archivos

| ID | Prioridad | Caso / pasos | Resultado esperado | Estado inicial |
|---|---|---|---|---|
| WIZ-01 | P1 | Completar los cuatro pasos del trámite pagado `PA51004007`. | Expediente creado, documentos asociados y estado inicial correcto. | BLOQUEADO |
| WIZ-02 | P1 | Completar los cuatro pasos del trámite gratuito `PA510077C8`. | Expediente creado sin exigir pago ni voucher. | BLOQUEADO |
| WIZ-03 | P1 | Retroceder entre pasos y volver a avanzar. | Datos válidos conservados; sin duplicar solicitudes. | BLOQUEADO |
| WIZ-04 | P1 | Enviar el wizard con campos obligatorios vacíos. | Validación en el paso correspondiente; no crear expediente incompleto. | BLOQUEADO |
| PDF-01 | P0 | Adjuntar PDF válido menor o igual a 15 MB. | Archivo aceptado y asociado al expediente. | BLOQUEADO |
| PDF-02 | P0 | Adjuntar archivo `.txt`. | Rechazo limpio; no almacenar archivo. | BLOQUEADO |
| PDF-03 | P0 | Adjuntar archivo `.exe` renombrado como `.pdf`. | Rechazo mediante validación real del contenido, no solo extensión. | BLOQUEADO |
| PDF-04 | P0 | Adjuntar PDF mayor a 15 MB. | Rechazo con mensaje claro; sin archivo huérfano. | BLOQUEADO |
| PDF-05 | P1 | Adjuntar PDF corrupto o con MIME inconsistente. | Rechazo seguro. | BLOQUEADO |
| PDF-06 | P1 | Verificar nombre, tamaño y relación con expediente tras carga válida. | Metadatos coherentes y acceso autorizado al archivo. | BLOQUEADO |

### 4.3 Plazos hábiles y trazabilidad

| ID | Prioridad | Caso / pasos | Resultado esperado | Estado inicial |
|---|---|---|---|---|
| DAY-01 | P1 | Calcular plazo que atraviesa sábado y domingo. | No contar fines de semana. | NO EJECUTADO |
| DAY-02 | P1 | Calcular plazo que atraviesa feriado nacional registrado. | Excluir el feriado. | NO EJECUTADO |
| DAY-03 | P1 | Calcular plazo que atraviesa feriado local de Cusco registrado. | Excluir el feriado local. | NO EJECUTADO |
| DAY-04 | P1 | Crear expediente y verificar `fecha_limite_legal`. | Fecha coincide con días hábiles del procedimiento. | NO EJECUTADO |
| DAY-05 | P1 | Verificar plazo de subsanación de 48 horas hábiles. | Límite excluye periodos no hábiles según regla de negocio configurada. | NO EJECUTADO |
| TRACE-01 | P1 | Revisar trazabilidad luego de registrar y cambiar estado. | Eventos ordenados, con fecha, estado, actor y descripción. | BLOQUEADO |
| TRACE-02 | P1 | Intentar transición de estado no permitida. | Rechazo y trazabilidad sin evento falso. | BLOQUEADO |

### 4.4 Seguimiento, Cargo y Subsanación 48 h

| ID | Prioridad | Caso / pasos | Resultado esperado | Estado inicial |
|---|---|---|---|---|
| TRACK-01 | P1 | Consultar expediente autenticado desde seguimiento. | Mostrar estado y datos propios del ciudadano. | BLOQUEADO |
| CARGO-01 | P1 | Abrir vista de impresión del cargo. | Cargo legible con número, fecha, trámite y datos definidos. | BLOQUEADO |
| CARGO-02 | P1 | Escanear QR del cargo. | QR lleva a consulta segura del expediente correcto. | BLOQUEADO |
| SUB-01 | P1 | En Django Admin cambiar expediente a `OBSERVADO` usando la acción prevista. | Estado observado y plazo de subsanación asignado. | REVISIÓN ESTÁTICA |
| SUB-02 | P0 | Ciudadano propietario abre observación y adjunta subsanación. | Solo propietario autorizado puede responder. | BLOQUEADO |
| SUB-03 | P0 | Ciudadano distinto intenta responder la observación. | Operación denegada. | BLOQUEADO |
| SUB-04 | P1 | Enviar subsanación dentro de las 48 h hábiles. | Documentos anexados y transición a `SUBSANADO`. | BLOQUEADO |
| SUB-05 | P1 | Enviar subsanación fuera del plazo. | Aplicar regla de negocio definida y mostrar resultado inequívoco. | BLOQUEADO |
| SUB-06 | P1 | Revisar historial después de subsanar. | Trazabilidad conserva observación, respuesta y cambio de estado. | BLOQUEADO |

### 4.5 Staging y responsive

| ID | Prioridad | Caso / pasos | Resultado esperado | Estado inicial |
|---|---|---|---|---|
| STG-01 | P0 | Verificar health check y disponibilidad de API en Staging. | Servicio disponible y sin errores críticos. | BLOQUEADO |
| STG-02 | P0 | Repetir login, RBAC y aislamiento en Staging. | Mismo resultado seguro que en local. | BLOQUEADO |
| STG-03 | P1 | Completar trámite pagado y gratuito en Staging. | Ambos recorridos completados. | BLOQUEADO |
| STG-04 | P1 | Probar PDF válido, tipo no permitido y límite de tamaño. | Validaciones equivalentes a local. | BLOQUEADO |
| STG-05 | P1 | Probar cargo, QR y subsanación en Staging. | Flujo completo y persistencia correcta. | BLOQUEADO |
| MOB-01 | P1 | Recorrer flujo completo en viewport 390×844. | Sin scroll horizontal, controles visibles y utilizables. | BLOQUEADO |
| MOB-02 | P1 | Revisar wizard, selector de archivos, errores y confirmación en 390×844. | Textos legibles y controles operables. | BLOQUEADO |
| DESK-01 | P1 | Recorrer flujo completo en viewport 1440 px. | Layout estable, sin solapamientos ni errores visuales. | BLOQUEADO |

---

## 5. Datos y preparación de entorno

### Datos de prueba requeridos

- Ciudadano A y Ciudadano B, con identidades de prueba distintas.
- Usuario institucional con correo `@unsaac.edu.pe`.
- Usuarios con roles operador, evaluador y administrador.
- Trámite pagado: `PA51004007`.
- Trámite gratuito: `PA510077C8`.
- Expedientes aislados y reutilizables para pruebas de lectura, observación y subsanación.
- PDF válido de prueba, `.txt`, `.exe` renombrado a `.pdf`, PDF corrupto y archivo mayor a 15 MB.
- Calendario con fin de semana, feriado nacional y feriado local de Cusco.
- Clave de Consulta Rápida válida e inválida.

No usar datos personales reales ni credenciales de producción.

### Local

1. Levantar backend y frontend con sus variables `.env` locales.
2. Aplicar migraciones y cargar catálogo de prueba.
3. Confirmar `MEDIA_ROOT` temporal o aislado para la ejecución.
4. Preparar usuarios, roles y expedientes una vez existan los comandos/endpoints del módulo Auth.
5. Registrar versiones, commit y hora de ejecución.

### Staging

Antes de ejecutar, registrar URL de frontend, URL API, commit desplegado, estado de CI, cuentas de prueba y política de limpieza de datos. No realizar pruebas destructivas sobre expedientes reales.

---

## 6. Evidencias que deben adjuntarse

Guardar bajo `docs/qa/evidence/sprint-3/`:

- `execution-matrix.csv` o `.json`: ID, ambiente, resultado, fecha, responsable y observaciones.
- `auth-rbac/`: capturas y respuestas HTTP anonimizadas.
- `pdf-upload/`: evidencia de aceptación/rechazo y tamaño.
- `business-days/`: fechas de entrada, feriados considerados y fecha límite calculada.
- `cargo-subsanacion/`: cargo, QR, observación y estado final.
- `responsive/`: capturas 1440 px y 390×844.
- `staging/`: evidencia de ejecución en URL desplegada.
- `bugs/`: enlaces a issues `bug` y evidencia reproducible.

No guardar tokens, contraseñas, claves de consulta reales ni datos personales en las evidencias.

## 7. Defectos y severidad

Crear issue `bug` por cada defecto reproducible, incluyendo:

1. Título y ambiente.
2. Commit y versión.
3. Caso de prueba relacionado.
4. Pasos para reproducir.
5. Resultado esperado y observado.
6. Severidad P0/P1/P2.
7. Captura, respuesta HTTP o log anonimizado.
8. Issue/PR que corrige y evidencia de re-prueba.

Un defecto P0/P1 abierto impide declarar cumplido el criterio de aceptación.

## 8. Resultado de la revisión inicial

| Grupo | Casos definidos | Ejecutados funcionalmente en esta revisión | PASS | FAIL | Bloqueados / pendientes |
|---|---:|---:|---:|---:|---:|
| Auth/RBAC | 15 | 0 | 0 | 0 | 15 |
| Wizard/PDF | 10 | 0 | 0 | 0 | 10 |
| Días hábiles/trazabilidad | 7 | 0 | 0 | 0 | 7 |
| Seguimiento/cargo/subsanación | 9 | 0 | 0 | 0 | 9 |
| Staging/responsive transaccional | 8 | 0 | 0 | 0 | 8 |
| **Total** | **49** | **0** | **0** | **0** | **49** |

Este recuento refleja el estado de preparación tras la inspección de los ZIP; no afirma que los casos hayan fallado. Los días hábiles y parte de los modelos tienen implementación y pruebas unitarias existentes, pero deben ejecutarse y documentarse como parte de la campaña Sprint 3.

## 9. Bloqueantes para iniciar ejecución integral

1. Integrar el módulo Auth/JWT: registro, login, refresh, roles y permisos.
2. Implementar endpoints protegidos para expedientes, documentos, seguimiento y subsanación.
3. Implementar el wizard de cuatro pasos y las vistas ciudadanas de seguimiento/cargo/subsanación.
4. Incorporar validación robusta de PDF: contenido/firma, tipo permitido y máximo 15 MB, tanto en servidor como en cliente.
5. Proporcionar URL de Staging y cuentas de prueba por rol.
6. Confirmar reglas de negocio para expiración de las 48 h, feriados y consulta rápida.

**Veredicto preliminar:** el plan queda estructurado y hay una base de modelos y lógica de días hábiles en backend. Con los ZIP actuales no es posible certificar el ciclo ciudadano transaccional ni cumplir el 100% de P0/P1: faltan componentes de Auth/RBAC, API transaccional, wizard y despliegue Staging verificable.
