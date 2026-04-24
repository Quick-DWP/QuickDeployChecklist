# AI Carry-On

## File Purpose

- This is the AI live reference file for current project state.
- Keep only brief and latest details here.
- Do not store long history here.

## How To Use AI_CarryOn And AI_ChangeLog

- Read this file first before planning or coding.
- Update this file with the latest concise project snapshot.
- Write detailed progress history to AI_ChangeLog.md.
- If there is a conflict, the latest confirmed note in this file is the active direction.

## Latest Project Snapshot

- Project name: AppDeployChecklist.
- Domain: internal software team process management.
- Purpose: track and checklist readiness when developers prepare a solution for UAT or production go-live.
- Architecture: separated Backend and Frontend projects in the same workspace.
- Backend stack: Fastify (Node.js) template with PostgreSQL via Sequelize.
- Frontend stack: Vite + React + TypeScript.
- Team note: TypeScript guidance should be beginner-friendly during implementation.

## Latest Requirements Summary

- The system should support a staged approval process before deployment readiness is confirmed.
- Approval flow includes:
	- SA/Tester testing approval
	- Tech Lead approval
	- PM approval
- Core use case: ensure deployment gates are visible, traceable, and complete.
- Initial technical direction:
	- Backend should focus on API endpoints (no server-rendered page routes).
	- Frontend should own the UI and consume backend APIs.

### Confirmed Workflow (From Diagram)

1. Dev creates request and submits.
2. SA provides details/clarification and submits.
3. Tech Lead reviews:
	- Reject: return to Dev for revise request (full loop).
	- Approve: proceed to PM review.
4. PM reviews:
	- Reject: return to Dev for revise request (full loop).
	- Approve: proceed to deployment.
5. Dev deploys and updates status, then submits.
6. SA re-checks deployment/update status, then submits.
7. End.

### Confirmed Rules

- There are two formal approval gates: Tech Lead and PM.
- Any reject action returns the request to Dev (full rework loop).
- Post-deployment status update and SA re-check are required before completion.
- Every Submit / Approve / Reject action must notify the next responsible role.

### Confirmed DB Design (From Sheet)

- Primary table: Deploy Request.
- Primary key: `ID` (auto-running number).
- Core fields:
	- Name, System, Module, Environment, Version No, Deployment Type, Description.
	- Change Impact (multi-select: Code / DB / Report / Integration).
	- Is DB Changed (yes/no).
	- Risk Level (Low / Med / High).
	- Rollback Plan (required multiline text).
	- Status (Draft / SA Review / Tech Lead Review / PM Review / Dev Deploy / SA Recheck / Completed / Rejected).
- Pre-deploy validation checks (yes/no):
	- DB default handled (required when Is DB Changed = Yes).
	- Old data compatible.
	- Logic impact.
	- Has fallback logic.
	- Report tested old data.
	- Test new data.
	- Test old data.
	- Regression tested.
- SA recheck fields (yes/no):
	- SA-Is DB Changed, SA-Old Data Compatible, SA-Logic Impact, SA-Has Fallback Logic.
	- SA-Report Tested Old Data, SA-Test New Data, SA-Test Old Data, SA-Regression Tested.
- Audit/ownership fields:
	- Requested By, Requested Date.
	- SA Review By, SA Review Date.
	- Lead Tech Approve By, Lead Tech Approve Date.
	- Approved By (PM), Approved Date.
- User table:
	- ID (text PK, example employee code), Name, Email, Role.
	- Role choices: Dev / SA / Tech Lead / PM.

## Latest Decisions

