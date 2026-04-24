# AI Change Log

## Purpose

- This file stores detailed, chronological AI work logs.
- Use it for history, what changed, why it changed, and what was done next.
- Do not keep long history in AI_CarryOn.md.

## Logging Rules

- Add a new entry after each meaningful planning or implementation update.
- Keep each entry concise but specific.
- Include date, summary, files touched, and next action.

## Entry Template

### YYYY-MM-DD HH:mm

- Summary:
- Files touched:
- Decisions:
- Next action:

## Entries

### 2026-04-06 09:10

- Summary: Removed nested Git repository from Backend template; kept Backend/.gitignore for future git init.
- Files touched: Backend/.git (removed)
- Decisions: Keep folder-level .gitignore as valid baseline.
- Next action: Start requirement capture in AI_CarryOn.md.

### 2026-04-06 09:25

- Summary: Created collaboration files at workspace root.
- Files touched: AI_CarryOn.md, readme.md
- Decisions: Keep readme.md blank until requirements stabilize.
- Next action: Capture project context and approval workflow requirements.

### 2026-04-06 09:40

- Summary: Captured initial AppDeployChecklist context and approval flow (SA/Tester, Tech Lead, PM).
- Files touched: AI_CarryOn.md
- Decisions: Discuss requirements first before code changes.
- Next action: Gather stack and template details.

### 2026-04-07 09:20

- Summary: Validated backend/frontend stack details and drafted template cleanup direction.
- Files touched: AI_CarryOn.md
- Decisions: Backend should be API-first; frontend owns UI.
- Next action: Define detailed process flow and MVP scope.

### 2026-04-07 09:35

- Summary: Added carry-on usage note that AI should keep file current.
- Files touched: AI_CarryOn.md
- Decisions: Keep AI_CarryOn as active reference file.
- Next action: Split detailed history into dedicated AI_ChangeLog.md.

### 2026-04-07 10:01

- Summary: Standardized changelog entries to include HH:mm as defined by the template.
- Files touched: AI_ChangeLog.md
- Decisions: Keep date-time heading format as `YYYY-MM-DD HH:mm` for all future entries.
- Next action: Continue using this format for every new progress entry.

### 2026-04-07 10:03

- Summary: Captured workflow diagram into carry-on as confirmed step flow and key business rules.
- Files touched: AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Reject at Tech Lead or PM returns to Dev full loop; notifications required on Submit/Approve/Reject.
- Next action: Convert workflow to MVP state machine, backend entities, and API contract.

### 2026-04-07 10:05

- Summary: Captured DB design sheet into carry-on as confirmed MVP data model baseline.
- Files touched: AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Use Deploy Request and User tables as baseline; keep open modeling choice for multi-select impact and SA recheck representation.
- Next action: Convert sheet into concrete Sequelize models, migration plan, and API contract.

### 2026-04-07 10:11

- Summary: Implemented Sequelize models for Deploy Request and User and wired them into model initialization.
- Files touched: Backend/database/models/index.js, Backend/database/models/deploy_request.model.js, Backend/database/models/user.model.js, AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Use array column for `change_impact`; enforce conditional validation for `db_default_handled` when DB changed is true.
- Next action: Add API routes and service layer for request lifecycle actions (submit, approve, reject, deploy, recheck).

### 2026-04-07 10:13

- Summary: Verified backend DB connectivity and table sync after updating DB port from 5432 to 54322.
- Files touched: Backend/config.json, AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Keep local PostgreSQL port as 54322 in current environment.
- Next action: Build request lifecycle APIs on top of confirmed synced models.

### 2026-04-07 11:01

- Summary: Implemented frontend Deploy Request short-form UI based on provided design (New Request, SA Checklist, and History tab placeholder).
- Files touched: Frontend/src/App.tsx, Frontend/src/index.css
- Decisions: Keep current implementation as frontend-first static form scaffold before API binding.
- Next action: Bind form fields to backend APIs and map submit actions to workflow endpoints.

### 2026-04-07 11:01

- Summary: Fixed Tailwind/PostCSS stylesheet order warning and applied Y/N visual update (Y blue, N red).
- Files touched: Frontend/src/index.css, Frontend/src/App.tsx
- Decisions: Keep Tailwind pipeline compatible while allowing custom CSS styling for form UX.
- Next action: Continue UI refinement and start API integration for create/update request actions.

### 2026-04-07 11:04

- Summary: Implemented backend deploy request persistence APIs and connected frontend submit actions to real database writes.
- Files touched: Backend/app/routes/api/index.js, Backend/app/routes/api/deploy-request.route.js, Backend/server.js, Backend/package.json, Backend/package-lock.json, Frontend/src/App.tsx, Frontend/src/index.css, Backend/config.json
- Decisions: Use POST /api/deploy-requests for new request save and PATCH /api/deploy-requests/:id/sa-checklist for SA submission; enabled CORS for local dev integration.
- Next action: Add list/detail APIs and wire History tab to backend data.

