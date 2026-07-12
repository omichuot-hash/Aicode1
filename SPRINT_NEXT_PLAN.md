# Engineering Plan: Sprint 7 - Subtitle Enterprise QA & Analytics

This document outlines Sprints 7 objectives, focusing on live reading speeds, automated quality checks, and speaker-color mappings.

---

## 1. Goals
- **Analytics:** Implement live CPS (Characters Per Second) and WPM (Words Per Minute) calculations to gauge subtitle readability constraints.
- **Quality Control (QC):** Build a background scanner identifying overlapping cue cards, line count alerts, and formatting gaps.
- **Color Mappings:** Enforce unique text color tags based on speaker mappings.

---

## 2. Scope & Boundaries
- Limit QC scanning to: Time-overlapping, Line count > 2 lines, CPS limits (> 20 chars/sec), and minimum gap timings (< 100ms).
- Subtitle styling overrides will render inline color tags.

---

## 3. Estimated Files Affected

### Database Layer
- [MODIFY] [schema.ts](file:///c:/Ai%20studio/packages/db/src/schema.ts) – Declare `speaker_color_mappings` json properties.
- [MODIFY] [models.py](file:///c:/Ai%20studio/services/orchestrator/models.py) – Sync SQL Alchemy fields.

### Backend Routing Layer
- [MODIFY] [schemas.py](file:///c:/Ai%20studio/services/orchestrator/schemas.py) – Add `QCCheckResponse` validation schema models.
- [MODIFY] [subtitles.py](file:///c:/Ai%20studio/services/orchestrator/routes/subtitles.py) – Expose `GET /subtitles/{id}/qc` scanner endpoints.
- [NEW] [test_subtitle_qc.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_subtitle_qc.py) – Pytest files checking threshold triggers.

### Frontend Presentation Layer
- [MODIFY] [SubtitleEditor.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SubtitleEditor.tsx) – Expose CPS/WPM warning chips next to editing rows.
- [NEW] [QCOverlay.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/QCOverlay.tsx) – Ingest quality warning logs sidebar console.
- [MODIFY] [page.tsx](file:///c:/Ai%20studio/apps/web/src/app/page.tsx) – Connect QC callbacks and alerts.

---

## 4. Specific System Changes

### 4.1 QC Calculations
- **CPS (Characters Per Second):**
  $$\text{CPS} = \frac{\text{len}(\text{Text})}{\text{Duration in seconds}}$$
- **WPM (Words Per Minute):**
  $$\text{WPM} = \frac{\text{len}(\text{Text.split()})}{\text{Duration in minutes}}$$

---

## 5. Verification & Testing Requirements
- Pytest cases verifying QC scanner rule failures (overlap, line counts, extreme CPS).
- `npx tsc --noEmit` and `npm run build` compilation checks.

---

## 6. Implementation Sequence & Order
1. **Scanners Core:** Implement calculations logic on the backend.
2. **REST Endpoint:** Expose `/subtitles/{id}/qc` analysis route.
3. **Pytest validation:** Write unit tests checking all rules.
4. **Editor UI overlays:** Add CPS/WPM live counters inside `SubtitleEditor.tsx`.
5. **QC Warnings sidebar:** Develop `QCOverlay.tsx` panel.
6. **Dashboard integrations:** Wire widgets in `page.tsx` and run Next.js compilation.
