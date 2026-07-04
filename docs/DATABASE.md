# Database Schema & Data Models Specification

This document details the database architecture, schema mappings, relational constraints, and vector indexing definitions for FilmAI Studio.

## 1. Relational Database Selection
FilmAI Studio uses **PostgreSQL** (version 15+) as its main database, with the **pgvector** extension enabled for storing and searching semantic script embeddings, character traits, and storyboard descriptions.

## 2. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : owns
    PROJECTS ||--o{ CHARACTERS : defines
    PROJECTS ||--o{ SCENES : contains
    SCENES ||--|| SCRIPTS : holds
    SCENES ||--o{ STORYBOARDS : has
    SCENES ||--o{ AUDIO_TRACKS : has
    SCENES ||--o{ VIDEO_ASSETS : has
    VIDEO_ASSETS ||--o{ SUBTITLES : burns
```

## 3. Detailed Table Definitions

### `users`
Represents platform user accounts, managing credentials and access roles.
* `id`: UUID (Primary Key)
* `email`: VARCHAR(255) (Unique, Indexed)
* `password_hash`: VARCHAR(255)
* `role`: VARCHAR(50) (e.g., 'admin', 'creator', 'editor')
* `created_at`: TIMESTAMP
* `updated_at`: TIMESTAMP

### `projects`
Containers for cinematic productions.
* `id`: UUID (Primary Key)
* `user_id`: UUID (Foreign Key -> users.id)
* `name`: VARCHAR(255)
* `description`: TEXT
* `aspect_ratio`: VARCHAR(20) (e.g., '16:9', '9:16', '1:1')
* `created_at`: TIMESTAMP
* `updated_at`: TIMESTAMP

### `characters`
Character profiles defined for script dialogue voice matching.
* `id`: UUID (Primary Key)
* `project_id`: UUID (Foreign Key -> projects.id)
* `name`: VARCHAR(100)
* `gender`: VARCHAR(50)
* `voice_profile_id`: UUID (Voice signature mapping)
* `description`: TEXT
* `personality_embedding`: VECTOR(1536) (Optional - for agent dialogue alignment)

### `scenes`
Chronological scene boundaries containing script lines, media assets, and sequence numbers.
* `id`: UUID (Primary Key)
* `project_id`: UUID (Foreign Key -> projects.id)
* `scene_number`: INTEGER
* `title`: VARCHAR(255)
* `setting`: VARCHAR(100) (e.g., 'INT', 'EXT')
* `location`: VARCHAR(255)
* `time_of_day`: VARCHAR(100)
* `created_at`: TIMESTAMP

### `scripts`
Screenplay scripts matching scenes.
* `id`: UUID (Primary Key)
* `scene_id`: UUID (Foreign Key -> scenes.id, Unique)
* `raw_text`: TEXT (Standard screenplay markdown/Fountain format)
* `parsed_json`: JSONB (Dialogues, actions, cues mapped sequentially)
* `version`: INTEGER
* `embedding`: VECTOR(1536) (For semantic search of scene context)

### `storyboards`
Image references generated as draft reference frames for scenes.
* `id`: UUID (Primary Key)
* `scene_id`: UUID (Foreign Key -> scenes.id)
* `sequence_order`: INTEGER
* `prompt`: TEXT
* `image_url`: VARCHAR(1024)
* `seed`: BIGINT
* `created_at`: TIMESTAMP

### `audio_tracks`
Synthesized dialogue voice tracks or background musical scores.
* `id`: UUID (Primary Key)
* `scene_id`: UUID (Foreign Key -> scenes.id)
* `character_id`: UUID (Foreign Key -> characters.id, Nullable for background music)
* `track_type`: VARCHAR(50) (e.g., 'dialogue', 'sfx', 'music')
* `file_url`: VARCHAR(1024)
* `duration_seconds`: DOUBLE PRECISION
* `transcript`: TEXT
* `status`: VARCHAR(50) (e.g., 'pending', 'synthesized', 'failed')

### `video_assets`
Generated video clips mapped to segments of the scene timeline.
* `id`: UUID (Primary Key)
* `scene_id`: UUID (Foreign Key -> scenes.id)
* `sequence_order`: INTEGER
* `prompt`: TEXT
* `file_url`: VARCHAR(1024)
* `duration_seconds`: DOUBLE PRECISION
* `status`: VARCHAR(50) (e.g., 'pending', 'rendered', 'failed')

### `subtitles`
Subtitle tokens generated for video assets.
* `id`: UUID (Primary Key)
* `video_asset_id`: UUID (Foreign Key -> video_assets.id)
* `language_code`: VARCHAR(10) (e.g., 'en-US', 'es-ES')
* `srt_content`: TEXT
* `vtt_content`: TEXT
* `timestamps_json`: JSONB (Word-level timestamps for dynamic styling)

## 4. Vector Embedding & Indexing
To support semantic search across scripts and character memories, the `embedding` fields use cosine similarity metrics.
We apply HNSW (Hierarchical Navigable Small World) indexing for high-speed, sub-millisecond retrieval.

```sql
-- Enable vector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Create HNSW Index on scripts embedding
CREATE INDEX ON scripts USING hnsw (embedding vector_cosine_ops);
```

## 5. Migration Strategy
* **Backend Models:** Handled via Python's **Alembic** framework. Migration files are stored in `services/orchestrator/migrations`.
* **Frontend Sync:** Shared schema definitions are kept in `packages/db`. When nextjs requests databases directly, it utilizes **Drizzle ORM** mappings reflecting the SQLAlchemy postgres tables.