### 2026-04-07 11:04

- Summary: Verified end-to-end API persistence with smoke test: create request and SA checklist update both succeeded in PostgreSQL.
- Files touched: AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Keep database.sync.alter=false in local config to avoid Sequelize SERIAL UNIQUE alter error on template log tables.
- Next action: Introduce migration strategy to manage schema evolution safely beyond sync behavior.

### 2026-04-07 11:19

- Summary: Set all Y/N defaults to `N` for new forms and added explicit section labels for testing requirements.
- Files touched: Frontend/src/App.tsx
- Decisions: Keep rule visibility in UI (`choose at least 1`) and default Y/N to negative state.
- Next action: Enforce testing minimum rule in both frontend and backend validation.

### 2026-04-07 11:19

- Summary: Enforced "at least one testing option" validation for both main submit and SA submit.
- Files touched: Frontend/src/App.tsx, Backend/app/routes/api/deploy-request.route.js
- Decisions: Block invalid submit on client and protect API against bypass.
- Next action: Improve history behavior and align to request-level timeline usage.

### 2026-04-07 11:19

- Summary: Refactored History tab to request-specific timeline (current Request ID) instead of global search/list.
- Files touched: Frontend/src/App.tsx, Frontend/src/index.css
- Decisions: Keep request listing for separate page; in-form History only shows current record summary + audits.
- Next action: Build dedicated Request List page.

### 2026-04-07 11:19

- Summary: Implemented backend audit logging model and endpoints; verified with smoke test.
- Files touched: Backend/database/models/deploy_request_audit.model.js, Backend/database/models/index.js, Backend/app/routes/api/deploy-request.route.js
- Decisions: Track `created` and `sa_checklist_submitted` actions with actor, timestamp, status transition, and change snapshot.
- Next action: Extend audit coverage to approve/reject/deploy actions and expose from upcoming list/detail pages.

### 2026-04-07 11:22

- Summary: Implemented dedicated Request List page and router-based page navigation (`/form`, `/requests`).
- Files touched: Frontend/src/App.tsx, Frontend/src/pages/RequestFormPage.tsx, Frontend/src/pages/RequestListPage.tsx, Frontend/src/index.css
- Decisions: Keep History tab on form page request-specific; global listing belongs to dedicated Request List page.
- Next action: Add workflow action buttons in list/detail (approve/reject/deploy) with audit logging.

### 2026-04-07 11:22

- Summary: Verified Request List page backend compatibility with live API response and successful frontend build.
- Files touched: AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Continue using GET /api/deploy-requests with status/query filters for list page data source.
- Next action: Add pagination and richer filters once workflow action endpoints are complete.

### 2026-04-07 11:25

- Summary: Added employees seed dataset and startup seed logic when users table is empty.
- Files touched: Backend/database/seeds/seed_employees.js, Backend/database/index.js, Backend/database/models/user.model.js
- Decisions: Use schema-safe `users.search_name` add-column check on startup because sync.alter is disabled; default seeded role is `Dev` and email uses internal placeholder format.
- Next action: Expose employee lookup API and bind requester/SA inputs to seeded employees.

### 2026-04-07 11:25

- Summary: Adjusted frontend flow to list-first navigation with separated pages: Request List -> New/Select -> Form.
- Files touched: Frontend/src/App.tsx, Frontend/src/pages/RequestListPage.tsx, Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css
- Decisions: Default route is `/requests`; form page accepts query params for `requestId` and `mode` to prefill selected requests.
- Next action: Add workflow action buttons in list rows and role-aware action guards.

### 2026-04-07 11:35

- Summary: Completed secure mock auth integration end-to-end with JWT plugin/routes, protected API group hook, frontend login route, and bearer-token API calls.
- Files touched: Backend/app/plugins/auth.js, Backend/app/routes/api/auth.route.js, Backend/app/routes/api/index.js, Backend/server.js, Backend/config.json, Backend/config.example.json, Frontend/src/auth.tsx, Frontend/src/App.tsx, Frontend/src/main.tsx, Frontend/src/pages/LoginPage.tsx, Frontend/src/pages/RequestListPage.tsx, Frontend/src/pages/RequestFormPage.tsx
- Decisions: Keep frontend auth contract provider-agnostic (`accessToken` + `user`) so Azure AD provider can replace mock login without major UI refactor.
- Next action: Add role-based permissions on workflow actions and tighten token lifecycle (refresh/expiry UX).

### 2026-04-07 11:38

