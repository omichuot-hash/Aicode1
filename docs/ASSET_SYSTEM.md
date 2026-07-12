# Platform Service: Unified Asset Management System

The Asset System manages metadata, file paths, versions, and tags inside a single, multi-tenant repository.

---

## 1. Supported Catalog Types
- **Images:** Storyboard frames, poster outputs, seed references.
- **Audio:** Synthesized voices, background scores, raw vocal recordings.
- **Video:** Diffused motion shots, composited scenes.
- **Documents:** Fountain scripts, subtitles (SRT, VTT, ASS).

---

## 2. Versioning & Version History logs

Assets support linear parent-child version lineage tree hashes:

```
storyboard_frame_v1.jpg ──(Applied Lock Seed)──> storyboard_frame_v2.jpg ──(Upscaled)──> storyboard_frame_v3.jpg
```

---

## 3. Search and Tags indexing
- Tag keywords (e.g. `sci-fi`, `zephyr`, `close-up`) parsed from prompt descriptors allow text filtering.
- PostgreSQL GIN indexes on `metadata_json` parameters allow fast queries across thousands of assets.
- **Drizzle representation (`media_assets`):**
```typescript
export const mediaAssets = pgTable("media_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull(),
  fileUrl: varchar("file_url", { length: 1024 }),
  fileType: varchar("file_type", { length: 50 }), // image, video, audio, text
  filename: varchar("filename", { length: 255 }),
  seed: integer("seed"),
  metadataJson: jsonb("metadata_json"), // holds version history references and keyword tags
  createdAt: timestamp("created_at")
});
```
