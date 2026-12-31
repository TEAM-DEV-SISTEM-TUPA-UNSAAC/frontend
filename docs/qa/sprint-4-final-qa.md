# QA E2E Sprint 4 — Ciclo completo (Producción) v1.0.0

**Issue:** #49 `[QA] Plan y ejecución QA E2E del ciclo completo (Ciudadano ↔ Mesa de Partes ↔ Evaluador) en Producción`  
**Fecha:** 2026-12-31  
**Ejecutor:** agente automatizado (sesión local)  
**Release objetivo:** `v1.0.0` (backend `d102968`, frontend `22850ee`)

## 1. Alcance

Validar en **Producción** los 6 flujos críticos del ciclo completo (roles, RBAC, cargos/tickets, móvil 390px) y registrar evidencia.

## 2. Ambiente / evidencia de referencia

| Item | Valor observado |
|---|---|
| Frontend `main`/`dev` | `22850ee6764681e7e135823b89709c73f1ad7704` (tag `v1.0.0`) |
| Backend `main`/`dev` | `d102968ca43e101b7b2aec0e79f7b2b9aaa8a4ca` (tag `v1.0.0`) |
| CI frontend (main/dev, SHA 22850ee) | SUCCESS — runs 52905011238 / 52905066441 |
| CI backend (main/dev, SHA d102968) | SUCCESS — runs 52904732870 / 52905062609 |
| URL Producción frontend | **NO PROPORCIONADA** (pendiente despliegue real Render/Vercel) |
| URL Producción backend | **NO PROPORCIONADA** (`/api/v1/health/` no verificable en prod real) |
| Credenciales/cuentas de prueba en Producción | **NO PROPORCIONADAS** |

> No se marca PASS sin ejecución real en Producción. Este documento registra preparación, inspección estática y bloqueo de ejecución.

## 3. Precheck de despliegue (P0)

| ID | Paso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| PRE-01 | `GET https://<backend-prod>/api/v1/health/` | 200 `{"status":"ok"}` por HTTPS | BLOQUEADO | URL prod no disponible en entorno |
| PRE-02 | Frontend prod carga y apunta a API prod | Sin CORS, login visible | BLOQUEADO | URL prod no disponible |
| PRE-03 | Confirmar release desplegado = v1.0.0 | SHA/tag coincide | BLOQUEADO (despliegue no ejecutado) | Tags existen en GitHub; deploy real pendiente |

## 4. Flujos E2E críticos

### Flujo 1 — Virtual completo (Aprobación)
**Ruta:** Ciudadano Wizard 4 pasos (pago + PDFs) → descarga Cargo QR → Operador/Evaluador revisa en Visor Split-Screen, `Marcar Todos Conformes` y `Aprobar` → Ciudadano ve `Aprobado` y timeline Etapa 5.

| ID | Paso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| F1-01 | Login ciudadano | Sesión activa | BLOQUEADO | Sin prod/credenciales |
| F1-02 | Completar wizard 4 pasos con pago y PDFs | Expediente creado, cargo QR descargable | BLOQUEADO | No ejecutado en prod |
| F1-03 | Operador/Evaluador aprueba en visor split-screen | Estado aprobado, trazabilidad actualizada | BLOQUEADO | Funcionalidad de visor split-screen/aprobación no presente en `main` v1.0.0 (solo bandeja/seguimiento básicos) |
| F1-04 | Ciudadano ve aprobado + timeline Etapa 5 | Estado/timeline coherente | BLOQUEADO | No ejecutado en prod |

### Flujo 2 — Observación y Subsanación 48h
**Ruta:** Evaluador observa 1 requisito → Ciudadano ve alerta + temporizador → sube PDF corregido → Evaluador verifica `v2`, aprueba y descarga ZIP foliado.

| ID | Paso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| F2-01 | Evaluador marca requisito observado | Estado OBSERVADO, plazo 48h | BLOQUEADO | Sin prod/rol evaluador en prod |
| F2-02 | Ciudadano ve alerta/temporizador en `/solicitudes` y `/subsanar` | Contador visible, bloqueo al vencer | BLOQUEADO | No ejecutado en prod |
| F2-03 | Ciudadano sube PDF corregido | Versión nueva registrada (v2) | BLOQUEADO | No ejecutado en prod |
| F2-04 | Evaluador aprueba y descarga ZIP foliado | ZIP descarga, folios correctos | BLOQUEADO | Endpoint/UX ZIP foliado no verificado en prod; requiere ejecución real |

### Flujo 3 — Presencial + Consulta Rápida
**Ruta:** Operador registra trámite presencial en `/dashboard/presencial` → imprime Ticket 80mm → ciudadano anónimo consulta por código/clave en Home.