- Summary: Polished login page UI with stronger visual hierarchy and clearer identity preview while preserving current login behavior.
- Files touched: Frontend/src/pages/LoginPage.tsx, Frontend/src/index.css
- Decisions: Keep polish scoped to login styles only to avoid regressions in form/list pages.
- Next action: Add optional validation/state hints for unavailable users and provider status.

### 2026-04-07 11:41

- Summary: Updated employee seed roster to confirmed HR list, added users force-sync mode, and verified live DB synchronization.
- Files touched: Backend/database/seeds/seed_employees.js, Backend/database/index.js, Backend/config.json, Backend/config.example.json
- Decisions: Use per-row upsert for compatibility and reliability; in force mode delete out-of-seed users then upsert canonical 9 users.
- Next action: Set `database.seed.force_users_sync=false` when one-time alignment is complete to avoid unintended overwrite of manual user edits.

### 2026-04-07 11:43

- Summary: Added logout access on Request Form page so sign-out is available from all authenticated primary screens.
- Files touched: Frontend/src/pages/RequestFormPage.tsx
- Decisions: Keep logout action behavior consistent (clear auth state then redirect to `/login`).
- Next action: Add optional confirmation modal before logout if required by UX policy.

### 2026-04-07 11:49

- Summary: Introduced shared authenticated navbar and moved global actions into it to reduce page-level button clutter.
- Files touched: Frontend/src/App.tsx, Frontend/src/pages/RequestListPage.tsx, Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css
- Decisions: Keep navbar responsible for global navigation/session actions while keeping page-level controls only for local page tasks.
- Next action: Tune placement of New Request action for best scan flow in Request List page.

### 2026-04-07 11:52

- Summary: Moved New Request action from navbar to Request List panel header based on UX feedback.
- Files touched: Frontend/src/App.tsx, Frontend/src/pages/RequestListPage.tsx, Frontend/src/index.css
- Decisions: Keep top navbar lighter (Request List + user + logout) and place create action near list context.
- Next action: Continue polishing login readability and form/list visual consistency.

### 2026-04-07 11:56

- Summary: Improved login usability by styling dropdown control and restructuring account details into labeled rows for readability.
- Files touched: Frontend/src/pages/LoginPage.tsx, Frontend/src/index.css
- Decisions: Prioritize legibility over compactness for identity fields (ID, Name, Email, Role) and keep responsive fallback for smaller screens.
- Next action: Add optional type-ahead user search or grouped role filter for larger employee directories.

### 2026-04-07 12:08

- Summary: Implemented role-based authorization across backend and frontend (Dev create, SA checklist submit, users API restrictions, role-aware UI modes/actions).
- Files touched: Backend/app/routes/api/deploy-request.route.js, Backend/app/routes/api/user.route.js, Frontend/src/pages/RequestListPage.tsx, Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css
- Decisions: Keep backend as source of truth for authorization and mirror with frontend mode/action gating for better UX.
- Next action: Add role hints on list page and extend role matrix for future approval endpoints.

### 2026-04-07 12:13

- Summary: Extended create-request capability to Tech Lead and added explicit role permission banner on form page.
- Files touched: Backend/app/routes/api/deploy-request.route.js, Frontend/src/pages/RequestListPage.tsx, Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css
- Decisions: Tech Lead can perform Dev create workflow; SA checklist remains separate role path.
- Next action: Finalize read-only behavior for cross-role tab visibility and requester ownership locks.

### 2026-04-07 12:18

- Summary: Updated form behavior per client request: Dev can view SA tab read-only; request tab is read-only for non-requester users.
- Files touched: Frontend/src/pages/RequestFormPage.tsx
- Decisions: Keep tab visibility broad for context while enforcing editability by requester/role to prevent unauthorized changes.
- Next action: Implement flexible SA assignee model for work items where SA can be Tech Lead or PM.

### 2026-04-07 12:24

- Summary: Implemented flexible SA assignee selection and enforcement: requester selects assignee from roles SA/Tech Lead/PM; only assigned actor can submit SA checklist.
- Files touched: Backend/app/routes/api/deploy-request.route.js, Backend/app/routes/api/user.route.js, Frontend/src/pages/RequestFormPage.tsx, Frontend/src/pages/RequestListPage.tsx
- Decisions: Support operational cases where no dedicated SA exists by allowing Tech Lead or PM to act as SA per request.
- Next action: Wire the same assignee model into future approval-flow endpoints when implemented.

### 2026-04-07 12:28

- Summary: Increased UI text contrast globally and darkened disabled field text for readability.
- Files touched: Frontend/src/index.css
- Decisions: Prioritize legibility by using darker black/gray for primary/muted text and preserving high-contrast text even in disabled controls.
- Next action: Continue visual QA and accessibility pass (contrast/focus states) on all pages.

### 2026-04-07 13:15

