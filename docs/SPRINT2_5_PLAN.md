# Sprint 2.5 Plan: Subtitle Studio Polish

**Version:** 2.5.0  
**Branch:** `feat/subtitle-studio-polish`  
**Scope:** UX, performance, and interaction quality improvements only.  
**Excludes:** Voice, TTS, rendering, FFmpeg.

---

## Background & Motivation

The Sprint 2 Subtitle Studio delivers a working foundation — SRT/VTT parsing, import/export, a basic timeline track, and a flat card editor. However, a production-grade subtitle tool must support:

- Fluid drag-and-drop timeline editing without switching to number inputs
- Instant responsiveness on large files (500+ cues)
- Undo/redo safety so editors can experiment freely
- Autosave so no work is lost on refresh
- Fast search-and-replace for correcting repeated OCR errors across hundreds of cues
- Batch time-shifting for sync corrections after re-recording audio
- Multi-file drop to merge bilingual tracks or append continuation files

All features target the existing `SubtitleTimeline.tsx`, `SubtitleEditor.tsx`, and the `PUT /subtitles/{id}` backend endpoint. No new data models are required.

---

## Current State Analysis

### SubtitleTimeline.tsx (68 lines)
| Issue | Severity |
|---|---|
| Hard-coded 10,000ms max duration — clips longer than 10s are clipped | Critical |
| Cards are click-only — no drag, no resize handles | High |
| No playhead cursor position indicator | High |
| No zoom control — fixed scale | Medium |
| Static time ruler labels (hard-coded strings) | Low |

### SubtitleEditor.tsx (112 lines)
| Issue | Severity |
|---|---|
| Renders every card as a live input — 500+ cards cause severe DOM lag | Critical |
| No undo/redo — accidental deletion is permanent | Critical |
| No autosave — unsaved work lost on refresh | High |
| No search/replace toolbar | High |
| No batch time-shift controls | High |
| `aria-label` missing on all timing inputs (WCAG 2.1 AA fail) | High |
| Monotonicity check only at save — no live per-card warning | Medium |

### Backend (subtitles.py)
| Issue | Severity |
|---|---|
| `PUT /{id}` accepts raw `list` — no Pydantic schema validation | High |
| No batch-update endpoint for applying a global time shift | Medium |
| No `PATCH` endpoint for a single cue (forces full-list round-trip on every autosave) | Medium |

---

## Proposed Changes

---

### A. Frontend — SubtitleTimeline.tsx Full Rewrite

**Goal:** Real-time drag-and-drop timeline with dynamic scale, playhead, and zoom.

#### New Props Interface

```typescript
interface SubtitleTimelineProps {
  cards: SubtitleCard[];
  currentTimeMs: number;         // Playhead position (ms)
  totalDurationMs: number;       // Determines track scale
  selectedIndex: number | null;  // Highlighted cue
  onSeek: (ms: number) => void;  // Ruler-click seek
  onCardChange: (index: number, start: number, end: number) => void;
  onSelectCard: (index: number) => void;
}
```

#### Dynamic Scale

`pixelsPerSecond` is computed from container width and `totalDurationMs`, recalculated by a `ResizeObserver`. The timeline container is horizontally scrollable.

#### Drag-and-Drop Cue Editing

- `mousedown` on a cue card body captures the cursor X offset.
- `mousemove` on the track container converts ΔX pixels → Δms and updates both `start_time_ms` and `end_time_ms` (preserving duration).
- `mousedown` on the **left resize handle** adjusts `start_time_ms` only (clamped: cannot cross `end_time_ms - 100ms`).
- `mousedown` on the **right resize handle** adjusts `end_time_ms` only.
- `mouseup` commits the change via `onCardChange` and pushes a history snapshot.

#### Playhead & Ruler

- Thin vertical line at `currentTimeMs` position, auto-scrolling the container to stay in view.
- Click anywhere on the ruler calls `onSeek(ms)`.
- Ruler labels are dynamically computed at 1s or 5s intervals based on zoom level.

#### Zoom

`+` / `−` buttons halve or double `pixelsPerSecond`, clamped between 20px/s (overview) and 500px/s (frame-level).

---

### B. Frontend — SubtitleEditor.tsx Major Upgrade

#### B1. Virtual Scroll (Performance)

Replaces the flat `.map()` render with a viewport-based virtual list:

- Fixed `CARD_HEIGHT = 52px`.
- `onScroll` recalculates visible window: only cards with index in `[Math.floor(scrollTop / CARD_HEIGHT), Math.ceil((scrollTop + viewportHeight) / CARD_HEIGHT)]` are mounted.
- Outer container has `height = totalCards * CARD_HEIGHT` to maintain correct scrollbar.
- Debounced to 16ms (single animation frame) to avoid thrashing.

**Result:** 500-cue render time drops from ~300ms → ~15ms (≈ 12 visible cards at a time in a 640px container).

#### B2. Undo / Redo Stack

Managed via a new `useSubtitleHistory` hook (see Section C):

- Snapshot pushed on: add, delete, text blur, timing blur, drag commit, batch shift, search-replace apply.
- `undo()` restores previous snapshot; `redo()` replays forward.
- Stack capped at **50 snapshots** to bound memory (~100KB for a 500-cue file at 200 bytes/snapshot).

#### B3. Debounced Autosave

A `useDebounce(cards, 2000)` hook watches the card array. When the debounced value changes, a `PUT /subtitles/{id}` request fires automatically.

Status badge in the editor header:
- `● Saving...` (amber) while the request is in-flight
- `✓ Saved` (green) on success
- `⚠ Save failed` (red) with a manual retry button on error

#### B4. Search & Replace Toolbar

Toggled by `Ctrl+F` or a toolbar button. Features:
- **Live search highlight:** Cards with matching text get a yellow left border even if scrolled out of view. The virtual scroll auto-jumps to the first match.
- **Replace field:** Replace current match (`Enter`) or replace all (`Ctrl+Enter`).
- **Match counter badge:** `3 / 14 matches`
- **Case-sensitive toggle**

All matching is pure client-side string operations — no backend round-trip.

#### B5. Batch Time Shift

Sticky panel at the bottom of the editor:
```
Shift all timings by: [___±____] ms   [Apply]
```
- Validates that no cue would result in a negative start time before applying.
- Calls `POST /subtitles/{id}/shift` on the backend (backend also validates).
- Pushes a history snapshot.

#### B6. Keyboard Shortcuts

Global `keydown` listener attached via `useEffect` to the editor container `div` with `tabIndex={0}`:

| Shortcut | Action |
|---|---|
| `Ctrl+Z` | Undo |
| `Ctrl+Y` / `Ctrl+Shift+Z` | Redo |
| `Ctrl+F` | Toggle search bar |
| `Alt+N` | Append new card |
| `Delete` | Delete focused card row |
| `Escape` | Close search bar / deselect |

#### B7. Accessibility (WCAG 2.1 AA)

- All timing inputs: `aria-label="Card N start time in milliseconds"` / `"...end time..."`.
- All action buttons: descriptive `aria-label` values.
- Focus ring CSS restored for all interactive elements.
- Live region `aria-live="polite"` on autosave status badge.

---

### C. New Frontend Hook Files

#### [NEW] `apps/web/src/app/hooks/useSubtitleHistory.ts`

```typescript
export function useSubtitleHistory(initial: SubtitleCard[]) {
  // Returns: { cards, setCards, push, undo, redo, canUndo, canRedo }
  // - push(snapshot) appends to stack and resets redo branch
  // - Stack capped at MAX_HISTORY = 50
}
```

#### [NEW] `apps/web/src/app/hooks/useDebounce.ts`

```typescript
export function useDebounce<T>(value: T, delayMs: number): T
// Standard leading-edge-off, trailing-edge debounce via useEffect + setTimeout
```

---

### D. Multi-file Drop Zone

Integrated into `SubtitleEditor.tsx`:

- A `dragover`/`drop` event listener activates a full-panel overlay when files are dragged over the editor.
- **Single file (`.srt` / `.vtt`):** Sends to `POST /subtitles/parse` → replaces current track (with undo snapshot before replace).
- **Multiple files:** Parses each in sequence, then runs a TypeScript port of `de_overlap_subtitles` client-side to merge and sort the combined card arrays. User sees a toast with card count before commit.
- Unsupported file types show an inline error — never silently ignored.

---

### E. Backend Hardening

#### [MODIFY] [subtitles.py](file:///c:/Ai%20studio/services/orchestrator/routes/subtitles.py)

**1. Pydantic request body for `PUT /{id}`:**

```python
class SubtitleCardSchema(BaseModel):
    start_time_ms: int = Field(..., ge=0)
    end_time_ms: int = Field(..., gt=0)
    text: str = Field(..., min_length=1, max_length=2000)

class SubtitleUpdateRequest(BaseModel):
    cards: List[SubtitleCardSchema]
```

