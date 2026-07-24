-- ============================================================
-- Migration: 015_outbox_and_audit_events.sql
-- Description: Creates:
--   - outbox_events  (Transactional outbox pattern for async messaging/jobs)
--   - audit_events   (System-wide security and compliance event ledger)
--
-- Author: VietSub Timeline Studio 2026 Security & Platform
-- ============================================================

BEGIN;

-- ── 42. Outbox Events ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS outbox_events (
    id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    aggregate_type VARCHAR(100) NOT NULL,
    aggregate_id   UUID          NOT NULL,
    event_type     VARCHAR(100) NOT NULL,
    payload        JSONB         NOT NULL DEFAULT '{}'::jsonb,
    status         VARCHAR(50)   NOT NULL DEFAULT 'pending',  -- 'pending', 'processed', 'failed'
    retry_count    INT           NOT NULL DEFAULT 0,
    error_message  TEXT,
    created_at     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    processed_at   TIMESTAMPTZ,
    CONSTRAINT chk_outbox_status CHECK (status IN ('pending', 'processed', 'failed'))
);

CREATE INDEX IF NOT EXISTS idx_outbox_status_created ON outbox_events(status, created_at);

-- ── 43. Audit Events ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_events (
    id            UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id     UUID          NOT NULL,
    user_id       UUID,
    action        VARCHAR(100)  NOT NULL,
    resource_type VARCHAR(100)  NOT NULL,
    resource_id   UUID,
    metadata      JSONB         NOT NULL DEFAULT '{}'::jsonb,
    ip_address    VARCHAR(45),
    user_agent    TEXT,
    created_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_tenant_action ON audit_events(tenant_id, action, created_at);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_events(user_id, created_at);

COMMIT;
