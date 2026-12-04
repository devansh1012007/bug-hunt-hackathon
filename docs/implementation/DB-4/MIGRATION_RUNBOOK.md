# DB-4 MIGRATION_RUNBOOK

Operational runbook for the DB-4 migrations (Devansh-owned `0029_db4_constraint_hardening.sql`
+ the Archit-owned `0025_event_scoped_flow_uniqueness.sql` integration). **Never run any of
this against production or user data without explicit owner authorization.**

## 1. Preflight (read-only, disposable DB / redacted extracts only - no PII exports)

Run before every constraint-adding migration; all preflights are fail-closed:

```sql
-- gt_revisions integrity (0029)
SELECT count(*) FROM gt.gt_revisions r
  LEFT JOIN app.challenge_versions cv ON cv.id = r.challenge_version_id
  WHERE cv.id IS NULL;                                  -- orphans (FK blockers)
SELECT challenge_version_id, revision_no, count(*)
  FROM gt.gt_revisions GROUP BY 1,2 HAVING count(*) > 1; -- duplicates (unique blockers)
-- execution plane (0029); execution_leases PK is lease_id (0019:180),
-- execution_workers PK is worker_id TEXT (0019:10)
SELECT count(*) FROM app.execution_leases l
  LEFT JOIN app.execution_workers w ON w.worker_id = l.worker_id
  WHERE l.worker_id IS NOT NULL AND w.worker_id IS NULL; -- orphan leases
SELECT count(*) FROM app.execution_results r
  LEFT JOIN app.execution_leases l ON l.lease_id = r.lease_id
  WHERE r.lease_id IS NOT NULL AND l.lease_id IS NULL;     -- orphan results
-- email identity (Wave 3, gated) - preflight SQL in AUTH_EMAIL_BRIEF.md
```

Disposition: report counts; repair plan reviewed before migration; the migration's own
DO-block pre-check refuses to run over dirty data (0004/0005 convention).

## 2. Order and mechanism

- Runner: `scripts/migrate.sh` - transactional per file, advisory-lock serialized, applied
  in lexicographic filename order; tracking via `app.schema_migrations`.
