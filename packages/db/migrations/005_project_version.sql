-- Migration: 005_project_version.sql
-- Description: Define schemas for ProjectVersion, Glossary, GlossaryEntry, NameDictionaryEntry, and TranslationMemoryEntry

CREATE TABLE project_versions (
    id UUID PRIMARY KEY,
    project_id UUID NOT NULL,
    version INTEGER NOT NULL,
    description VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE glossaries (
    id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL,
    name VARCHAR(255) NOT NULL,
    source_lang VARCHAR(10) NOT NULL DEFAULT 'zh-CN',
    target_lang VARCHAR(10) NOT NULL DEFAULT 'vi-VN',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE glossary_entries (
    id UUID PRIMARY KEY,
    glossary_id UUID NOT NULL,
    source_text TEXT NOT NULL,
    target_text TEXT NOT NULL,
    category VARCHAR(100),
    priority INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE name_dictionary_entries (
    id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL,
    source_name VARCHAR(255) NOT NULL,
    target_name VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE translation_memory_entries (
    id UUID PRIMARY KEY,
    workspace_id UUID NOT NULL,
    source_text TEXT NOT NULL,
    target_text TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_project_versions_project ON project_versions(project_id);
CREATE INDEX idx_glossaries_workspace ON glossaries(workspace_id);
CREATE INDEX idx_glossary_entries_glossary ON glossary_entries(glossary_id);
CREATE INDEX idx_name_dict_workspace ON name_dictionary_entries(workspace_id);
CREATE INDEX idx_tm_entries_workspace ON translation_memory_entries(workspace_id);