| ID | Paso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| F3-01 | Operador registra trámite presencial | Expediente creado | BLOQUEADO | Ruta `/dashboard/presencial` no existe en frontend `main` v1.0.0 (`app/dashboard` solo contiene `page.tsx`, `DashboardProtegido.tsx`, `dashboard.module.css`) |
| F3-02 | Imprime ticket 80mm | Ticket legible con código/clave | BLOQUEADO | Depende de F3-01 |
| F3-03 | Consulta rápida anónima en Home | Estado visible sin login, sin filtrar datos | BLOQUEADO | No ejecutado en prod |

### Flujo 4 — Alertas de Silencio Positivo
| ID | Paso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| F4-01 | Expediente con silencio positivo >90% plazo | Banner alerta crítica + modal | BLOQUEADO | Requiere datos/tiempo controlado en prod; funcionalidad no validada en despliegue real |

### Flujo 5 — Gestión Normativa y Reportes
| ID | Paso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| F5-01 | ADMIN edita procedimiento en Drawer `/dashboard/catalogo` | Cambio reflejado en `/catalogo` | BLOQUEADO | `/dashboard/catalogo` no existe en frontend `main` v1.0.0 |
| F5-02 | ADMIN consulta KPIs/auditoría en `/dashboard/reportes` y exporta CSV | KPIs visibles; CSV abre en Excel | BLOQUEADO | `/dashboard/reportes` no existe en frontend `main` v1.0.0 |

### Flujo 6 — Seguridad RBAC y Mobile
| ID | Paso | Esperado | Resultado | Evidencia |
|---|---|---|---|---|
| F6-01 | Ciudadano autenticado entra a `/dashboard` | 403/redirect según política, sin fuga de datos | BLOQUEADO | No ejecutado en prod |
| F6-02 | Ciudadano llama `/api/v1/admin/*` | 403 | BLOQUEADO | No ejecutado en prod |
| F6-03 | Operador intenta escritura de catálogo | 403 | BLOQUEADO | No ejecutado en prod |
| F6-04 | Recorrido mobile 390×844 | Sin overflow/controles tapables | BLOQUEADO | No ejecutado en prod |
| F6-05 | Recorrido desktop 1440×900 | Sin regresiones layout | BLOQUEADO | No ejecutado en prod |

## 5. Resumen

| Flujo | Estado | P0/P1 abiertos |
|---|---|---|
| 1. Virtual completo (Aprobación) | BLOQUEADO | N/A (no ejecutado) |
| 2. Observación/Subsanación 48h | BLOQUEADO | N/A |
| 3. Presencial + Consulta rápida | BLOQUEADO | N/A |
| 4. Silencio positivo | BLOQUEADO | N/A |
| 5. Gestión normativa y reportes | BLOQUEADO | N/A |
| 6. RBAC + Mobile | BLOQUEADO | N/A |

**Resultado:** No se puede emitir visto bueno de release v1.0.0 para estos 6 flujos E2E en Producción.

## 6. Defectos / bloqueantes

| ID | Severidad | Tipo | Detalle |
|---|---|---|---|
| B-01 | P0 | Ambiente | No hay URL de Producción frontend/backend ni credenciales de prueba proporcionadas. |
| B-02 | P0 | Despliegue | v1.0.0 está tageado en GitHub pero no hay evidencia de despliegue real en Render/Vercel/PostgreSQL/S3. |
| B-03 | P1 | Alcance funcional | Rutas requeridas por flujos 3/5 (`/dashboard/presencial`, `/dashboard/catalogo`, `/dashboard/reportes`) no existen en `frontend/main` v1.0.0; hay ramas remotas (`front_registro_manual_presencial_dashboard`, `front_gestion_del_catalaogo_TUPA`) no integradas. |
| B-04 | P1 | Dependencia | Issue referencia dependencia S4-11 (`backend#37`); backend actual en main no expone evidencia de módulos admin/reportes/presencial completos para estos flujos. |

## 7. Evidencia a adjuntar cuando exista Producción

Guardar en `docs/qa/evidence/sprint-4/`:
- capturas 1440×900 y 390×844 por flujo;
- PDFs/ZIP/ticket/cargo generados;
- respuestas HTTP (anonimizadas) para RBAC 403;
- CSV exportado y captura de apertura en Excel;
- URL, fecha/hora, SHA desplegado y usuario de prueba (sin secretos).

## 8. Criterio de cierre

Marcar PASS solo tras ejecutar en Producción con evidencia adjunta y 0 bugs P0/P1 abiertos en los 6 flujos.
