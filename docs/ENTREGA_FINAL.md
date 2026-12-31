# ENTREGA FINAL — TUPA Digital UNSAAC (v1.0.0)

**Proyecto:** Portal Digital del Texto Único de Procedimientos Administrativos (TUPA) — UNSAAC  
**Versión:** v1.0.0 (`main`/tag `v1.0.0`)  
**Fecha:** 2026-12-31  
**Integrantes:** Andy, Eduardo, Kaled

---

## 1. URLs

| Servicio | URL producción (vigente al desplegar) | URL local |
|---|---|---|
| Frontend (Portal) | **PENDIENTE DE CONFIRMAR** — `https://<frontend-produccion>.vercel.app` | `http://localhost:3000` |
| Backend API | **PENDIENTE DE CONFIRMAR** — `https://<backend-produccion>.onrender.com/api/v1/` | `http://localhost:8000/api/v1/` |
| Health check | `https://<backend-produccion>.onrender.com/api/v1/health/` | `http://localhost:8000/api/v1/health/` |
| Django Admin | **PENDIENTE DE CONFIRMAR** — `https://<backend-produccion>.onrender.com/admin/` | `http://localhost:8000/admin/` |

> **Nota de entrega:** las URLs reales de producción deben confirmarse tras el despliegue en Vercel/Render (ver `backend/docs/devops/produccion.md`). El release `v1.0.0` está tageado y CI en verde en ambos repos; el despliegue requiere credenciales de infraestructura.

## 2. Cuentas demo (seed)

Creadas por `python manage.py seed_demo_users` (idempotente). Fuente: `backend/api/management/commands/seed_demo_users.py`.

| Rol | Usuario (login) | Contraseña demo | Correo | Caso de prueba sugerido |
|---|---|---|---|---|
| CIUDADANO | `72938471` (DNI) | `Ciudadano2026!` | `m.quispe.m@gmail.com` | Login ciudadano → buscar trámite en catálogo → iniciar wizard 4 pasos → adjuntar PDFs → enviar solicitud → ver “Mis solicitudes”, timeline y cargo/QR → subsanar cuando haya observación. |
| OPERADOR | `operador_tupa` | `Operador2026!` | `c.delgado@unsaac.edu.pe` | Login personal → entrar a `/dashboard` → revisar bandeja de expedientes → registrar/gestionar trámites (según módulo disponible) → verificar consulta rápida pública. |
| EVALUADOR | `evaluador_tupa` | `Evaluador2026!` | `m.carrion@unsaac.edu.pe` | Login personal → revisar expediente asignado → calificar documentos/emitir dictamen (cuando el módulo esté habilitado) → verificar trazabilidad y subsanación. |
| ADMIN | `admin_tupa` | `AdminTupa2026!` | `admin.tupa@unsaac.edu.pe` | Login personal → `/admin/` Django Admin y módulos administrativos → gestionar catálogo/reportes/auditoría → validar RBAC (admin sí, ciudadano no). |

> Para sustentación: cambiar/rotar contraseñas en producción después de la demo (`seed_demo_users --reset-passwords` o Admin).

## 3. Arquitectura y stack

| Capa | Tecnología |
|---|---|
| Frontend | Next.js 16.1.6 (App Router), React 19, TypeScript 5, Tailwind CSS 4, pnpm |
| Backend | Django 6.0.1, Django REST Framework 3.16.1, SimpleJWT, Gunicorn, WhiteNoise |
| BD | PostgreSQL (producción) / SQLite (desarrollo) |
| Almacenamiento | MEDIA local (dev) / S3-compatible privado + URLs firmadas (prod) |
| Infra | Docker/Compose, GitHub Actions CI, Vercel (front), Render (back+DB) |

## 4. Mapa de funcionalidades vs. requisitos TUPA/compendio

