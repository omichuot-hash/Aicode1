-- ============================================================
-- Rollback: 004_rollback_all_base.sql
-- Description: Drops ALL tables created by migrations 001–004.
-- ⚠️  DESTRUCTIVE — dev/test environments only.
-- ⚠️  NEVER run on production. This deletes all data.
-- ============================================================

-- Drop in reverse dependency order to avoid FK violations

DROP TABLE IF EXISTS scene_compositions      CASCADE;
DROP TABLE IF EXISTS storyboard_frames       CASCADE;
DROP TABLE IF EXISTS agent_conversations     CASCADE;
DROP TABLE IF EXISTS workflows               CASCADE;
DROP TABLE IF EXISTS screenplay_comments     CASCADE;
DROP TABLE IF EXISTS screenplay_versions     CASCADE;
DROP TABLE IF EXISTS screenplays             CASCADE;
DROP TABLE IF EXISTS media_assets            CASCADE;
DROP TABLE IF EXISTS ai_providers            CASCADE;
DROP TABLE IF EXISTS workspace_audit_logs    CASCADE;
DROP TABLE IF EXISTS billing_ledger          CASCADE;
DROP TABLE IF EXISTS subtitles               CASCADE;
DROP TABLE IF EXISTS video_clips             CASCADE;
DROP TABLE IF EXISTS audio_tracks            CASCADE;
DROP TABLE IF EXISTS scripts                 CASCADE;
DROP TABLE IF EXISTS scenes                  CASCADE;
DROP TABLE IF EXISTS characters              CASCADE;
DROP TABLE IF EXISTS projects                CASCADE;
DROP TABLE IF EXISTS workspace_members       CASCADE;
DROP TABLE IF EXISTS workspaces              CASCADE;
DROP TABLE IF EXISTS users                   CASCADE;
DROP TABLE IF EXISTS schema_migrations       CASCADE;

DROP EXTENSION IF EXISTS vector;
DROP EXTENSION IF EXISTS pgcrypto;