- Keep readme.md blank for now; finalize after requirements discussion.
- Keep Backend PostgreSQL integration and DB plugin as base.
- Remove or disable Backend template page/view serving to avoid overlap with Frontend app.
- Keep backend health endpoint pattern but rename template-specific service text later.
- Use provided Deploy Request + User sheet as MVP baseline data model.
- Implement initial Sequelize models in backend template: `DeployRequests` and `Users`.
- Backend PostgreSQL connection port confirmed as 54322 in local config.
- Frontend short-form UI implemented in React + TypeScript with Tailwind pipeline.
- Y/N controls use role-friendly colors: Y = blue, N = red.
- Frontend submit now persists data through backend APIs into PostgreSQL.
- Backend CORS enabled for frontend API calls in local dev.
- Section 4 Testing now requires at least one option selected (frontend + backend validation).
- Y/N defaults for new form are set to `N`.
- History tab is request-specific (uses current Request ID), not a global request list.
- Audit log tracking added for request changes (`created`, `sa_checklist_submitted`) with actor and status transition.
- Frontend now uses router-based pages: `/form` and `/requests`.
- Dedicated Request List page implemented (search/filter/refresh + open selected request history in form page).
- Employees seed implemented (9 records) with startup auto-seed when `users` table is empty.
- `users.search_name` column added with startup schema-safe check for environments where alter sync is disabled.
- Navigation flow updated to list-first: user lands on Request List, then chooses New Request or Select Request to open Form page.
- Form and Request List are now separated pages with routed query-driven prefill.
- Mock auth now uses backend-issued JWT access token; API groups are protected with auth preHandler hook.
- Frontend auth flow now includes `/login` route, protected route guards for `/requests` and `/form`, and bearer-token API calls.
- Login page UI is polished (clearer hierarchy, provider badge, improved user preview card, and better button states).
- Authenticated screens now use a shared top navbar with Request List navigation, user badge, and Logout action.
- New Request action moved from top navbar into Request List panel header to reduce top-bar crowding.
- Login dropdown is custom-styled and account detail panel now uses labeled rows for easier reading.
- Logout is available from all authenticated screens through the shared top navbar.
- Employee seed now uses the confirmed 9-user roster (real emails + role mapping) and supports force-sync mode.
- Local config enables `database.seed.force_users_sync=true` to keep users table aligned with seed on startup.
- Role-based authorization is enforced in backend and reflected in frontend UI modes/actions.
- Tech Lead now has same create-request capability as Dev.
- Dev can see SA Checklist tab in form but cannot edit/submit SA checklist.
- Request tab is read-only for non-requester users on existing requests.
- Requester can assign SA actor from roles `SA`, `Tech Lead`, `PM` (for cases without dedicated SA).
- SA checklist submission is allowed for roles `SA`/`Tech Lead`/`PM`, but only the assigned SA actor can submit.
- UI text contrast was increased globally; disabled field text now stays dark and readable.
- Frontend production build output now targets `Backend/public/dist`, and Fastify serves SPA assets from that folder.
- Backend no longer serves template landing HTML; non-API paths now fallback to SPA `index.html`.
- Vite dev host allowlist is now explicit for domain `appdeploychecklist.oteatquick.work` (plus localhost loopback).
- Frontend API calls now use centralized config (`Frontend/src/config.ts`) with `VITE_API_BASE_URL` override; default is same-origin `/api` to avoid localhost call failures on deployed domain.
- Frontend now follows backend-like runtime config style using JSON files only: load `Frontend/public/config.json` first, fallback to `Frontend/public/config.example.json`.
- SA Checklist UI is now integrated into Section 3 (Critical Check) and Section 4 (Testing): SA no longer uses a separate section; instead it reviews the same rows with inline SA Pass/Fail results.
- In SA review mode, Dev side is shown as Y/N while SA chooses Pass/Fail manually for every row (no auto-default pass).
- SA Testing rows now require explicit SA Pass/Fail decision for each row before SA submit.
- Request form defaults were reduced: Request Name and SA assignee no longer auto-filled for new requests.
- SA tab is hidden for unsaved requests and appears only after request is saved (has valid Request ID).
- Form tabs now auto-share width by visible count (2 tabs = 50/50, 3 tabs = 33/33/33).
- SA footer picker now uses searchable combobox interaction (same style as login picker).
- Create request now requires both Request Name and SA assignee in frontend and backend validation.
- Environment/Type chip palette was tuned to pale unselected + color-pop selected with clearer selected emphasis.
- Request List toolbar refresh action is now icon-only (with tooltip/aria label) instead of text button.
- Browser window title is now `QuickDeployChecklist`.
- SA can now see the Request tab as read-only; SA Checklist tab still appears only after request is saved.
- Backend SA checklist API now enforces explicit Pass/Fail decision for all Section 4 SA testing rows (not partial submit).
- Azure AD OAuth is now implemented as an additional auth provider alongside mock login (dual-provider mode).
- Frontend login shows Microsoft button only when runtime config has Azure enabled + tenant_id + client_id.
- Azure callback now uses redirect flow handled in app bootstrap (`main.tsx`) to exchange Azure `idToken` with backend and create app JWT session.
- Backend Azure login validates Microsoft ID token signature/issuer/audience and authorizes only users whose email exists in DB.
- Azure email matching is case-insensitive via lowercase comparison (`lower(db_email) == lower(azure_email)`).
- SPA redirect URIs in Entra for current deployment include root URL and local `http://localhost:9001` (redirect flow; no popup callback page required).
- Project cleanup pass completed: removed template seed (`seed_dev_1.js`), removed stale frontend local `dist`, removed workspace local history artifacts, and refreshed backend/frontend docs.
- Root documentation is now `README.md` at workspace root.
- Backend now includes a one-command DB reset + reseed script (`npm run db:reset-seed`) and realistic mock transaction seeding for deploy requests + audits.
- Environment/Type chip styling was tuned again for stronger selected-state contrast and more muted non-selected chips.
- Request List now displays `Requested By` as `ID | Name` when name is available.
- Request List page layout was widened so table rows fit more content before truncation/scroll.
- Deploy request actor fields are now real FK-backed relations to `users` (`requested_by`, `sa_review_by`, `lead_tech_approve_by`, `approved_by`) and audit actor/request FKs are enforced.
- DB startup now ensures FK constraints idempotently in PostgreSQL for deploy request and audit relations.
- Employee seed emails are normalized to lowercase (seed data + runtime normalization) to prevent case-related misses.
- Request List search now includes SA fields as well (`sa_review_by` ID and SA name-matched user IDs).
- Request List now includes an `SA` column rendered as `ID | Name` when name is available.
- SA checklist submit now sends a non-blocking webhook payload to Power Automate for approval orchestration handoff.
- Workflow status model is now aligned to the diagram and enforced in backend transitions.
- Request creation now starts at `SA Review`; SA checklist submit moves to `Tech Lead Review`.
- Backend now supports role-guarded workflow transition endpoint: `PATCH /api/deploy-requests/:id/workflow-action`.
- Supported workflow actions: `tech_lead_approve`, `tech_lead_reject`, `pm_approve`, `pm_reject`, `dev_deploy_submit`, `sa_recheck_submit`, `dev_resubmit`.
- Form page now shows request status in Basic Info and as a color-coded top banner popout.
- Non-requester read-only notice on Request tab now uses info styling (blue), not error styling (red).
- SA combobox in request form now supports explicit clear selection and auto-clear on retype.
- Login employee combobox now supports explicit clear selection and auto-clear on retype.
- Approval callback API for Tech Lead/PM feedback is available and currently skips role-match validation by default for testing (`approval_callback_skip_role_validation=true`).
- Approval callback API now supports temporary status-gate bypass for testing (`approval_callback_skip_status_validation=true`) while still mapping approver email to internal user and writing audit logs.
- Dev and SA tabs now support split actions: Save Draft keeps current status; Submit moves to next workflow stage.
- Dev deploy stage now uses dedicated submit action (`Deployed`) to move `Dev Deploy` -> `SA Recheck`.
- SA recheck stage now uses dedicated submit action (`SA Rechecked`) to move `SA Recheck` -> `Completed`.
- On Request tab, action buttons are hidden once status is `SA Recheck` or `Completed`.
- Status badge colors are now differentiated per stage (SA Review / Tech Lead Review / PM Review / Dev Deploy / SA Recheck / Completed / Rejected + legacy statuses).
- Approval callback action parsing now accepts schema variants (`action`, `approvalAction`, `responseAction`, `outcome`, `approvalOutcome`, `result`, nested `response.*`) and normalizes values like Approved/Rejected/Accept/Decline.
- Deploy request audit table now stores richer action-log fields: `requested_at`, `completed_at`, `assigned_to`, `action_status`, `comment`, `description`.
- Backend startup now auto-adds missing audit columns (schema-safe) because `sync.alter` remains disabled.
- History tab now renders audit entries as a table-style action log (Requested At / Action By / Assigned To / Actions-Status / Completed At / Comment / Description).
- Audit `description` is now always populated by code when payload text is missing (especially for approval callbacks and workflow actions).
- After Dev submits to SA (`SA Review`), Request tab editing/saving is locked; requester can use pull-back action to return to `Draft` and edit again.
- New workflow action `dev_pullback_to_draft` is available (requester/Tech Lead/Admin) for `SA Review` -> `Draft` recall.
- Rollback Plan is now required on submit in both frontend and backend validation.
- SA submit approval webhook payload now includes Tech Lead + PM lookup result from DB with their emails.
- SA submit approval webhook payload now includes form deep links (`review_links`) so approvers can open request details directly.
- Hardcoded admin email override is active for `ratnarit@quick-transformation.com` and `kavee@quick-transformation.com`.
- Admin setup module is available with navbar entry + page + backend APIs to edit users and force-set request statuses.
- SA checklist actions are now locked after SA handoff stage (`Tech Lead Review` onward) so SA cannot resubmit/send approval repeatedly.
- SA role now auto-opens the SA tab when opening a request form, but only once per request so SA can still manually switch to Request tab.
- Request List table layout was compacted and widened to reduce horizontal scrolling (smaller cells, fixed column widths, shorter date format).
- Approval callback now supports Power Automate response envelope fields (`responses[]`, `outcome`, `completionDate`, `responseSummary`) and fallback requestId extraction from callback text (`details`/`title`) when direct ID is missing.
- Tech Lead approve callback now auto-dispatches a follow-up PM approval request to the same Power Automate flow.
- PM follow-up dispatch loop is prevented by strict transition guard: send PM request only when callback transition is exactly `Tech Lead Review` -> `PM Review`.
- Request Form page copy is now bilingual (English + Thai) across checklist sections, major labels, and footer action buttons.