| Requisito / funcionalidad | Estado | Evidencia (código/ruta) |
|---|---|---|
| Catálogo TUPA digital (115 procedimientos, 439 requisitos) | Implementado | `api/data/tupa_procedimientos.csv`, `tupa_requisitos.csv`; `import_tupa`; `/catalogo` y `/api/v1/catalogo/*` |
| 7 sedes/filiales (cobertura de sedes en datos) | Implementado en datos/modelo | Campo/relación de sedes en catálogo; filtros por sede en API/frontend |
| Búsqueda y filtros de trámites | Implementado | `/catalogo`, filtros por tipo/costo/sede/categoría, KPIs |
| Autenticación dual (ciudadano DNI / personal institucional) | Implementado | `/api/v1/auth/ciudadano/*`, `/api/v1/auth/personal/login/`, `/login` |
| RBAC (ciudadano/operador/evaluador/admin) | Implementado | `api/permissions.py`, roles en `PerfilUsuario`, rutas protegidas |
| Wizard virtual 4 pasos + adjuntos PDF | Implementado | `/catalogo/[codigo]/tramite`, `POST /api/v1/solicitudes/` (multipart) |
| Validación de adjuntos (PDF/formatos/tamaño/contenido) | Implementado | `api/solicitudes_archivos.py` |
| Cargo/constancia con QR/seguimiento | Implementado | UI de seguimiento/cargo; consulta por código/clave |
| Consulta rápida anónima por número + clave | Implementado | `POST /api/v1/solicitudes/consulta-rapida/`, widget en Home |
| Seguimiento de expediente y timeline | Implementado | `/solicitudes/[codigo]`, detalle API con trazabilidad |
| Subsanación de observaciones (48h hábiles) | Implementado | `/solicitudes/[codigo]/subsanar`, `POST .../subsanar/`, `business_days.py` |
| Días hábiles (feriados) | Implementado (carga feriados manual/admin) | `api/business_days.py`, modelo `Feriado`, Admin |
| Mesa de partes / calificación / dictamen / ZIP | Implementado (backend Sprint 4) | `api/calificacion_views.py`, endpoints `admin/expedientes/*` |
| Reportes/KPIs, auditoría, export CSV | Implementado (backend) | `api/admin_reportes_views.py`, `admin/reportes/*` |
| Gestión normativa catálogo (admin) | Implementado (backend) | `api/admin_catalogo_views.py` |
| Registro presencial / alertas / bandeja admin | Implementado (backend) | `api/admin_expedientes_views.py`, `admin_alertas.py` |
| Trazabilidad/auditoría | Implementado | `TrazabilidadExpediente`, auditoría admin |
| TUO Ley N.º 27444 (procedimiento administrativo) | Alineado como referencia normativa | reglas de plazo/subsanación/trazabilidad reflejadas en flujo |
| Despliegue cloud + CI/CD | CI verde + release v1.0.0; despliegue real pendiente | GitHub Actions, tags `v1.0.0`, `docs/devops/produccion.md` |

## 5. Guion de sustentación en vivo (10 minutos)

**Regla:** no improvisar; usar datos/cuentas demo precargadas. Si producción no está disponible, ejecutar en local con Docker (`docker compose up --build` en backend y frontend).

| Minuto | Responsable | Qué mostrar | Mensaje clave / evidencia |
|---:|---|---|---|
| 0:00–0:45 | Andy | Portada: problema (TUPA físico) y solución (TUPA Digital). Mostrar `/` | “Digitalizamos 115 procedimientos y 439 requisitos del compendio TUPA UNSAAC”. |
| 0:45–2:00 | Andy | Portal público `/catalogo`: buscar trámite, filtrar por sede/tipo, abrir detalle | Acceso ciudadano sin login, información clara (requisitos, costo, plazo, sede). |
| 2:00–4:00 | Kaled | Login ciudadano (`72938471`) → wizard 4 pasos en `/catalogo/[codigo]/tramite` → adjuntar PDFs → enviar | Flujo virtual completo; validación de adjuntos; expediente creado con cargo/QR. |
| 4:00–5:15 | Kaled | `/solicitudes` y `/solicitudes/[codigo]`: timeline, estado, descarga/cargo, consulta rápida anónima desde Home | Transparencia: ciudadano consulta por código+clave sin exponer datos sensibles. |
| 5:15–6:45 | Eduardo | Login evaluador/operador (`evaluador_tupa` / `operador_tupa`) → dashboard/bandeja → calificar/observar requisito → mostrar subsanación 48h | Control administrativo + subsanación con plazo hábil (Ley 27444 / regla 48h) y trazabilidad. |
| 6:45–7:45 | Eduardo | Ciudadano subsana (`/solicitudes/[codigo]/subsanar`) subiendo PDF corregido; evaluador verifica nueva versión | Cierra ciclo observación→subsanación→continuidad del expediente. |
| 7:45–8:45 | Andy | Ventanilla presencial / ticket 80mm (o módulo admin de registro presencial) y consulta rápida | Cobertura omnicanal: presencial + virtual; ticket/código para seguimiento. |
| 8:45–9:30 | Eduardo | Reportes/KPIs/auditoría + export CSV (Admin/endpoint) y mención RBAC | Gestión para decisiones: métricas y auditoría; acceso por rol. |
| 9:30–10:00 | Kaled | Cierre: arquitectura, CI verde, tag v1.0.0, seguridad (JWT, RBAC, MEDIA privado), despliegue cloud | “Release v1.0.0 listo; reproducible con Docker/README; producción segura con HTTPS, HSTS, CORS acotado y adjuntos privados”. |

### Plan B (si falla algo en vivo)

- Backend caído: mostrar `docker compose up --build`, health check 200.
- Frontend caído: `pnpm dev` / Docker y usar local.
- Sin internet/proveedor: demo local completa (SQLite/Postgres Docker).
- Datos faltantes: ejecutar `import_tupa` y `seed_demo_users`.

## 6. Reproducibilidad local (resumen)

Ver READMEs actualizados:
- `backend/README.md`
- `frontend/README.md`

Comando rápido (2 terminales):
```bash
# backend
cd backend && docker compose up --build
# frontend
cd frontend && docker compose up --build
```