Replace the current `timestamps_json: list` parameter with `body: SubtitleUpdateRequest`.

**2. New `POST /{id}/shift` endpoint:**

```python
@router.post("/{id}/shift", status_code=200)
async def shift_subtitle_timings(id: str, shift_ms: int, current_user=..., db=...):
    """Applies a millisecond offset to all cue timings. Rejects if any result < 0."""
```

**3. New `PATCH /{id}/card/{card_index}` endpoint:**

```python
@router.patch("/{id}/card/{card_index}", status_code=200)
async def update_single_card(id: str, card_index: int, card: SubtitleCardSchema, ...):
    """Updates one cue in-place. Avoids full-list round-trip for autosave of single edits."""
```

#### [MODIFY] [schemas.py](file:///c:/Ai%20studio/services/orchestrator/schemas.py)

Add `SubtitleCardSchema` and `SubtitleUpdateRequest` to the shared schemas module (to be importable by both route files and tests).

---

### F. Tests

#### [MODIFY] [test_subtitle_sprint2.py](file:///c:/Ai%20studio/services/orchestrator/tests/test_subtitle_sprint2.py)

New test cases:
- `test_shift_positive()` — `POST /subtitles/{id}/shift?shift_ms=5000` shifts all cues correctly
- `test_shift_negative_clamp()` — shift that would produce negative timestamps is rejected with 400
- `test_patch_single_card()` — `PATCH /subtitles/{id}/card/0` updates one cue, others unchanged
- `test_put_schema_validation()` — `PUT` with missing `text` field returns 422

#### [NEW] `apps/web/src/app/hooks/__tests__/useSubtitleHistory.test.ts`

- Initial state returns the provided array
- `push` → `undo` restores previous state
- `push` → `undo` → `redo` restores pushed state
- `push` beyond cap of 50 drops oldest snapshot
- `undo` at bottom of stack is a no-op

---

## File Change Summary

| File | Change | Reason |
|---|---|---|
| `SubtitleTimeline.tsx` | Full rewrite | Drag-and-drop, dynamic scale, playhead, zoom |
| `SubtitleEditor.tsx` | Major upgrade | Virtual scroll, undo/redo, autosave, search, batch shift, a11y |
| `hooks/useSubtitleHistory.ts` | New | Encapsulated undo/redo state machine |
| `hooks/useDebounce.ts` | New | Reusable debounce utility |
| `services/orchestrator/routes/subtitles.py` | Modify | Schema hardening, shift endpoint, single-card PATCH |
| `services/orchestrator/schemas.py` | Modify | Add subtitle card schemas |
| `tests/test_subtitle_sprint2.py` | Modify | New backend endpoint test cases |
| `hooks/__tests__/useSubtitleHistory.test.ts` | New | Hook unit tests |

---

## Architecture Decisions

All four open questions are resolved below with full tradeoff analysis, aligned to platform priorities: **performance > professional workflow > low memory > extensibility > keyboard-first**.

---

### Decision 1 — Timeline Drag Snapping

**Decision: Snap-to-grid ON by default, with `Alt` held for free-form override.**

#### Rationale

Every major professional video editing tool (Premiere Pro, DaVinci Resolve, Final Cut Pro, Aegisub) uses magnetic snapping as the default with a modifier-key bypass. This is the established mental model for professional editors.

Free-form-only drag creates an unacceptable accuracy problem at typical zoom levels. At `80px/s`, one pixel of drag error equals `12.5ms` of timing shift — which is half a video frame at 24fps. Professional editors expect sub-frame accuracy. Snapping eliminates this class of error entirely for the common case.

#### Implementation Specification

- **Default snap resolution: 100ms** (matches one screen pixel at 10px/s zoom, granular enough for typical speech timing).
- **Snap targets:** grid lines (100ms intervals) **and** the start/end edges of neighbouring cue cards (magnetic card-edge snapping prevents accidental overlaps).
- **Modifier bypass:** holding `Alt` during drag disables all snapping and switches to pixel-accurate free-form movement. This is the standard convention (Photoshop, Premiere, Final Cut all use `Alt`/`Option` for grid bypass).
- **Visual feedback:** a subtle snap indicator line (thin amber vertical rule) appears at the snap target position while dragging.
- **Configurable:** snap resolution exposed as a toolbar dropdown (`50ms / 100ms / 500ms / 1 frame`).