## Current Open Questions

- What are the exact checklist items for each stage?
- Are approvals sequential only, or can some be parallel?
- Who can create, edit, approve, and reopen checklist items?
- Do we need audit logs, timestamps, and comment history for approvals?
- Are UAT and production workflows identical or different?
- Should Tech Lead/PM workflow actions also be exposed as UI buttons, or remain callback/API-driven only?
- Should we keep template logging tables as-is or replace with checklist domain tables only?
- Should Change Impact be stored as enum array, JSON array, or normalized child table?
- Should SA recheck fields remain duplicated columns or be modeled as stage-based checklist items?
- Should Power Automate callback responses (approve/reject) be mapped directly into `workflow-action` endpoint or via a dedicated callback route?
- When testing is complete, should approval callback role validation be re-enabled (`approval_callback_skip_role_validation=false`) in all environments?
- When testing is complete, should approval callback status validation be re-enabled (`approval_callback_skip_status_validation=false`) in all environments?

## Current Next Steps

- Add role-specific workflow action buttons in UI for Tech Lead / PM transitions.
- Keep Dev/SA stage-action UX aligned with business labels and add optional confirmation prompts before irreversible submit transitions.
- Re-enable strict role validation for approval callback route after integration testing sign-off.
- Re-enable strict status validation for approval callback route after integration testing sign-off.
- Expand audit log action naming/detail for workflow transitions (optional richer action taxonomy beyond `updated`).
- Rotate Azure client secret and migrate runtime to environment-variable-only secret management (`AZURE_AD_CLIENT_SECRET`) for safer operations.
- Add login audit coverage for provider-level auth success/failure events (`mock-user-db` vs `azure-ad`).

