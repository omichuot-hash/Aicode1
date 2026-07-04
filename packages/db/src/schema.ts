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
  primaryKey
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
  createdAt: timestamp("created_at").notNull().defaultNow()
});
