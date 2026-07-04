/**
 * Backward-compatibility re-export.
 * The upgraded SubtitleEditor now lives at components/SubtitleEditor.tsx.
 * This file re-exports it so any existing imports of
 * "components/subtitles/SubtitleEditor" continue to work unchanged.
 */
export { SubtitleEditor } from "../SubtitleEditor";