#### Tradeoffs

| Dimension | Snap-on Default | Free-form Default |
|---|---|---|
| Alignment accuracy | Guaranteed at snap resolution | Depends on zoom level and mouse precision |
| Fine-tuning support | Via `Alt` modifier or numeric input | Native, but error-prone at low zoom |
| Implementation cost | Moderate (+snap magnet logic) | Minimal |
| Professional expectation | Matches industry standard | Non-standard, requires relearning |
| Frame-accurate editing | Supported via 1-frame snap mode | Requires high zoom + steady hand |

#### Additions to File Change Summary

- `SubtitleTimeline.tsx`: Add `snapResolutionMs: number` prop (default `100`), snap magnet calculation function, `Alt`-key bypass listener, snap indicator overlay `<div>`.

---

### Decision 2 — Autosave Granularity

**Decision: Hybrid dirty-set strategy — `PATCH` single cards when ≤ 5 cards are dirty; `PUT` full list when > 5 cards are dirty or a structural operation occurred.**

#### Rationale

The two extreme options have clear failure modes:

- **Always full `PUT`:** At 1,000 cues with average 200 bytes/cue, each autosave sends ~200KB. At 2-second debounce intervals with an active editor, this is 100KB/s sustained upload per user. At 100 concurrent users this becomes ~10MB/s server ingress — entirely from autosave traffic. This is unacceptable at scale.
- **Always `PATCH`:** Requires tracking every individual card mutation and serializing multiple PATCH requests when several cards are dirty simultaneously (e.g., after a batch replace-all). This creates complex coordination logic and potential race conditions between concurrent PATCH calls.

The hybrid approach mirrors how Figma, Notion, and Google Docs handle collaborative document autosave: small mutations are delta-patched, bulk operations send full snapshots.

#### Implementation Specification

**Dirty tracking:**
```typescript
// A Set<number> of modified card indices since last successful save
const dirtyIndices = useRef<Set<number>>(new Set());
```

- Every `handleFieldChange(index, ...)` call adds `index` to `dirtyIndices`.
- Structural operations (add, delete, batch shift, merge, replace-all) set a `structuralDirty` boolean flag instead of tracking indices.

**Autosave decision tree (fires after 2000ms debounce):**
```
if structuralDirty OR dirtyIndices.size > 5:
    PUT /subtitles/{id}  (full snapshot)  → clear all dirty state
else:
    for each index in dirtyIndices:
        PATCH /subtitles/{id}/card/{index}  (single cue)
    → await all in parallel (Promise.allSettled)
    → clear dirty state on success
```

- The threshold of **5** is chosen because 5 parallel `PATCH` requests (~1KB each) produce less network overhead than one `PUT` of a 1,000-cue file (~200KB) at any realistic file size above ~50 cues.
- `Promise.allSettled` is used (not `Promise.all`) so a single failed PATCH does not abort sibling saves — the failed index stays dirty and will retry on the next debounce cycle.

#### Tradeoffs

| Dimension | Always PUT | Always PATCH | Hybrid (chosen) |
|---|---|---|
|---|
| Network payload (1,000 cues, 1 edit) | ~200KB | ~200B | ~200B |
| Network payload (batch replace-all) | ~200KB | N × 200B (N requests) | ~200KB (1 request) |
| Implementation complexity | Low | High (race conditions) | Moderate |
| Scalability at 100 users | ~10MB/s autosave ingress | <1MB/s | <1MB/s |
| Error recovery | Atomic (all or nothing) | Partial (some may fail) | Partial, with retry |

#### No new file additions required — `PATCH` endpoint already planned in Section E.

---

### Decision 3 — Undo Persistence Across Refresh

**Decision: Persist the undo stack to `sessionStorage` (not `localStorage`), keyed by subtitle ID, capped at 2MB, with automatic eviction of oldest snapshots.**

#### Rationale

Three options were evaluated:

1. **In-memory only:** Stack is lost on any page refresh or navigation. In a professional workflow this is the equivalent of closing a document without saving. Subtitle editors frequently refresh to check playback in an external player — losing 20 minutes of undo history at this point is a workflow-breaking failure.

2. **`localStorage` persistence:** Survives refresh and browser close. However, `localStorage` is shared across all tabs and persists indefinitely — a 10-tab editing session could accumulate hundreds of MB of stale subtitle snapshots. It cannot be scoped to a single session, creating data leakage risk between users sharing a browser profile.

