import { 
  pgTable, 
  uuid, 
  varchar, 
  integer, 
  text, 
  timestamp, 
  doublePrecision, 
  jsonb, 
  customType,
  primaryKey,
  boolean,
  bigint
} from "drizzle-orm/pg-core";

// Custom pgvector type definition for 1536-dimensional OpenAI/Gemini embeddings
const pgVector = customType<{ data: number[] }>({
  dataType() {
    return "vector(1536)";
  },
  toDriver(value: number[]): string {
    return `[${value.join(",")}]`;
  },
  fromDriver(value: unknown): number[] {
    if (typeof value === "string") {
      return value.slice(1, -1).split(",").map(Number);
    }
    return value as number[];
  }
});

// 1. Users Table
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  role: varchar("role", { length: 50 }).notNull().default("editor"), // Global role (e.g. system admin, user)
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 2. Workspaces Table (Multi-tenancy boundaries)
export const workspaces = pgTable("workspaces", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  credits: doublePrecision("credits").notNull().default(100.0), // Platform balance credits
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 3. Workspace Members Table (RBAC roles inside a Workspace)
export const workspaceMembers = pgTable("workspace_members", {
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 50 }).notNull().default("editor"), // Workspace role (Owner, Admin, Manager, Editor, Translator, Voice Actor, Reviewer, Guest)
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
}, (table) => {
  return {
    pk: primaryKey({ columns: [table.workspaceId, table.userId] })
  };
});

