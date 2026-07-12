# Engineering Plan: Sprint 8 - AI Script Studio

This engineering plan details the technical architecture, database schemas, API endpoints, state management, testing rules, and migration checklist to implement the AI Script Studio.

---

## 1. Technical Architecture

AI Script Studio coordinates screenplay text parsing using the Fountain formatting standard, enabling writers to manage character cues, script beats, scenes, and revision histories.

```mermaid
graph TD
    A[Fountain Screenplay Editor] -->|Auto-save / Debounce| B[State Manager: Undo/Redo Engine]
    A -->|AI Action trigger| C[AI Rewrite Panel]
    C -->|POST /api/v1/scripts/id/rewrite| D[LLM Proxy Service]
    B -->|Synchronizes draft| E[POST /api/v1/scripts/id/save]
    E -->|Write to DB| F[(scripts / script_versions Tables)]
    A -->|Refreshes splits| G[Fountain Markdown Parser]
    G -->|Generates lists| H[Script Outline Sidebar]
```

---

## 2. Database Changes (Drizzle & SQLAlchemy)

### 2.1 Scripts Table (`scripts`)
Stores the main screenplay content in Fountain markdown format.
- `id`: UUID (Primary Key)
- `project_id`: UUID (Foreign Key to `projects.id`)
- `fountain_content`: TEXT (Default "")
- `version`: INTEGER (Default 1)
- `created_at`: TIMESTAMP
- `updated_at`: TIMESTAMP

### 2.2 Script Versions Table (`script_versions`)
Manages revision history for backups and comparison diffs.
- `id`: UUID (Primary Key)
- `script_id`: UUID (Foreign Key to `scripts.id`)
- `fountain_content`: TEXT
- `version`: INTEGER
- `description`: VARCHAR(255) (e.g. "Auto-saved backup", "AI Expand Tone")
- `created_at`: TIMESTAMP

### 2.3 Script Comments Table (`script_comments`)
Enables collaborative review and feedback on lines of the screenplay.
- `id`: UUID (Primary Key)
- `script_id`: UUID (Foreign Key to `scripts.id`)
- `user_id`: UUID (Foreign Key to `users.id`)
- `line_number`: INTEGER (Line index in editor)
- `comment_text`: TEXT
- `created_at`: TIMESTAMP

---

## 3. API Design

### 3.1 Save Screenplay Draft
- **Route:** `POST /api/v1/scripts/{id}/save`
- **Request Body:**
```json
{
  "fountain_content": "INT. SPACESHIP CONTROL DECK - NIGHT\n\nZEPHYR enters holding a glowing map.",
  "version_description": "Auto-saved backup"
}
```
- **Response JSON:**
```json
{
  "script_id": "script_uuid",
  "version": 4,
  "status": "saved",
  "updated_at": "2026-07-05T08:15:00Z"
}
```

### 3.2 Fetch Screenplay Revision Diffs
- **Route:** `GET /api/v1/scripts/{id}/versions`
- **Response JSON:**
```json
{
  "versions": [
    { "version": 3, "description": "AI Expand Tone", "created_at": "2026-07-05T08:10:00Z" },
    { "version": 2, "description": "Manual draft editing", "created_at": "2026-07-05T08:05:00Z" }
  ]
}
```

### 3.3 AI Rewrite Assistance
- **Route:** `POST /api/v1/scripts/{id}/ai-action`
- **Request Body:**
```json
{
  "action": "rewrite" | "expand" | "shorten" | "tone_adjustment",
  "target_text": "Zephyr is walking inside the control deck holding a map.",
  "tone_profile": "dramatic" | "sci-fi tension" | "comic relief"
}
```
- **Response JSON:**
```json
{
  "original_text": "Zephyr is walking inside the control deck holding a map.",
  "suggested_text": "Zephyr strides into the control deck, his eyes fixed on the pulsing holo-map."
}
```

---

## 4. Frontend Component Layout & State Management

### 4.1 UI Components
1. **ScriptOutline.tsx (Sidebar):** Renders dynamic list nodes parsing Fountain scene headers (`INT.` / `EXT.`) and beats. Clicking an item scrolls the editor directly to that block index.
2. **ScreenplayEditor.tsx (Canvas):** High-performance editor console supporting Fountain syntax styling, inline comments overlay chips, and floating selection buttons for AI actions.
3. **AIActionPanel.tsx (Floating Menu):** Context panel presenting AI rewrite, expand, and shorten templates.

### 4.2 State Management & History
- **Undo / Redo Buffers:** Keep local memory stacks (`past`, `present`, `future`) capturing script changes.
- **Auto-Save Manager:** Debounces changes (e.g. 2 seconds idle delay) before triggering backend save actions.

---

## 5. Testing & Verification

### 5.1 Unit Tests
- Fountain parser validators converting headers, dialogue segments, and parenthetical instructions to structured outline objects.
- Undo/redo state reducer test suites.

### 5.2 Integration Tests
- Verify role permissions (Reviewers can post comments but cannot save scripts or execute AI rewrites).
- Parallel rewrite requests queue verification.

---

## 6. Migration Plan
1. **Drizzle Migration:** Run `npm run db:generate` and `npm run db:migrate` in `/packages/db` compiling scripts schemas.
2. **SQLAlchemy Models Sync:** Align Python `models.py` definitions.
3. **Seed Database:** Inject basic default Fountain screenplay guides into test workspaces.
