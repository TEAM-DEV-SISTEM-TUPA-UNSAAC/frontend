# TUPA Digital — Frontend (Portal Ciudadano y Backoffice)

Frontend del **Portal TUPA Digital UNSAAC** (Texto Único de Procedimientos Administrativos). Implementa portal público, autenticación dual, trámites virtuales, seguimiento/subsanación y vistas operativas para mesa de partes/evaluación.

## Stack

- **Next.js 16.5.3** (App Router) + **React 19.3** + **TypeScript 5**
- **Tailwind CSS 4** + CSS Modules
- **pnpm** (`packageManager: pnpm@12.15.0`, lockfile `pnpm-lock.yaml`)
- Node.js 24+ recomendado

## Arquitectura (producto)

```text
Ciudadano / Personal UNSAAC
        │
        ▼
Next.js (frontend)  ──HTTP/JSON + JWT──▶  Django 6.0.1 + DRF (backend)
  /catalogo, /login, /solicitudes,...        /api/v1/*
        │                                      │
        └── Vercel (prod)                       ├── PostgreSQL (prod)
                                               ├── WhiteNoise (static)
                                               └── S3/R2 o disco (MEDIA privado)
```

## Rutas principales (UI)

| Ruta | Acceso | Descripción |
|---|---|---|
| `/` | Público | Inicio + KPIs del catálogo + consulta rápida |
| `/catalogo` | Público | Buscador/filtros de procedimientos TUPA |
| `/catalogo/[codigo]` | Público | Detalle de trámite y requisitos |
| `/catalogo/[codigo]/tramite` | Ciudadano autenticado | Wizard 4 pasos (solicitud virtual, adjuntos PDF) |
| `/login` | Público | Login dual: ciudadano (DNI) / personal (`@unsaac.edu.pe`) |
| `/solicitudes` | Ciudadano autenticado | Bandeja “Mis solicitudes” |
| `/solicitudes/[codigo]` | Ciudadano/titular | Seguimiento, timeline, cargo/QR, documentos |
| `/solicitudes/[codigo]/subsanar` | Ciudadano titular | Subsanación de observaciones (48h hábiles) |
| `/dashboard` | Personal (operador/evaluador/admin) | Panel operativo (bandeja/gestión según rol) |
| `/ayuda` | Público | Ayuda |

## Requisitos

- Node.js 24 (compatible con Next.js 16)
- pnpm (`corepack enable`)
- Docker/Docker Compose (opcional)

## Instalación local

```bash
cd frontend
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env.local   # Windows: Copy-Item .env.example .env.local
```

## Variables de entorno

| Variable | Descripción | Ejemplo local |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | URL base API (cliente). **Debe incluir `/api/v1`** | `http://localhost:8000/api/v1` |
| `CATALOGO_API_INTERNAL_URL` | URL API usada por Next.js en servidor (SSR/fetch server-side). Útil en Docker/red interna | `http://backend:8000/api/v1` |

`.env.local` no se versiona; `.env.example` sí.

## Ejecución

```bash
pnpm dev      # http://localhost:3000
pnpm lint     # ESLint
pnpm build    # build producción
pnpm start    # sirve build (requiere pnpm build)
```

## Docker

```bash
docker compose up --build
# Frontend: http://localhost:3000 (hot reload, target dev)
```

Imagen producción:

```bash
docker build --target runner -t tupa-frontend .
docker run --rm -p 3000:3000 -e NEXT_PUBLIC_API_URL=https://<backend>/api/v1 tupa-frontend
```

## Integración con backend

- El frontend consume `/api/v1/*` (ver README del backend para endpoints).
- Auth: JWT (`Authorization: Bearer <access>`), refresh en `/api/v1/auth/refresh/`.
- CORS del backend debe permitir el origen del frontend (`CORS_ALLOWED_ORIGINS`/`CSRF_TRUSTED_ORIGINS`).

## Estructura

```text
frontend/
├── app/                 # App Router (rutas/páginas)
├── components/          # UI reutilizable (Auth, Navbar, Solicitudes, etc.)
├── context/             # AuthContext
├── lib/                 # api.ts, auth.ts, solicitudesApi.ts, helpers
├── types/               # contratos TS
├── public/
├── docs/                # QA y entrega
├── Dockerfile
├── docker-compose.yml
└── pnpm-lock.yaml
```

## QA / evidencia

- `docs/qa/sprint-2-test-plan.md` (Sprint 2)
- `docs/qa/sprint-3-test-plan.md` (Sprint 3)
- `docs/qa/sprint-4-final-qa.md` (Sprint 4, ejecución prod bloqueada sin URL/credenciales)
