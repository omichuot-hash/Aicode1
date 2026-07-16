# Database Schema Audit: FilmAI Studio Enterprise

This audit reviews database schemas, cascades, indices, and foreign keys configured across the Sqlite and PostgreSQL dialects for FilmAI Studio.

---

## 1. Schema Mapping & Tables List

The development database SQLite `filmai_studio_dev.db` contains 40 tables mapped directly by SQLAlchemy in `services/orchestrator/models.py` and synchronized with Drizzle ORM schemas:

1. `users` (hashing, roles)
2. `workspaces` (credit accounts)
3. `workspace_members` (RBAC mappings)
4. `projects` (multi-tenant boundaries)
5. `scenes` (screenplay coordinates)
6. `characters` (voice profile templates)
7. `media_assets` (duration, filename index)
8. `screenplays` (Fountain drafts)
9. `workflows` (DAG orchestration pipeline)
10. `agent_conversations` (model system logging)
11. `scripts` (parsed json nodes)
12. `video_clips` (diffusion outputs)
13. `audio_tracks` (synthesis paths)
14. `screenplay_versions` (screenplay changes history)
15. `screenplay_comments` (collaborator logs)
16. `storyboard_frames` (cinematic mock references)
17. `scene_compositions` (preset structures)
18. `subtitles` (timed files content)
19. `project_versions` (milestone tracker)
20. `glossaries` (source/target sheets)
21. `glossary_entries` (terms translations)
22. `name_dictionary_entries` (custom proper nouns map)
23. `translation_memory_entries` (Leven similarity database)
24. `translation_providers` (active models hub configurations)
25. `translation_jobs` (batch worker runs logs)
26. `translation_segments` (individual segment outputs)
27. `translation_batches` (queue partitions)
28. `render_jobs` (composition processing)
29. `workers` (node health pings)
30. `activities` (audit logger)
31. `notifications` (system logs list)
32. `upload_sessions` (multipart parser tracks)
33. `workspace_quotas` (disk usage checks)
34. `storage_nodes` (hierarchical workspace folder system)
35. `asset_metadata` (file resolutions parameters)
36. `version_snapshots` (rollback backups store)
37. `prompt_templates` (prompt profiles variables)
38. `workspace_audit_logs` (security transaction traces)
39. `billing_ledger` (credits transactions ledger)
40. `sqlite_master` (internal catalog)

---

## 2. Constraints & Cascade Scans

* **OnDelete Cascade Rules**: All sub-tables linked to `projects.id` or `workspaces.id` register `ON DELETE CASCADE` properties. Deleting a parent project cleans up all related subtitle tracks, scripts, version snapshots, and storyboard frames automatically.
* **Indexes Configuration**: Foreign key columns (e.g. `idx_name_dict_workspace`, `idx_project_versions_project`) have explicit database indexes to optimize query traversals.
* **JSON Serialization**: SQLite represents PostgreSQL JSONB fields as local JSON columns using custom compilers (`compile_jsonb_sqlite`), ensuring full database code portability.