- Summary: Completed SPA deployment wiring: frontend build outputs to Backend/public/dist, backend serves SPA fallback for non-API paths, removed legacy landing page files, and pinned Vite allowed host to appdeploychecklist.oteatquick.work.
- Files touched: Frontend/vite.config.ts, Backend/server.js, Backend/app/routes/index.js, Backend/app/routes/page/index.js (deleted), Backend/app/routes/page/landing.route.js (deleted), Backend/app/views/landing.html (deleted), AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Keep API namespace strict under /api and serve React index.html for all other unmatched routes.
- Next action: Restart backend main process on port 9001 and verify DNS/proxy points appdeploychecklist.oteatquick.work to this service.

### 2026-04-07 13:28

- Summary: Switched frontend API configuration to backend-like runtime JSON config loading: `config.json` primary, `config.example.json` fallback, with optional Vite env override.
- Files touched: Frontend/src/config.ts, Frontend/src/main.tsx, Frontend/public/config.json, Frontend/public/config.example.json, AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Keep API base URL configurable at runtime so deployed domain does not call localhost; preserve `VITE_API_BASE_URL` as an override for local dev.
- Next action: If infrastructure changes, update only `Frontend/public/config.json` base URL without code changes.

### 2026-04-07 13:34

- Summary: Removed frontend `.env` API override and standardized on structured runtime JSON configuration only.
- Files touched: Frontend/src/config.ts, Frontend/.env.example (deleted), AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Keep frontend config source-of-truth in `config.json` / `config.example.json` to match backend config style and avoid env sprawl.
- Next action: Adjust only `Frontend/public/config.json` per environment/domain.

### 2026-04-07 13:52

- Summary: Refactored SA tab layout to integrate review directly into Section 3 (Critical Check) and Section 4 (Testing) with inline SA Pass/Fail controls; removed separate SA Recheck section block.
- Files touched: Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css, AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Keep backend payload unchanged (`sa*` fields) while improving operator UX by aligning SA review with original checklist rows.
- Next action: Collect user feedback on final labels/localization for pass/fail wording.

### 2026-04-07 14:05

- Summary: Updated SA integrated review semantics: Dev values display as Y/N, SA chooses Pass/Fail, auto-default SA to Pass when Dev is N, and require SA decision for every testing row before SA submit.
- Files touched: Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css
- Decisions: Preserve existing backend `sa*` fields while improving operator clarity and enforcing complete SA test review.
- Next action: Optional refinement for column headers (`Dev Y/N`, `SA Result`) if needed.

### 2026-04-07 14:12

- Summary: Removed remaining default values on request form for cleaner create flow (Request Name and SA assignee start empty).
- Files touched: Frontend/src/pages/RequestFormPage.tsx
- Decisions: Require explicit user input for key ownership fields to reduce accidental submissions.
- Next action: Keep validating required fields in both frontend and backend.

### 2026-04-07 14:20

- Summary: Refined environment/type chip visuals to pale-unselected + color-pop-selected and improved selected-state emphasis; adjusted tabs to equal flex share by visible count.
- Files touched: Frontend/src/index.css
- Decisions: Keep strong selected visibility without misaligned thick border; 2 visible tabs now render 50/50 naturally.
- Next action: Continue visual QA for contrast and readability on real data.

### 2026-04-07 14:31

- Summary: Replaced SA picker input+select with searchable combobox (login-style), removed default SA preselection, hid SA tab until request is saved, and enforced Request Name + SA required on create in frontend and backend.
- Files touched: Frontend/src/pages/RequestFormPage.tsx, Backend/app/routes/api/deploy-request.route.js
- Decisions: Make request assignment explicit and non-skippable; ensure API validation matches UI validation and payload includes `saSubmitBy`.
- Next action: Restart backend to ensure latest create validation is active in running process.

### 2026-04-07 14:44

- Summary: Updated Request List toolbar refresh action from text label to polished icon-only control.
- Files touched: Frontend/src/pages/RequestListPage.tsx, Frontend/src/index.css
- Decisions: Keep quick-refresh action compact, accessible (`aria-label`), and visually aligned with toolbar controls.
- Next action: Continue visual consistency polish on list/actions controls.

### 2026-04-07 14:46

- Summary: Updated browser document title from `frontend` to `QuickDeployChecklist` and rebuilt frontend dist.
- Files touched: Frontend/index.html
- Decisions: Use product name in browser tab for clearer environment/app identity.
- Next action: Keep title aligned with final branding decisions.

### 2026-04-07 14:49

- Summary: Fixed TypeScript module resolution warning in App by using explicit extension import for RequestListPage.
- Files touched: Frontend/src/App.tsx
- Decisions: Keep import explicit where editor resolver had stale path/casing lookup issues.
- Next action: Monitor for workspace resolver cache issues if similar import false-positives recur.

### 2026-04-07 14:53

