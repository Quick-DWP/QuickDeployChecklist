# Backend

Backend API for QuickDeployChecklist.

## Stack

- Fastify
- Sequelize + PostgreSQL
- JWT auth (`@fastify/jwt`)
- Static SPA serving from `public/dist`

## Run

```bash
npm install
npm run start
```

Development mode:

```bash
npm run dev
```

## Config

- Main file: `config.json`
- Example file: `config.example.json`

Key sections:

- `app.port`: backend port
- `database`: PostgreSQL connection and sync/seed behavior
- `auth.jwt_secret`: app JWT signing secret
- `auth.providers.azure_ad`: enable/disable Azure provider
- `auth.azure_ad`: Azure tenant/client config

## API Notes

- Health: `GET /api/health`
- Auth:
  - `GET /api/auth/providers`
  - `GET /api/auth/mock-users`
  - `POST /api/auth/mock-login`
  - `POST /api/auth/azure-login`
  - `GET /api/auth/me`

## Auth Behavior

- Mock and Azure AD can run together.
- Azure login is allowed only when token email matches an existing user in DB.
- Email comparison is case-insensitive.

## SPA Serving

- Frontend build output is served from `Backend/public/dist`.
- Non-API routes fallback to SPA `index.html`.
