# Contract Consistency Review Report

This report outlines the structural, enum, type, and field-level inconsistencies detected across the database schema, SQL migrations, ORM models (both Python SQLAlchemy and TypeScript Drizzle), Pydantic schemas, frontend types, worker loops, and test fixtures in **FilmAI Studio**.

---

## 1. Missing Database Tables (Critical Schema Drift)

Six critical tables defined in SQLAlchemy models and Pydantic schemas are completely absent from both the **SQL migrations** (`packages/db/migrations`) and the **Drizzle ORM schema** (`packages/db/src/schema.ts`). 

### Affected Tables
1. **`workspace_quotas`** (`WorkspaceQuota` model in Python)
2. **`storage_nodes`** (`StorageNode` model in Python)
3. **`asset_metadata`** (`AssetMetadata` model in Python)
4. **`version_snapshots`** (`VersionSnapshot` model in Python)
5. **`prompt_templates`** (`PromptTemplate` model in Python)
6. **`translation_batches`** (`TranslationBatch` model in Python)

### Impact & Affected Files
* **Affected Files:**
  * [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py) (Lines 427–501)
  * [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts) (Missing completely)
  * [packages/db/migrations/](file:///c:/Ai%20studio/packages/db/migrations) (No SQL creation scripts)
  * [routes/storage.py](file:///c:/Ai%20studio/services/orchestrator/routes/storage.py) (Accesses missing storage and quota tables)
  * [routes/versions.py](file:///c:/Ai%20studio/services/orchestrator/routes/versions.py) (Accesses missing snapshot tables)
  * [routes/prompt_library.py](file:///c:/Ai%20studio/services/orchestrator/routes/prompt_library.py) (Accesses missing prompt templates)
  * [chinese_vietnamese/queue_worker.py](file:///c:/Ai%20studio/services/orchestrator/chinese_vietnamese/queue_worker.py) (Accesses missing translation batches)
* **Risk:** **High**. If Drizzle migrations are run or SQL migrations are deployed on a clean PostgreSQL environment, these tables will not be created. Calling prompt library, file upload, version snapshots, or translation batch endpoints will result in database execution crashes (`Relation "..." does not exist`).

---

## 2. Workspace Member Role Mismatches (Case & Enum Drift)

There is a severe capitalization and allowed-value mismatch for the workspace member roles across different layers of the application.

* **Database Migration Constraint:** `001_initial_schema.sql` enforces capitalized roles via a check constraint:
  `CHECK (role IN ('Owner', 'Admin', 'Manager', 'Editor', 'Translator', 'Voice Actor', 'Reviewer', 'Guest'))`
* **Pydantic Validation:** `InviteMember` (defined in `schemas.py`) expects a lowercase role and validates it using:
  `role: str = Field("editor", pattern="^(admin|manager|editor|reviewer)$")`
* **ORM Defaults:** Both `models.py` (`WorkspaceMember`) and Drizzle `schema.ts` default the role to lowercase `"editor"`.
* **Backend Authorization Logic:** `routes/projects.py` and `routes/enterprise.py` check roles in capitalized format, e.g., `membership.role not in ["Owner", "Admin"]` or `membership.role in ["Reviewer", "Guest"]`.

### Impact & Affected Files
* **Affected Files:**
  * [001_initial_schema.sql](file:///c:/Ai%20studio/packages/db/migrations/001_initial_schema.sql#L63-L65)
  * [schemas.py](file:///c:/Ai%20studio/services/orchestrator/schemas.py#L223)
  * [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py#L34)
  * [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts#L55)
  * [routes/projects.py](file:///c:/Ai%20studio/services/orchestrator/routes/projects.py#L49)
  * [routes/enterprise.py](file:///c:/Ai%20studio/services/orchestrator/routes/enterprise.py#L181)
* **Risk:** **High**. 
  1. Inviting a user through the API sends a lowercase role (e.g. `'editor'`), which fails the PostgreSQL `chk_wm_role` check constraint, causing the transaction to fail.
  2. If constraints are bypassed, the backend checks for capitalized `"Editor"` or `"Admin"`. Lowercase `"editor"` fails authorization guards, preventing legitimate workspace access.

---

## 3. Discarded User Registration Names (Field Drift)

* **Frontend Action:** The frontend registration form collects a `name` string and calls `register(email, password, name)` which submits a JSON payload containing `name` to the `/auth/register` API.
* **Pydantic Validator:** `UserRegister` in `schemas.py` expects `name: str`.
* **Database & ORMs:** Neither the SQL migration `users` table, SQLAlchemy `User` model, nor Drizzle `users` schema define a `name` column.
* **Backend Endpoint:** `/auth/register` in `routes/auth.py` accepts the payload but discards the `name` parameter completely, inserting only `email`, `password_hash`, and `role`.

### Impact & Affected Files
* **Affected Files:**
  * [auth-context.tsx](file:///c:/Ai%20studio/apps/web/src/app/auth-context.tsx#L17)
  * [schemas.py](file:///c:/Ai%20studio/services/orchestrator/schemas.py#L25)
  * [routes/auth.py](file:///c:/Ai%20studio/services/orchestrator/routes/auth.py#L44-L60)
  * [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py#L8)
* **Risk:** **Medium**. Users enter their names during signup expecting it to populate their profiles, but it is silently dropped, meaning names cannot be retrieved or rendered anywhere in the application.

---

## 4. Column Type Mismatch: `characters.voice_profile_id`

* **SQL Migrations & Python ORM:** Define `voice_profile_id` as `VARCHAR(255)` / `String(255)` because voice engines (e.g. ElevenLabs, XTTS) return alphanumeric strings or arbitrary path structures.
* **TypeScript Drizzle ORM:** Defines `voiceProfileId: uuid("voice_profile_id")` which forces a strict UUID constraint.

### Impact & Affected Files
* **Affected Files:**
  * [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts#L81)
  * [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py#L139)
  * [002_projects_characters_scenes.sql](file:///c:/Ai%20studio/packages/db/migrations/002_projects_characters_scenes.sql#L36)
* **Risk:** **High**. If voice profile IDs are non-UUID string tags, Drizzle queries targeting characters will crash during validation.

---

## 5. Column Length Limit Mismatch: `characters.name`

* **Pydantic Validation & Python ORM:** Allow character names up to 255 characters.
* **SQL Migrations & TypeScript Drizzle:** Limit character names to `VARCHAR(100)`.

### Impact & Affected Files
* **Affected Files:**
  * [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts#L79)
  * [002_projects_characters_scenes.sql](file:///c:/Ai%20studio/packages/db/migrations/002_projects_characters_scenes.sql#L33)
  * [schemas.py](file:///c:/Ai%20studio/services/orchestrator/schemas.py#L148)
* **Risk:** **Medium**. Character names between 101 and 255 characters pass API payload validation but cause database execution crashes on insertion.

---

## 6. Missing Column in Migrations: `media_assets.metadata_json`

* **Python ORM:** Defines `metadata_json = Column(JSONB, nullable=True)`.
* **Pydantic Schema:** Defines `metadata_json: Optional[dict] = None`.
* **SQL Migrations & Drizzle Schema:** The `media_assets` table has no `metadata_json` column.

### Impact & Affected Files
* **Affected Files:**
  * [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py#L172)
  * [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts#L186)
  * [003_media_billing_audit.sql](file:///c:/Ai%20studio/packages/db/migrations/003_media_billing_audit.sql#L137)
* **Risk:** **Medium**. Endpoints or workflows trying to read/write generation metadata (such as model configuration, resolution info, etc.) directly into `media_assets.metadata_json` will fail on databases matching the migration schema.

---

## 7. Status Value Defaults on Translation Tables

* **SQL Migrations & Drizzle ORM:** Defaults `status` for translation jobs and segments to `'pending'` (lowercase).
* **Python ORM Models:** Defaults `status` to `"CREATED"` (uppercase).
* **Worker Logic (`queue_worker.py`):** Modifies statuses into uppercase steps (`"PREPROCESSING"`, `"TRANSLATING"`, `"POSTPROCESSING"`, `"QUALITY_CHECK"`, `"COMPLETED"`, `"FAILED"`).

### Impact & Affected Files
* **Affected Files:**
  * [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py#L348)
  * [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts#L355)
  * [006_render_queue.sql](file:///c:/Ai%20studio/packages/db/migrations/006_render_queue.sql#L18)
* **Risk:** **Low**. The database default value will register jobs/segments as `'pending'` but the ORM creates them as `"CREATED"`, resulting in inconsistent initial states.

---

## 8. Test Fixture Database Default Mismatch

* **Test Suite Failure:** `test_sprint4a_translation.py::test_api_prompt_library_crud_and_clone` fails with a Pydantic validation error:
  `fastapi.exceptions.ResponseValidationError: 1 validation error: {'type': 'int_type', 'loc': ('response', 'version'), 'msg': 'Input should be a valid integer', 'input': None}`
* **Explanation:** The database model `PromptTemplate` defines `version = Column(Integer, nullable=False, default=1)`. However, the mock database fixture `mock_db_sprint4a` in `tests/test_sprint4a_translation.py` directly captures and saves instance objects without populating database-level defaults. When Pydantic attempts to serialize the output using `PromptTemplateResponse` (where `version` is a required integer), validation fails because the value is `None`.

### Impact & Affected Files
* **Affected Files:**
  * [test_sprint4a_translation.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_sprint4a_translation.py#L79-L82)
* **Risk:** **High** (Breaks test suite validation).