- Summary: For SA role, Request tab is visible as read-only (label `Request`), while SA tab remains gated until request is saved.
- Files touched: Frontend/src/pages/RequestFormPage.tsx
- Decisions: Preserve visibility/context for SA while keeping edit permissions strict by role and ownership.
- Next action: Continue role UX review for PM parity if requested.

### 2026-04-07 15:10

- Summary: Performed API/UI/DB sync audit with live smoke tests, found SA checklist partial-submit mismatch, and fixed backend to require explicit Pass/Fail decision for all SA testing rows.
- Files touched: Backend/app/routes/api/deploy-request.route.js
- Decisions: Align API contract with frontend enforcement to prevent partial SA test result writes through direct API calls.
- Next action: Keep periodic sync audits after major workflow-rule changes.

### 2026-04-07 15:14

- Summary: Restarted main backend service on port 9001 so latest validation changes are active.
- Files touched: runtime process only (no source file changes)
- Decisions: Use non-disruptive restart flow (stop listener PID, restart server) after backend validation updates.
- Next action: Verify with normal user flow on main environment.

### 2026-04-07 15:38

- Summary: Implemented Azure AD OAuth as second provider while preserving existing mock JWT login flow.
- Files touched: Backend/app/routes/api/auth.route.js, Backend/package.json, Backend/config.json, Backend/config.example.json, Frontend/src/config.ts, Frontend/public/config.json, Frontend/public/config.example.json, Frontend/src/pages/LoginPage.tsx, Frontend/src/index.css
- Decisions: Keep provider-agnostic frontend auth contract; enable Microsoft button only when runtime Azure config is complete.
- Next action: Validate end-to-end sign-in from Entra callback and DB user mapping.

### 2026-04-07 15:52

- Summary: Added strict case-insensitive Azure email authorization against existing DB users using lowercase comparison in backend query.
- Files touched: Backend/app/routes/api/auth.route.js
- Decisions: Authorization rule is now `lower(db_email) == lower(azure_email)` to avoid case-related false negatives.
- Next action: Complete tenant/client/secret config rollout and run live sign-in test.

### 2026-04-07 16:08

- Summary: Applied live Azure tenant/client/secret config, enabled provider, rebuilt frontend dist, and restarted backend on 9001 for active testing.
- Files touched: Backend/config.json, Frontend/public/config.json, Backend/public/dist/config.json
- Decisions: Runtime frontend config source-of-truth remains built `Backend/public/dist/config.json` on deployed host.
- Next action: Resolve MSAL interaction and popup return UX issues observed in browser test.

### 2026-04-07 16:27

- Summary: Reworked Microsoft login flow from popup callback to redirect callback handled in `main.tsx`, preventing popup deadlock/stuck callback page and finalizing successful OAuth login.
- Files touched: Frontend/src/main.tsx, Frontend/src/pages/LoginPage.tsx, Frontend/public/auth-popup.html, Backend/public/dist/auth-popup.html
- Decisions: Use redirect flow as stable default for this deployment; retain user-facing error mapping for MSAL interaction states.
- Next action: Optional hardening: rotate exposed secret, move secret to env-only, and add auth provider audit logs.

### 2026-04-07 16:46

- Summary: Performed project cleanup and doc finalization pass (removed template leftovers and unused artifacts, rewrote root README, and aligned backend metadata).
- Files touched: Backend/README.md, Backend/package.json, Backend/app/routes/api/index.js, Backend/database/seeds/seed_dev_1.js (deleted), Frontend/package.json, README.md, Frontend/dist (deleted), workspace .history (deleted)
- Decisions: Keep project-focused naming/docs and remove template-only files that are not part of runtime behavior.
- Next action: Add mock transaction seeding utility for demo-ready datasets.

### 2026-04-07 16:58

- Summary: Added DB reset + reseed tooling with realistic mock transaction data generation and executed live reseed (`count=32`).
- Files touched: Backend/database/seeds/seed_mock_transactions.js, Backend/database/scripts/reset_and_seed_mock_data.js, Backend/package.json
- Decisions: `db:reset-seed` truncates deploy requests/audits, force-syncs users, then inserts realistic mixed-status request/audit records for better showcase UX.
- Next action: Tune UI clarity for selected Environment/Type chips based on visual feedback.

### 2026-04-07 17:07

- Summary: Increased Environment/Type chip selected-state emphasis and muted non-selected chips for clearer visual state distinction.
- Files touched: Frontend/src/index.css
- Decisions: Use stronger active border/background/shadow and lower saturation/opacity for unselected chips to improve scanability.
- Next action: Continue incremental visual polish after user feedback.

### 2026-04-07 17:18

