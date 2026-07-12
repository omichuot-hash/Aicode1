# Engineering Plan: Sprint 6 Phase 3 - Subtitle Enterprise QA Dashboard & Tools

This engineering plan details the technical architecture, user interface flow, API design, database schemas, and implementation checklist for the final phase of Subtitle Studio Enterprise.

---

## 1. Technical Architecture

The QA Dashboard uses a real-time scanner that analyzes timing cards both client-side (for instant feedback) and server-side (for project-wide audit metrics).

```mermaid
graph TD
    A[SubtitleEditor.tsx] -->|Timer Edits| B[Client-Side QC Parser]
    B -->|Instantly updates| C[CPS/WPM Warnings & Chips]
    A -->|Select / Jump| D[QCDashboard.tsx Sidebar]
    D -->|Calls via Axios| E[GET /api/v1/subtitles/id/qc]
    E -->|Runs rule engine| F[REST Endpoint]
    F -->|Line splits, spelling, BLEU| G[AI Translation Quality Analyzer]
```

### Key Engineering Features
1. **Semantic Line Splitter:** Auto-suggests line break points using linguistic boundaries (e.g., after commas, conjunctions, or sentence breaks) to ensure text fits inside standard 35-42 character limits.
2. **Timing Conflict Scanner:** Background validation checking for overlapping start times and short gaps (< 100ms) between cue markers.
3. **Keyboard Shortcut Manager:** Document level keyboard hook system capturing hotkeys to bypass mouse drag requirements during timing adjustments.

---

## 2. User Interface (UI) Flow

1. **Dashboard Toggle:** Users click the "QC Dashboard" button inside the editor header to open the right sidebar panel (`QCDashboard.tsx`).
2. **QC Summary Table:** Lists all warning flags categorized by Severity (`Error` | `Warning`), Rule Type (`Overlaps`, `Excessive CPS`, `Auto-Split Suggestion`), and Subtitle Index.
3. **Timeline Sync Navigation:** Double-clicking any alert card in the list automatically updates the playhead current time coordinates (`currentTimeMs`) and scrolls the card list straight to the targeted index!
4. **Quick Actions:** Next to "Auto-Split Suggestion" rows, a "Split Line" button applies semantic `\n` line breaks instantly.

---

## 3. API Design

### 3.1 Run Subtitle QC Audit & AI Quality Scores
- **Route:** `GET /api/v1/subtitles/{id}/qc`
- **Response Headers:** `Cache-Control: no-cache`
- **Response JSON:**
```json
{
  "subtitle_id": "sub_uuid",
  "warning_count": 5,
  "warnings_list": [
    {
      "cue_index": 2,
      "rule_type": "high_cps",
      "message": "Characters Per Second (24.5) exceeds threshold limit (20.0).",
      "severity": "error"
    },
    {
      "cue_index": 3,
      "rule_type": "line_length_excess",
      "message": "First line has 48 characters, exceeding the max 42 character limit.",
      "severity": "warning",
      "suggestions": ["Auto line-break: split text at index 22"]
    }
  ],
  "translation_quality_score": 94.2
}
```

### 3.2 Fetch Semantic Line Break Suggestions
- **Route:** `GET /api/v1/subtitles/{id}/auto-split`
- **Response JSON:**
```json
{
  "subtitle_id": "sub_uuid",
  "suggestions": [
    {
      "cue_index": 12,
      "original_text": "This is a very long caption card that lacks any proper line breaks to fit cinematic frames.",
      "suggested_text": "This is a very long caption card\nthat lacks any proper line breaks to fit."
    }
  ]
}
```

---

## 4. Database Changes

No migration scripts are needed. We will expand the subtitle profile parameter options inside the `speaker_color_mappings` structure, or store them inside project configurations:
- **`max_chars_per_line`**: Integer (Default: 42)
- **`max_cps`**: Double (Default: 20.0)
- **`min_gap_ms`**: Integer (Default: 100)

---

## 5. Implementation Checklist

### Phase 3.1: API Endpoints (Backend)
- [ ] Add line split logic inside `subtitle_parser.py` splitting long strings semantically.
- [ ] Add `GET /subtitles/{id}/auto-split` endpoint returning split options.
- [ ] Incorporate simple BLEU/BERT style calculation mock comparing original language scripts vs translations.

### Phase 3.2: Analytics Dashboard (Frontend UI)
- [ ] Build the warning overlay panel component in `QCDashboard.tsx`.
- [ ] Wire shortcuts listeners inside `SubtitleEditor.tsx` (`Space` for play/pause, `Alt+N` for new cards, `Alt+D` to delete).
- [ ] Implement double-click jumping coordinates sync.

---

## 6. Risks & Estimated Complexity

- **Timeline Sync Jumps:** Rapid scroll coordinates jumps during virtual list loops can desync.
  - *Mitigation:* Debounce scroll updates during playhead time-change seeks.
- **Complexity:** **Medium** (Standard React layout rendering, logic checks, hotkeys).