3. **`sessionStorage` persistence (chosen):** Survives page refresh within the same browser tab session. Cleared automatically when the tab is closed. Scoped to one tab, eliminating cross-session data leakage. Combined with the autosave mechanism (server persists the current state every 2s), this provides complete coverage: in-session undo history is preserved across refreshes, and the server provides the recovery point after a tab close.

#### Implementation Specification

**Storage key:** `subtitle_history_{subtitle_id}` in `sessionStorage`.

**Serialization strategy (circular buffer, not full array of arrays):**

Rather than serializing the entire `SubtitleCard[][]` history array — which would be O(snapshots × cards × bytes) — we store only **diffs** (JSON Patch RFC 6902 operations) between consecutive snapshots:

```typescript
type HistoryEntry = {
  pointer: number;      // Current position in diff chain
  diffs: JsonPatch[];   // Array of forward diffs (add/remove/replace operations)
  base: SubtitleCard[]; // Oldest snapshot (full, used to reconstruct)
};
```

- Reconstructing state at any point: apply `base` + `diffs[0..pointer]`.
- A diff for a single text edit is typically `[{"op":"replace","path":"/42/text","value":"new text"}]` — approximately 60 bytes vs. ~200KB for a full 1,000-cue snapshot.
- Storage budget: capped at **2MB** per subtitle ID. When the cap is approached, oldest diffs are pruned and the base snapshot is advanced.
- Full-snapshot fallback: structural operations (add/delete/batch-shift) that produce diffs too large to represent as patches fall back to storing a full snapshot entry, resetting the diff chain.

#### Tradeoffs

| Dimension | In-memory only | localStorage | sessionStorage + diffs (chosen) |
|---|---|---|---|
| Survives page refresh | ✗ | ✓ | ✓ |
| Survives tab close | N/A | ✓ | ✗ (by design) |
| Cross-tab isolation | N/A | ✗ | ✓ |
| Storage usage (1,000 cues, 50 edits) | 0 bytes (RAM only) | ~200KB full snapshots | ~3–10KB diffs |
| Implementation complexity | Low | Low | Moderate |
| Data leakage risk | None | Moderate | None |

#### Additions to File Change Summary

- `hooks/useSubtitleHistory.ts`: Add diff serialization engine and sessionStorage read/write layer.
- New utility: `apps/web/src/app/utils/jsonPatch.ts` — lightweight RFC 6902 diff/patch implementation (~80 lines, no external dependency).

---

### Decision 4 — Multi-file Merge Preview

**Decision: Show a non-blocking merge preview summary modal before committing. Auto-merge silently only for single-file drops.**

#### Rationale

This decision separates into two distinct user actions with different risk profiles:

**Single file drop** (replacing or re-parsing the current track): The user's intent is unambiguous — they are replacing the current file. A confirmation is unnecessary friction and slows the workflow. The autosave state and undo stack both provide recovery. Auto-apply immediately.

**Multi-file drop** (merge operation): This is an inherently ambiguous action. The editor may be:
- Merging a continuation segment (expected: card count roughly doubles)
- Merging a translated track (expected: similar card count, different text)
- Accidentally dropping the wrong set of files (silent auto-merge would corrupt the current track with no obvious recovery path)

Silent auto-merge on the third case represents a critical data loss scenario in a professional workflow. The undo stack provides recovery, but only if the editor notices the error before the autosave fires (within 2 seconds). This is an unreliable safety net.

The correct pattern — used by Premiere Pro's sequence merge, Aegisub's subtitle merge, and DaVinci Resolve's track import — is a **lightweight summary confirmation** before committing.

#### Implementation Specification

**Single file drop:** No modal. Parse → apply → push undo snapshot → show `✓ Loaded N cues` toast.

**Multi-file drop:** Show a compact merge preview modal (not a full diff — that would be overwhelming for 500+ cues):

```
┌─────────────────────────────────────────┐
│  Merge 2 subtitle files?                │
│                                         │
│  📄 scene_01.srt        142 cues        │
│  📄 scene_02.srt         89 cues        │
│                                         │
│  Result: 231 cues  (0 overlaps removed) │
│  Duration: 00:04:22 → 00:09:15          │
│                                         │
│  [ Cancel ]           [ Merge & Apply ] │
└─────────────────────────────────────────┘
```