- Summary: Updated Request List `Requested By` to show `ID | Name`, and widened Request List layout/table width for better row fit.
- Files touched: Frontend/src/pages/RequestListPage.tsx, Frontend/src/App.tsx, Frontend/src/index.css, Backend/app/routes/api/deploy-request.route.js
- Decisions: Keep backend response enriched with `requested_by_name` while preserving ID fallback in UI.
- Next action: Continue list UX improvements as needed (column formatting and readability tuning).

### 2026-04-07 17:28

- Summary: Enforced real DB relations for actor fields by adding Sequelize associations + PostgreSQL FK constraints for deploy request/audit user linkage.
- Files touched: Backend/database/models/deploy_request.model.js, Backend/database/models/deploy_request_audit.model.js, Backend/database/models/index.js, Backend/database/index.js
- Decisions: Use idempotent startup FK constraint creation to support existing databases with `sync.alter=false`.
- Next action: Keep future API writes aligned with FK-safe user IDs and relation-based queries.

### 2026-04-07 17:32

- Summary: Normalized seeded employee emails to lowercase and executed reseed so existing DB data follows lowercase convention.
- Files touched: Backend/database/seeds/seed_employees.js
- Decisions: Seed now guarantees `email` is lowercase even if source data is entered with caps-lock.
- Next action: Keep Azure/login matching logic case-insensitive and consistent with lowercase-stored emails.

### 2026-04-07 17:42

- Summary: Extended Request List search and table for SA visibility by adding SA search support and SA column rendering (`ID | Name` fallback behavior).
- Files touched: Backend/app/routes/api/deploy-request.route.js, Frontend/src/pages/RequestListPage.tsx, Frontend/src/index.css
- Decisions: Search now matches request name/module/requester plus SA ID and SA name-based user lookup; table width increased to fit added column.
- Next action: Continue workflow and status alignment with diagram-confirmed stages.

### 2026-04-07 17:52

- Summary: Added non-blocking Power Automate webhook handoff on SA checklist submit with request/checklist payload and timeout-safe error handling.
- Files touched: Backend/app/routes/api/deploy-request.route.js, Backend/config.example.json
- Decisions: SA submit remains successful even if webhook fails; response includes webhook send result for quick diagnostics.
- Next action: Align full status transition model and role actions to workflow diagram.

### 2026-04-07 18:06

- Summary: Implemented diagram-aligned workflow status model and transition actions in backend.
- Files touched: Backend/database/models/index.js, Backend/app/routes/api/deploy-request.route.js, Frontend/src/pages/RequestFormPage.tsx, Frontend/src/pages/RequestListPage.tsx
- Decisions: Status flow now uses SA Review -> Tech Lead Review -> PM Review -> Dev Deploy -> SA Recheck -> Completed, with reject loop and resubmit path; new endpoint `PATCH /api/deploy-requests/:id/workflow-action` enforces role + current status guards.
- Next action: Surface workflow actions in UI and improve status visibility for operators.

### 2026-04-07 18:18

- Summary: Fixed form status visibility and improved status prominence with a color-coded status popout badge in the top form banner.
- Files touched: Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css
- Decisions: Keep status synchronized from API load/create/SA submit responses and show status in both Basic Info and top banner for better scanability.
- Next action: Continue UI message tone refinement and input usability tweaks.

### 2026-04-07 18:24

- Summary: Changed non-requester read-only notice from error styling to info styling to reduce false alarm visual tone.
- Files touched: Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css
- Decisions: Reserve red error styling for actual failures; use blue info styling for permission/read-only guidance.
- Next action: Improve combobox usability for quick value changes.

### 2026-04-07 18:31

- Summary: Added clear-selection UX for SA combobox in Request Form and Login page combobox (clear button + auto-clear on retype).
- Files touched: Frontend/src/pages/RequestFormPage.tsx, Frontend/src/pages/LoginPage.tsx, Frontend/src/index.css
- Decisions: Explicit clear action reduces friction when switching assignees/accounts and prevents stale selected ID when user starts typing a new search.
- Next action: Add role-based workflow action buttons in UI that call backend `workflow-action` endpoint.

### 2026-04-07 18:45

- Summary: Added dedicated Tech Lead/PM approval feedback callback APIs and temporarily disabled role-match validation for testing (`Mapped user ... is not Tech Lead/PM` bypassed when configured/default).
- Files touched: Backend/app/routes/api/approval-feedback.route.js, Backend/app/routes/api/index.js, Backend/config.example.json, AI_CarryOn.md, AI_ChangeLog.md
- Decisions: Keep email-to-user mapping, status transition, and audit logging active while skipping strict role-match during integration testing; protect callback with optional shared secret header.
- Next action: After flow integration test is done, set `approval_callback_skip_role_validation=false` and keep shared-secret enabled for production.

### 2026-04-07 19:05

