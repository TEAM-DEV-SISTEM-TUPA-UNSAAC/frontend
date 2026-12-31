# TUPA UNSAAC - Frontend

Frontend del Portal TUPA de la UNSAAC construido con Next.js (App Router), React, TypeScript y Tailwind CSS. La gestión de paquetes se estandariza con **pnpm** y el lockfile `pnpm-lock.yaml`.

## Requisitos

- Node.js 24 (compatible con Next.js 16)
- pnpm 12 (`corepack enable` habilita la versión declarada en `package.json`)
- Docker y Docker Compose (opcional)

## Instalación local

```bash
cd frontend

corepack enable
pnpm install --frozen-lockfile
```

## Variables de entorno

Copia la plantilla:

```bash
# Windows (PowerShell)
Copy-Item .env.example .env.local

# Linux / macOS
cp .env.example .env.local
```

| Variable | Descripción | Valor por defecto |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | URL base de la API del backend | `http://localhost:8000/api/v1` |
| `CATALOGO_API_INTERNAL_URL` | URL que usa Next.js desde el servidor cuando Django está en otra red o contenedor | El valor de `NEXT_PUBLIC_API_URL` |

`.env.local` no se versiona; `.env.example` sí se versiona como documentación.

## Scripts

```bash
# Servidor de desarrollo en http://localhost:3000
pnpm dev

# Verificación de lint
pnpm lint

# Build de producción
pnpm build

# Servidor de producción (requiere build previo)
pnpm start
```

## Docker

```bash
docker compose up --build
```

El `Dockerfile` define etapas `dev`, `builder` y `runner`. El `docker-compose.yml` usa la etapa `dev` con recarga en caliente en `http://localhost:3000`; para una imagen de producción:

```bash
docker build --target runner -t tupa-frontend .
docker run --rm -p 3000:3000 tupa-frontend
```

## Estructura

```text
frontend/
├── app/                  # App Router de Next.js (layout, page, estilos globales)
├── public/               # Recursos estáticos
├── .env.example
├── Dockerfile
├── docker-compose.yml
├── next.config.ts
├── package.json
├── pnpm-lock.yaml
└── tsconfig.json
```