## Last Updated

- Date: 2026-04-09
- Note: JWT-based mock auth is integrated with protected APIs and frontend route guards, and is structured for future Azure AD provider swap.
- Note: Role authorization rules, SA assignee flexibility (SA/Tech Lead/PM), requester edit locks, and higher-contrast UI readability updates are implemented and verified.
- Note: SPA deployment wiring is active: frontend builds to `Backend/public/dist`, Fastify serves SPA fallback for all non-API routes, and Vite allowed host is pinned to `appdeploychecklist.oteatquick.work`.
- Note: Request creation now enforces `Request Name` and `SA` required end-to-end; backend no longer accepts untitled/fallback name.
- Note: API/UI/DB sync was rechecked with live smoke tests; backend on port 9001 was restarted after enforcing full SA testing decision validation.
- Note: Azure AD OAuth login is now live as a second provider; Microsoft redirect sign-in returns to app, backend verifies token, and access is granted only when Azure email matches an existing DB user (case-insensitive).
- Note: Mock-data tooling is now available for demos: `npm run db:reset-seed -- --count=<n>` resets request data and populates realistic transaction-like records.
- Note: Actor fields are now enforced by DB foreign keys and seeded user emails are lowercase-normalized for consistent matching.
- Note: Workflow status is now diagram-aligned in code, including role-guarded transition API and SA-to-flow webhook handoff.
- Note: Form/list/login UX polish added for operability: status popout, info-style read-only notice, and clearable comboboxes.
- Note: Approval callback APIs for Tech Lead/PM are active, with testing toggles currently allowing role/status gate bypass until integration sign-off.
- Note: Dev and SA form stages now support explicit draft vs submit behavior, including dedicated `Deployed` and `SA Rechecked` actions for final workflow steps.
- Note: Audit logging is expanded to business-style action logs, including richer columns in DB and table-format rendering in History view.
- Note: Approval callback audit descriptions are now auto-generated with action context and transition details when external payload descriptions are missing.
- Note: Approval webhook now provides direct form URLs for Tech Lead/PM notifications and includes receiver emails from DB role lookup.
- Note: Admin role is now supported as hardcoded email override and has dedicated Admin Setup tools for user maintenance and transaction-status overrides.
- Note: SA tab now prevents duplicate post-submit actions and keeps manual tab navigation flexibility with one-time auto-open behavior.
- Note: Approval callback parsing now aligns to current Automate payload envelope and records enriched callback metadata in audit changes.
- Note: Tech Lead approval callback now auto-sends PM approval request, and repeated PM self-send loops are blocked by transition-based gating.
- Note: Form labels/buttons were expanded to bilingual English/Thai per customer wording request (form scope only).


