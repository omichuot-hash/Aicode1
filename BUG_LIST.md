# Production Bug List

This log tracks resolved bugs and remaining low-priority issues.

---

## 1. Critical & High Priority Bugs (All Resolved)

- **Next.js Dev Server 500 Startup crash**: Resolved by purging `.next` build cache folders before running `next dev`.
- **Encountered two children with the same key React Warning**: Fixed by replacing timestamp-based track ID generation logic with unique UUIDs (`crypto.randomUUID()`) and adding an automatic regenerator safeguard hook.
- **Missing closing bracket typo**: Fixed closing brackets syntax around the modal overlays in `SubtitleTranslationStudio.tsx`.

---

## 2. Low-Priority Outstanding Observations

- **Waveform Drawing Accuracy**: SVG audio waveform tracks seek positions sequentially; high-fidelity PCM audio waveforms will be rendered in subsequent minor version updates.