- Summary: Implemented draft-vs-submit behavior for Dev and SA tabs; Save Draft now persists without advancing status while Submit advances to next stage.
- Files touched: Backend/app/routes/api/deploy-request.route.js, Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css
- Decisions: Added update endpoint for existing request draft submit (`PATCH /api/deploy-requests/:id`) and made SA checklist endpoint accept `submit` flag; webhook triggers only on SA submit=true.
- Next action: Tune status visibility and stage-specific action labels for operator clarity.

### 2026-04-07 19:18

- Summary: Improved status readability with per-status color mapping and legacy status compatibility (`Pending`, `Approved`, `Deployed`).
- Files touched: Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css
- Decisions: Use distinct status badge tones per stage instead of grouped review color to reduce misread risk.
- Next action: Continue small UI polish based on user screenshots.

### 2026-04-07 19:24

- Summary: Refined footer UX and visual polish: read-only notice to info tone, clearable comboboxes (form/login), and softer Save Draft outline styling.
- Files touched: Frontend/src/pages/RequestFormPage.tsx, Frontend/src/pages/LoginPage.tsx, Frontend/src/index.css
- Decisions: Reduce friction for assignee/account switching and avoid error-like visuals for non-error states.
- Next action: Align stage action button labels to business wording.

### 2026-04-07 19:41

- Summary: Added explicit PM prerequisite check for Tech Lead approval metadata, then introduced testing toggle to skip approval callback status validations.
- Files touched: Backend/app/routes/api/approval-feedback.route.js, Backend/config.example.json
- Decisions: Keep strict logic available but default testing mode skips status gates via `approval_callback_skip_status_validation=true`; audit now records validation-skip flags.
- Next action: Re-enable role/status validation toggles after flow integration completes.

### 2026-04-07 19:56

- Summary: Implemented final-stage button behavior in form: Dev `Deployed` action advances to `SA Recheck`; SA `SA Rechecked` action advances to `Completed`.
- Files touched: Frontend/src/pages/RequestFormPage.tsx
- Decisions: Stage-specific submits now call workflow-action endpoint instead of generic form submit path.
- Next action: Hide request-tab actions when ownership shifts to SA recheck stage.

### 2026-04-07 20:04

- Summary: Hid Request tab Save/Submit buttons after Dev marks deployed (status `SA Recheck` or `Completed`) to prevent invalid post-handoff edits.
- Files touched: Frontend/src/pages/RequestFormPage.tsx
- Decisions: Keep action visibility aligned with workflow ownership handoff (Dev -> SA recheck).
- Next action: Optionally add Tech Lead/PM UI action controls if business wants non-API/manual operation.

### 2026-04-08 10:40

- Summary: Updated approval callback validation to fit Power Automate schema variants and fixed failures caused by strict `action=approve|reject` only checks.
- Files touched: Backend/app/routes/api/approval-feedback.route.js
- Decisions: Normalize action from multiple payload fields (`action`, `approvalAction`, `responseAction`, `outcome`, `approvalOutcome`, `result`, `response.*`) and accept value variants (approve/approved/accept, reject/rejected/decline).
- Next action: Keep callback payload examples synchronized with integration flow to avoid mapping drift.

### 2026-04-08 11:20

- Summary: Expanded audit log persistence and history display to business-style action logs with richer columns and code-generated descriptions.
- Files touched: Backend/database/models/deploy_request_audit.model.js, Backend/database/index.js, Backend/app/routes/api/deploy-request.route.js, Backend/app/routes/api/approval-feedback.route.js, Frontend/src/pages/RequestFormPage.tsx, Frontend/src/index.css
- Decisions: Added audit columns (`requested_at`, `completed_at`, `assigned_to`, `action_status`, `comment`, `description`), added schema-safe startup column creation, enriched audit write payloads for request/workflow/callback routes, and replaced history list with table view.
- Next action: Tune description templates and action-status labels to exactly match stakeholder wording in external system logs.

### 2026-04-08 12:05

- Summary: Enforced SA-pending edit lock for Request tab after Dev submit and added pull-back workflow action for requester-driven recall.
- Files touched: Backend/app/routes/api/deploy-request.route.js, Frontend/src/pages/RequestFormPage.tsx
- Decisions: Block request update while status is `SA Review`; allow `dev_pullback_to_draft` to move `SA Review` -> `Draft` before re-submit.
- Next action: Monitor user experience labels for pull-back wording and confirmation prompts.

### 2026-04-08 12:20

- Summary: Made Rollback Plan required at submit in both frontend and backend.
- Files touched: Backend/app/routes/api/deploy-request.route.js, Frontend/src/pages/RequestFormPage.tsx
- Decisions: Submit is rejected when rollback plan is empty/placeholder; draft save remains allowed.
- Next action: Optionally add minimum-length/quality hints for rollback input.

### 2026-04-08 12:35