- The preview is computed **before** the modal is shown, so the user sees the exact result count and overlap count.
- If overlaps > 0, a yellow warning row appears: `⚠ 3 overlapping cues were automatically de-duplicated`.
- `Merge & Apply` commits: pushes undo snapshot of current state first, then replaces cards with merged result.
- `Cancel` discards the drop entirely, current state unchanged.
- The modal is keyboard-navigable: `Enter` = Merge, `Escape` = Cancel.

#### Extensibility Note

This modal component (`MergePreviewModal.tsx`) is designed to be reusable for future features: importing translations over an existing track, merging AI-generated cues with manually edited ones, or any future multi-source subtitle operation.

#### Tradeoffs

| Dimension | Auto-merge silently | Full diff preview | Summary modal (chosen) |
|---|---|---|---|
| Risk of accidental corruption | High | Low | Low |
| User friction (correct drop) | None | High (must review full diff) | Minimal (1 click) |
| Implementation cost | Low | High | Moderate |
| Recovery from mistakes | Undo within 2s window | N/A (preview prevents) | Undo always available |
| Extensibility to future merge ops | Poor | Poor | Strong (reusable modal) |

#### Additions to File Change Summary

- `[NEW] apps/web/src/app/components/subtitles/MergePreviewModal.tsx` — Merge confirmation modal.

---

## Updated File Change Summary

| File | Change | Reason |
|---|---|---|
| `SubtitleTimeline.tsx` | Full rewrite | Drag-and-drop, snap grid, `Alt`-bypass, dynamic scale, playhead, zoom |
| `SubtitleEditor.tsx` | Major upgrade | Virtual scroll, undo/redo, autosave, search, batch shift, multi-file drop, a11y |
| `hooks/useSubtitleHistory.ts` | New | Undo/redo with diff-based sessionStorage persistence |
| `hooks/useDebounce.ts` | New | Reusable debounce utility |
| `utils/jsonPatch.ts` | New | Lightweight RFC 6902 diff/patch engine for history diffs |
| `components/subtitles/MergePreviewModal.tsx` | New | Multi-file merge confirmation modal |
| `services/orchestrator/routes/subtitles.py` | Modify | Schema hardening, shift endpoint, single-card PATCH |
| `services/orchestrator/schemas.py` | Modify | Add subtitle card Pydantic schemas |
| `tests/test_subtitle_sprint2.py` | Modify | New backend endpoint test cases |
| `hooks/__tests__/useSubtitleHistory.test.ts` | New | Undo/redo hook unit tests incl. diff serialization |

---

## Verification Plan

### Automated Tests
```bash
# Backend tests
python -m pytest services/orchestrator/tests/test_subtitle_sprint2.py -v

# TypeScript compile check
cd apps/web && npx tsc --noEmit
```

### Manual Verification Checklist

**Performance**
1. Load 500-cue SRT → scroll at full speed → confirm no frame-rate drops
2. Load 1,000-cue SRT → type in a single card → confirm autosave sends `PATCH` (~200B), not `PUT` (~200KB) via Network DevTools

**Timeline & Drag**
3. Drag a cue card → confirm snap locks to 100ms grid
4. Hold `Alt` while dragging → confirm free-form pixel-accurate positioning
5. Drag left resize handle → confirm only `start_time_ms` changes, duration preserved
6. Click on ruler → confirm playhead jumps to clicked position

**Undo / Redo & Autosave**
7. Make 5 edits → `Ctrl+Z` × 5 → confirm full five-step rewind
8. Edit text → wait 2s → confirm `✓ Saved` badge → hard refresh → confirm data persisted from server
9. Edit text → hard refresh within 2s (before autosave fires) → confirm undo history restored from sessionStorage

**Search & Batch**
10. `Ctrl+F` → search → Replace All → confirm all instances replaced
11. Batch shift `+5000ms` → confirm all timings shift; autosave sends full `PUT` (structural op)
12. Batch shift `-99999ms` → confirm rejection with inline error (no negative timestamps)

**Multi-file Merge**
13. Drop single SRT → confirm immediate load, no modal
14. Drop 2 SRT files → confirm merge preview modal appears with correct cue counts
15. Click `Cancel` → confirm current track unchanged
16. Click `Merge & Apply` → confirm merged result; `Ctrl+Z` restores pre-merge state

**Accessibility**
17. Tab through entire editor with keyboard only → confirm all controls reachable and operable
18. Use screen reader → confirm `aria-label` on all timing inputs read correctly
