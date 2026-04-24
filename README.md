# QuickDeployChecklist

QuickDeployChecklist is an internal deployment-gate workflow app for software teams.

It combines:

- A Fastify + PostgreSQL backend API
- A React + Vite frontend UI
- Role-based workflow for Dev, SA, Tech Lead, and PM
- Dual authentication providers: mock user login and Azure AD

## Project Structure

```text
Backend/   Fastify API, auth, DB models, seeds, and SPA static serving
Frontend/  React application source and runtime config files
```

## Core Workflow

1. Dev (or Tech Lead) creates a deploy request.
2. SA performs checklist review.
3. Tech Lead approves or rejects.
4. PM approves or rejects.
5. Dev deploys and updates status.
6. SA re-checks deployment status.

Reject behavior:

- Tech Lead reject or PM reject sends request to `Rejected`.
- Dev (or Tech Lead) can resubmit rejected request back to `SA Review`.

## Workflow Status Model

Current statuses:

- `Draft`
- `SA Review`
- `Tech Lead Review`
- `PM Review`
- `Dev Deploy`
- `SA Recheck`
- `Completed`
- `Rejected`

Typical transition path:

- `SA Review` -> `Tech Lead Review` -> `PM Review` -> `Dev Deploy` -> `SA Recheck` -> `Completed`

## Authentication

Both auth methods are supported:

- Mock login (for development/testing)
- Azure AD OAuth (Microsoft Entra ID)

Azure access rule:

- Azure sign-in is accepted only if the Azure email already exists in local `users` table.
- Email matching is case-insensitive.

## Prerequisites

- Node.js 20+
- PostgreSQL (or existing DB connection)

## Backend Setup

1. Go to backend folder.

```bash
cd Backend
```

2. Install dependencies.

```bash
npm install
```

3. Configure `Backend/config.json`.

- Database connection (`database.connection`)
- JWT secret (`auth.jwt_secret`)
- Azure settings when needed (`auth.azure_ad`)
- Optional Power Automate webhook URL (`integrations.sa_approval_flow_url`)

4. Start backend.

```bash
npm run start
```

Backend default endpoint:

- `http://localhost:9001/api/health`

Useful backend command:

```bash
npm run db:reset-seed -- --count=32
```

This resets deploy request data and reseeds realistic mock transactions.

## Frontend Setup

1. Go to frontend folder.

```bash
cd Frontend
```

2. Install dependencies.

```bash
npm install
```

3. Configure runtime file `Frontend/public/config.json`.

- `api.base_url`
- `auth.azure_ad.enabled`
- `auth.azure_ad.tenant_id`
- `auth.azure_ad.client_id`

4. Build frontend (output goes to backend static folder).

```bash
npm run build
```

This writes build output to:

- `Backend/public/dist`

## Workflow Action API

Backend transition endpoint:

- `PATCH /api/deploy-requests/:id/workflow-action`

Supported actions:

- `tech_lead_approve`
- `tech_lead_reject`
- `pm_approve`
- `pm_reject`
- `dev_deploy_submit`
- `sa_recheck_submit`
- `dev_resubmit`

Notes:

- Endpoint enforces both role and current-status guards.
- SA checklist submit also triggers a non-blocking webhook payload to Power Automate.

## Azure AD Configuration Checklist

In Microsoft Entra App Registration:

1. Platform type: Single-page application
2. Add redirect URIs used by this app:
	- `https://appdeploychecklist.oteatquick.work`
	- `http://localhost:9001` (local backend-served SPA)
3. Keep implicit grant checkboxes off
4. Copy Application (client) ID and set it in backend/frontend config

## Roles

- Dev: create and maintain request details
- SA: perform SA checklist review
- Tech Lead: review/approve or reject; can also create requests
- PM: review/approve or reject

Additional role behavior:

- Request tab is read-only for non-requesters on existing requests.
- SA assignee can be selected from `SA`, `Tech Lead`, or `PM`.
- Only assigned SA actor can submit SA checklist / SA recheck actions.

## Notes

- Frontend is served by backend in deployed mode.
- Non-API routes fallback to SPA entrypoint.
- Runtime frontend config comes from JSON files, not `.env`.
- Request List includes `Requested By` and `SA` as `ID | Name` display when available.
- Request search includes request name, module, requester, and SA fields.

## Security Recommendations

- Rotate Azure client secret if it was shared during testing.
- Prefer environment variable `AZURE_AD_CLIENT_SECRET` for production.
- Avoid committing real secrets into repository files.