- Summary: Disabled SA auto-pass defaults from Dev `N` values so SA must choose Pass/Fail manually.
- Files touched: Frontend/src/pages/RequestFormPage.tsx
- Decisions: Removed auto-sync effect that prefilled SA results; kept required-validation for full SA testing decisions.
- Next action: Verify operator training/guidance text reflects manual SA decision flow.

### 2026-04-08 12:55

- Summary: Enhanced SA approval webhook payload with DB role lookup for Tech Lead/PM recipients and direct form links for email notifications.
- Files touched: Backend/app/routes/api/deploy-request.route.js, Backend/config.example.json
- Decisions: Payload now includes `approval_receivers` (user objects + email shortcuts) and `review_links` (`form_url`, `history_url`, `sa_checklist_url`) using configurable `integrations.app_form_base_url` with runtime fallback.
- Next action: Align Power Automate email templates to consume new receiver/link fields.

### 2026-04-08 13:25

- Summary: Introduced Admin role override for specific emails and delivered Admin Setup feature set (UI + APIs) for user maintenance and transaction status overrides.
- Files touched: Backend/app/routes/api/auth.route.js, Backend/app/routes/api/deploy-request.route.js, Backend/app/routes/api/user.route.js, Backend/app/routes/api/approval-feedback.route.js, Backend/app/routes/api/admin.route.js, Backend/app/routes/api/index.js, Backend/database/models/index.js, Frontend/src/App.tsx, Frontend/src/pages/RequestFormPage.tsx, Frontend/src/pages/RequestListPage.tsx, Frontend/src/pages/AdminSetupPage.tsx, Frontend/src/index.css
- Decisions: Hardcoded admin emails (`ratnarit@quick-transformation.com`, `kavee@quick-transformation.com`) resolve to role `Admin`; admin is treated as wildcard in role checks; new `/api/admin/setup/*` endpoints are admin-only and include status override audit logging.
- Next action: Add guardrails/audit expansion for admin data-change actions (before/after diff + optional confirmation).

### 2026-04-09 09:10

- Summary: Tightened SA checklist stage guard so SA cannot submit/save checklist again after handoff to Tech Lead/PM stages.
- Files touched: Backend/app/routes/api/deploy-request.route.js, Frontend/src/pages/RequestFormPage.tsx
- Decisions: Backend `/sa-checklist` now accepts write actions only during `SA Review`; frontend hides/disables SA action buttons outside allowed SA stages as defense in depth.
- Next action: Add optional read-only status hint text in SA tab footer for locked stages.

### 2026-04-09 09:20

- Summary: Improved Request List readability to reduce horizontal scrolling with compact table layout and shorter date display.
- Files touched: Frontend/src/index.css, Frontend/src/pages/RequestListPage.tsx
- Decisions: Increased wide container width, reduced cell padding/font size, set fixed column widths/wrapping, and switched requested-date rendering to short date-time format.
- Next action: Monitor real-data table density and tune column widths if additional fields are added.

### 2026-04-09 09:30

- Summary: Adjusted SA auto-navigation so SA opens on SA tab by default per request, but can still manually switch to Request tab without forced re-navigation.
- Files touched: Frontend/src/pages/RequestFormPage.tsx
- Decisions: Auto-nav now runs once per request id using a local ref, preserving user-driven tab changes afterward.
- Next action: Keep this behavior for SA and consider optional similar one-time defaults for PM/Admin if requested.

### 2026-04-09 13:40

- Summary: Updated approval callback parser to match Power Automate response envelope shape and enrich audit metadata extraction.
- Files touched: Backend/app/routes/api/approval-feedback.route.js
- Decisions: Callback now reads `responses[]` responder metadata, `outcome` action, request/completion timestamps, and falls back to parsing request ID from callback `details`/`title` text when direct id fields are absent.
- Next action: Validate end-to-end callback payload mapping with live Automate sample and confirm audit fields.

### 2026-04-09 14:00

- Summary: Added automatic PM approval dispatch after Tech Lead approve callback and then fixed PM resend loop.
- Files touched: Backend/app/routes/api/approval-feedback.route.js
- Decisions: Tech Lead approve now sends follow-up PM approval request via flow webhook; dispatch is strictly gated to one transition (`Tech Lead Review` -> `PM Review`) to prevent repeated PM self-loop sends.
- Next action: Keep callback status/role strict toggles configurable; re-enable strict validation defaults after integration sign-off.

### 2026-04-09 14:25

- Summary: Localized Request Form page copy to bilingual English/Thai, including checklist labels, section headings, and footer action buttons.
- Files touched: Frontend/src/pages/RequestFormPage.tsx
- Decisions: Scope stayed form-only per request; no API/DB schema changes required because existing checklist keys already matched required fields.
- Next action: Optional follow-up to localize workflow status labels and remaining cross-page UI copy if stakeholders request full app-wide bilingual mode.