// 4. Projects Table
export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  description: text("description"),
  aspectRatio: varchar("aspect_ratio", { length: 20 }).notNull().default("16:9"), // '16:9', '9:16', '1:1'
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 5. Characters Table
export const characters = pgTable("characters", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 100 }).notNull(),
  gender: varchar("gender", { length: 50 }),
  voiceProfileId: uuid("voice_profile_id"), // Refers to the speaker clone profile signature id
  description: text("description"),
  voiceSettings: jsonb("voice_settings"), // Stores stability, similarity boost, emotion maps
  characterMetadata: jsonb("character_metadata"), // Stores Pose/Expression/Outfit library references
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 6. Scenes Table
export const scenes = pgTable("scenes", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  sceneNumber: integer("scene_number").notNull(),
  title: varchar("title", { length: 255 }).notNull(), // Slugline title e.g. INT. COCKPIT - NIGHT
  setting: varchar("setting", { length: 100 }), // INT / EXT
  location: varchar("location", { length: 255 }),
  timeOfDay: varchar("time_of_day", { length: 100 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 7. Scripts Table
export const scripts = pgTable("scripts", {
  id: uuid("id").primaryKey().defaultRandom(),
  sceneId: uuid("scene_id").notNull().unique().references(() => scenes.id, { onDelete: "cascade" }),
  rawText: text("raw_text").notNull(), // Standard screenplay format markdown
  parsedJson: jsonb("parsed_json").notNull(), // Dialogues and action cues mapped sequentially
  version: integer("version").notNull().default(1),
  embedding: pgVector("embedding"), // 1536-dim vector for semantic script query lookup
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 8. Audio Tracks Table (Dialogue voice generation outputs)
export const audioTracks = pgTable("audio_tracks", {
  id: uuid("id").primaryKey().defaultRandom(),
  sceneId: uuid("scene_id").notNull().references(() => scenes.id, { onDelete: "cascade" }),
  characterId: uuid("character_id").references(() => characters.id, { onDelete: "set null" }),
  trackType: varchar("track_type", { length: 50 }).notNull().default("dialogue"), // dialogue, sound_effect, background_music
  fileUrl: varchar("file_url", { length: 1024 }),
  durationSeconds: doublePrecision("duration_seconds").notNull().default(0.0),
  transcript: text("transcript"),
  status: varchar("status", { length: 50 }).notNull().default("pending"), // pending, processing, completed, failed
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 9. Video Clips Table (Diffusion clip inputs)
export const videoClips = pgTable("video_clips", {
  id: uuid("id").primaryKey().defaultRandom(),
  sceneId: uuid("scene_id").notNull().references(() => scenes.id, { onDelete: "cascade" }),
  sequenceOrder: integer("sequence_order").notNull(),
  prompt: text("prompt").notNull(),
  fileUrl: varchar("file_url", { length: 1024 }),
  durationSeconds: doublePrecision("duration_seconds").notNull().default(0.0),
  status: varchar("status", { length: 50 }).notNull().default("pending"), // pending, rendering, completed, failed
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 10. Subtitles Table
export const subtitles = pgTable("subtitles", {
  id: uuid("id").primaryKey().defaultRandom(),
  videoClipId: uuid("video_clip_id").notNull().references(() => videoClips.id, { onDelete: "cascade" }),
  languageCode: varchar("language_code", { length: 10 }).notNull().default("en-US"),
  srtContent: text("srt_content"),
  vttContent: text("vtt_content"),
  timestampsJson: jsonb("timestamps_json"), // Stores word-level timestamp offsets
  speakerColorMappings: jsonb("speaker_color_mappings"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 11. Billing Ledgers Table (Transactional credit audit trails)
export const billingLedger = pgTable("billing_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  amount: doublePrecision("amount").notNull(), // can be negative for costs, positive for topups
  transactionType: varchar("transaction_type", { length: 50 }).notNull(), // tts_generation, video_diffusion, topup, subscription
  reference: varchar("reference", { length: 255 }), // Celery job id or Stripe checkout reference
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 12. Workspace Audit Logs
export const workspaceAuditLogs = pgTable("workspace_audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  action: varchar("action", { length: 255 }).notNull(),
  details: text("details"),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 13. AI Providers Table
export const aiProviders = pgTable("ai_providers", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  providerName: varchar("provider_name", { length: 100 }).notNull(),
  apiKeyEncrypted: varchar("api_key_encrypted", { length: 512 }).notNull(),
  modelConfigs: jsonb("model_configs"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 14. Media Assets Table (Multi-tenant file references catalog)
export const mediaAssets = pgTable("media_assets", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  fileUrl: varchar("file_url", { length: 1024 }).notNull(),
  fileType: varchar("file_type", { length: 50 }).notNull(), // 'video' | 'audio' | 'image'
  filename: varchar("filename", { length: 255 }).notNull(),
  durationSeconds: doublePrecision("duration_seconds").notNull().default(0.0),
  seed: integer("seed"),
  metadataJson: jsonb("metadata_json"),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 15. Screenplays Table (Fountain screenplay draft store)
export const screenplays = pgTable("screenplays", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  fountainContent: text("fountain_content").notNull().default(""),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 16. Screenplay Versions Table (Version revision tracker)
export const screenplayVersions = pgTable("screenplay_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  screenplayId: uuid("screenplay_id").notNull().references(() => screenplays.id, { onDelete: "cascade" }),
  fountainContent: text("fountain_content").notNull(),
  version: integer("version").notNull(),
  description: varchar("description", { length: 255 }),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 17. Screenplay Comments Table (Screenplay review feedback)
export const screenplayComments = pgTable("screenplay_comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  screenplayId: uuid("screenplay_id").notNull().references(() => screenplays.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  lineNumber: integer("line_number").notNull(),
  commentText: text("comment_text").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 18. Workflows Table (DAG Pipelines engine tracks)
export const workflows = pgTable("workflows", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  dagSteps: jsonb("dag_steps").notNull(),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  progress: doublePrecision("progress").notNull().default(0.0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 19. Agent Conversations Table (Multi-agent dialog histories logs)
export const agentConversations = pgTable("agent_conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  agentRole: varchar("agent_role", { length: 100 }).notNull(),
  prompt: text("prompt").notNull(),
  response: text("response").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 20. Storyboard Frames Table
export const storyboardFrames = pgTable("storyboard_frames", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  sceneId: uuid("scene_id").references(() => scenes.id, { onDelete: "cascade" }),
  shotNumber: integer("shot_number").notNull().default(1),
  prompt: text("prompt").notNull(),
  cameraAngle: varchar("camera_angle", { length: 100 }),
  lens: varchar("lens", { length: 100 }),
  movement: varchar("movement", { length: 100 }),
  lighting: varchar("lighting", { length: 100 }),
  mood: varchar("mood", { length: 100 }),
  fileUrl: varchar("file_url", { length: 1024 }),
  seed: integer("seed"),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 21. Scene Compositions Table
export const sceneCompositions = pgTable("scene_compositions", {
  id: uuid("id").primaryKey().defaultRandom(),
  sceneId: uuid("scene_id").notNull().references(() => scenes.id, { onDelete: "cascade" }),
  cameraPreset: varchar("camera_preset", { length: 255 }),
  lightingPreset: varchar("lighting_preset", { length: 255 }),
  moodPreset: varchar("mood_preset", { length: 255 }),
  environmentPreset: varchar("environment_preset", { length: 255 }),
  musicUrl: varchar("music_url", { length: 1024 }),
  effectsUrl: varchar("effects_url", { length: 1024 }),
  validationRules: jsonb("validation_rules"),
  timelineItems: jsonb("timeline_items"),
  version: integer("version").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 22. Project Versions Table
export const projectVersions = pgTable("project_versions", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  description: varchar("description", { length: 255 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 23. Glossaries Table
export const glossaries = pgTable("glossaries", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  sourceLang: varchar("source_lang", { length: 10 }).notNull().default("zh-CN"),
  targetLang: varchar("target_lang", { length: 10 }).notNull().default("vi-VN"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 24. Glossary Entries Table
export const glossaryEntries = pgTable("glossary_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  glossaryId: uuid("glossary_id").notNull().references(() => glossaries.id, { onDelete: "cascade" }),
  sourceText: text("source_text").notNull(),
  targetText: text("target_text").notNull(),
  category: varchar("category", { length: 100 }),
  priority: integer("priority").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 25. Name Dictionary Entries Table
export const nameDictionaryEntries = pgTable("name_dictionary_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  sourceName: varchar("source_name", { length: 255 }).notNull(),
  targetName: varchar("target_name", { length: 255 }).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 26. Translation Memory Entries Table
export const translationMemoryEntries = pgTable("translation_memory_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  sourceText: text("source_text").notNull(),
  targetText: text("target_text").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 27. Translation Providers Table
export const translationProviders = pgTable("translation_providers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  modelName: varchar("model_name", { length: 255 }).notNull(),
  apiKeyRef: varchar("api_key_ref", { length: 255 }),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 28. Translation Jobs Table
export const translationJobs = pgTable("translation_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  trackId: uuid("track_id").notNull().references(() => subtitles.id, { onDelete: "cascade" }),
  providerId: uuid("provider_id").references(() => translationProviders.id, { onDelete: "set null" }),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  progress: doublePrecision("progress").notNull().default(0.0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 29. Translation Segments Table
export const translationSegments = pgTable("translation_segments", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").notNull().references(() => translationJobs.id, { onDelete: "cascade" }),
  cueId: uuid("cue_id").notNull(),
  sourceText: text("source_text").notNull(),
  translatedText: text("translated_text"),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  confidence: doublePrecision("confidence"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 30. Render Jobs Table
export const renderJobs = pgTable("render_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  progress: doublePrecision("progress").notNull().default(0.0),
  fileUrl: varchar("file_url", { length: 1024 }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 31. Workers Table
export const workers = pgTable("workers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  status: varchar("status", { length: 50 }).notNull().default("offline"),
  lastPing: timestamp("last_ping"),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 32. Activities Table
export const activities = pgTable("activities", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  actionType: varchar("action_type", { length: 100 }).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 33. Notifications Table
export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 255 }).notNull(),
  message: text("message").notNull(),
  isRead: boolean("is_read").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 34. Upload Sessions Table
export const uploadSessions = pgTable("upload_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  filename: varchar("filename", { length: 255 }).notNull(),
  fileSize: bigint("file_size", { mode: "bigint" }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }),
  status: varchar("status", { length: 50 }).notNull().default("uploading"),
  chunkCount: integer("chunk_count").notNull().default(1),
  uploadedChunks: integer("uploaded_chunks").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 35. Workspace Quotas Table
export const workspaceQuotas = pgTable("workspace_quotas", {
  workspaceId: uuid("workspace_id").primaryKey().references(() => workspaces.id, { onDelete: "cascade" }),
  storageLimitBytes: bigint("storage_limit_bytes", { mode: "bigint" }).notNull().default(10737418240n), // 10 GB
  storageUsedBytes: bigint("storage_used_bytes", { mode: "bigint" }).notNull().default(0n),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 36. Storage Nodes Table (Hierarchical virtual file system)
export const storageNodes = pgTable("storage_nodes", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  parentId: uuid("parent_id").references((): any => storageNodes.id, { onDelete: "set null" }),
  name: varchar("name", { length: 255 }).notNull(),
  type: varchar("type", { length: 50 }).notNull().default("file"), // 'folder' | 'file'
  filePath: varchar("file_path", { length: 1024 }),
  fileSizeBytes: bigint("file_size_bytes", { mode: "bigint" }).notNull().default(0n),
  mimeType: varchar("mime_type", { length: 100 }),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 37. Asset Metadata Table (Detailed metadata for storage nodes)
export const assetMetadata = pgTable("asset_metadata", {
  id: uuid("id").primaryKey().defaultRandom(),
  storageNodeId: uuid("storage_node_id").notNull().references(() => storageNodes.id, { onDelete: "cascade" }),
  tags: text("tags"),
  durationSeconds: doublePrecision("duration_seconds"),
  resolution: varchar("resolution", { length: 50 }),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 38. Version Snapshots Table
export const versionSnapshots = pgTable("version_snapshots", {
  id: uuid("id").primaryKey().defaultRandom(),
  entityType: varchar("entity_type", { length: 50 }).notNull(), // 'screenplay' | 'subtitle'
  entityId: uuid("entity_id").notNull(),
  versionNumber: integer("version_number").notNull(),
  contentSnapshot: text("content_snapshot").notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

// 39. Prompt Templates Table
export const promptTemplates = pgTable("prompt_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  workspaceId: uuid("workspace_id").notNull().references(() => workspaces.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 255 }).notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  promptText: text("prompt_text").notNull(),
  version: integer("version").notNull().default(1),
  variables: jsonb("variables"), // array of variable placeholders
  isDefault: boolean("is_default").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});

// 40. Translation Batches Table
export const translationBatches = pgTable("translation_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").notNull().references(() => translationJobs.id, { onDelete: "cascade" }),
  status: varchar("status", { length: 50 }).notNull().default("CREATED"),
  priority: integer("priority").notNull().default(0),
  totalSegments: integer("total_segments").notNull().default(0),
  processedSegments: integer("processed_segments").notNull().default(0),
  failedSegments: integer("failed_segments").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow()
});

