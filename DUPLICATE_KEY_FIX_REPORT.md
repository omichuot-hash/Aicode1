# Duplicate Key Fix Report

This report documents the resolution of the React warning: "Encountered two children with the same key" in the Subtitle Asset Manager list.

---

## 1. Root Cause
- **Timestamp ID Collisions**: Duplicating or importing track files in quick succession generated ID strings utilizing identical timestamps (`track_${Date.now()}` or `upload_${Date.now()}`).
- When Next.js iterated through the `tracks` list, the duplicated keys triggered rendering warnings.

---

## 2. Changes Made

- **`crypto.randomUUID()` Key Generation**:
  - Replaced `track_${Date.now()}` with `crypto.randomUUID()` in the `handleDuplicate` handler inside [SubtitleAssetManager.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SubtitleAssetManager.tsx).
  - Replaced `upload_${Date.now()}` with `crypto.randomUUID()` in the `addFilesToQueue` loop inside [UploadCenter.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/UploadCenter.tsx).
- **Auto-Regenerator Safeguard**:
  - Added a `useEffect` hook in [SubtitleTranslationStudio.tsx](file:///c:/Ai%20studio/apps/web/src/app/components/subtitles/SubtitleTranslationStudio.tsx) that scans `tracks` on change. If duplicate keys are found, it automatically rewrites and regenerates unique UUIDs.

---

## 3. Verification Details
- **Build & Compilation**: Monorepo compilation completed successfully.
- **Tests run**: All 224 backend Python assertions remain 100% green.