- Sequence on a DB that already has the live chain (pre-merge 2026-12-04: …
  `0025_event_scoped_flow_uniqueness` → `0026_level_ticket_results` → `0029_db4_constraint_hardening`
  → `0030_db4_tenant_scoped_email` → `0031_users_login_email_probe_index`; post-merge, main's
  `0026_level_artifact_scoring` and `0027_submission_ticket_result_bounds` sit in their own slots
  and the DB-4 files keep their order):
  1. `0025_event_scoped_flow_uniqueness.sql` (Archit's - LANDED via PR #93 + PR #99) - expand/
     contract of the three participant keys; idempotent; duplicate pre-check.
  2. `0026_level_ticket_results.sql` (main; renamed from 0025_level_ticket_results.sql -
     idempotent re-apply for DBs that recorded the old filename) - creates
     `app.level_ticket_results` with the DML-quartet grant.
  3. `0029_db4_constraint_hardening.sql` (Devansh's; drafted as 0026_db4_constraint_hardening.sql,
     renumbered to 0027 after main took the 0026 slot, then to 0029 pre-merge after main consumed
     0027 - DECISIONS D-3 + audit F-003) - gt_revisions FK+unique,
     execution_leases.worker_id / execution_results.lease_id FKs, review_items status
     index; all guarded (pg_constraint / IF NOT EXISTS); RESTRICT/NO ACTION; nullability
     preserved; narrows the runtime-role grant on `app.level_ticket_results` (the F-D-06/07
     drift, DECISIONS D-5) AFTER that table exists - the lexicographic order is now
     load-bearing, which is exactly why the renumber was required.
  4. `0030_db4_tenant_scoped_email.sql` (Devansh's Wave 3; authored 0028, renumbered with the
     pair) - drops the global `ix_app_users_email`, creates the tenant-scoped UNIQUE
     `ix_app_users_tenant_email` on (tenant_id, lower(email)), and lands the optional
     tenant slug login contract; preflight and deploy-order notes in the
     deploy-order section below (login tenant resolution deploys BEFORE the index
     goes live).
  5. `0031_users_login_email_probe_index.sql` (Devansh's; audit F-027 closure) - plain,
     NON-UNIQUE functional index `ix_app_users_lower_email` on (lower(email)) serving
     the tenant-less login ambiguity probe in routers/auth.py (the 0030 unique's leading
     tenant_id column cannot serve it); index-only, no preflight, no constraints touched.
  - Renumber note: `0025_event_scoped_flow_uniqueness.sql` (Archit's) is never renumbered.
- Deploy order constraint (code ↔ schema):
  - Wave 2 query predicates are event-scoped in code FIRST - they are correct under both
    old and new participant keys (old keys reject second-event rows; new keys allow them;
    no statement is valid only under one schema - see PLAN.md §6 transitional semantics).
  - The levels.py draft-upsert conflict-target flip and full multi-event activation ride
    WITH Archit's migration (Wave 5 integration), never before it.
  - Email index (Wave 3): login tenant resolution deploys BEFORE the
    `(tenant_id, lower(email))` index can become live; the migration is authored last and
    gated on owner Q1/Q2.

### Known theoretical windows (recorded and accepted)

During a single `migrate.sh` run on a FRESH database, `0017_workspace_tables.sql` and
`0019_execution_tables.sql` grant `app_api` broader privileges (`GRANT ALL` on the tables
they create) and `0024_app_api_grant_normalize.sql` re-normalizes the role to the DML
quartet later in the same run, so the role transiently holds the wider surface
mid-provisioning. No concrete deploy-path scenario reaches this window: the app serves no
traffic mid-run (fresh bootstraps start the API and worker only after the chain applies,
and upgrades stop the old processes first), and the forward-only rule forbids editing
already-applied migration files. Recorded and accepted. Note: `0029_db4_constraint_hardening.sql`
additionally re-narrows the end-state grants on `app.level_ticket_results`
(`REVOKE TRUNCATE, REFERENCES, TRIGGER`); it is a no-op on fresh bootstraps because
`0026_level_ticket_results.sql` already grants the DML quartet, and remains the
belt-and-braces for upgrade databases that recorded the original GRANT ALL.

## 3. Upgrade validation (CI-runnable; local when PG provisioned)

1. Fresh bootstrap: empty disposable PostgreSQL → `scripts/migrate.sh` full chain →
   catalog assertions (constraints/indexes present with exact names/columns) - the
   Wave-4 `test_db4_catalog_integrity.py` suite.
2. Pre-DB-4 upgrade probe (PLAN.md §7 test 1b): throwaway DB migrated only up to the
   lexical cutoff before `0026_*` → inject a known dirty row → prove fail-closed refusal
   → repair → re-run → forward-apply the rest → assert `schema_migrations` continuity and
   DB-4 constraints live.
3. Invalid-insert matrix: orphan gt_revision, duplicate (version, revision_no), orphan
   lease worker ref, orphan result lease ref, duplicate (event, user) pointer/progress/
   draft - each must raise; allowed NULL states must stay insertable.

## 4. Rollback / forward-fix

- Never rewrite an applied migration; no destructive downgrades after data exists.
- If a migration half-failed: the runner's per-file transaction means the DB is at the
  prior consistent state; fix forward (corrected statement or follow-up migration).
- Constraint too hot for a live large table: the documented fallback is the guarded
  pre-check + maintenance-window application; `NOT VALID`+`VALIDATE` is deliberately NOT
  used unless the owner approves the operational complexity (SPEC §7).
- Backups: standard pre-deploy snapshot; restore = drop to snapshot + re-run chain; the
  migrations themselves touch only constraints/indexes (no row writes), so data-restore
  risk is limited to the pre-check exceptions.

## 5. Operational checks after apply

```sql
-- Exact names from PLAN.md §5 / migration 0029 (single source of truth):
SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint
 WHERE conname IN ('fk_gt_revisions_challenge_version',
   'uq_gt_revisions_challenge_version_revision_no',
   'fk_execution_leases_worker', 'fk_execution_results_lease');
-- pg_indexes carries unqualified tablename: filter on schemaname too
SELECT schemaname, indexname, indexdef FROM pg_indexes
 WHERE (schemaname, tablename) IN (('app','review_items'), ('gt','gt_revisions'),
                                    ('app','users'));
-- expect: ix_app_review_items_active_queue on app.review_items
--         (priority, created_at, id) WHERE status IN ('open','claimed')
--         and gt.ix_gt_gt_revisions_challenge_version_id DROPPED (subsumed by the unique).
--         on app.users (0030/0031): UNIQUE ix_app_users_tenant_email
--         (tenant_id, lower(email)) plus the plain ix_app_users_lower_email
--         (lower(email)) serving the tenant-less login probe; the global
--         ix_app_users_email DROPPED by 0030.
-- review queue EXPLAIN evidence per PLAN.md §5 EXPLAIN matrix (default / explicit-status /
-- claimed_by / admin-count shapes) recorded in WAVE_LOG when run.
```
