-- ============================================================
-- Migration: 010_credits_integrity.sql
-- Description: Enforce financial integrity on workspace credits.
--
-- Part A: Non-negative CHECK constraint on workspaces.credits
-- Part B: Atomic deduct_workspace_credits() stored procedure
--         — serializes credit deductions with row locking
--         — automatically writes to billing_ledger
--         — raises custom exceptions on insufficient balance
--
-- Depends on: 003_media_billing_audit.sql (billing_ledger table)
-- Author: Database Architect Mode — FilmAI Studio
-- Date:   2026-07-12
--
-- PRE-FLIGHT: Run first; must return 0 rows:
--   SELECT id, name, credits FROM workspaces WHERE credits < 0;
--
-- APPLICATION CHANGE REQUIRED (enterprise.py):
--   Replace: workspace.credits += payload.amount
--   With:    SELECT deduct_workspace_credits(workspace_id, amount, tx_type, reference)
--   Or:      Use .with_for_update() before reading credits
-- ============================================================

BEGIN;

-- ── Part A: Non-negative balance guard ───────────────────────

ALTER TABLE workspaces
    ADD CONSTRAINT chk_workspace_credits_non_negative
    CHECK (credits >= 0);

COMMENT ON COLUMN workspaces.credits IS
    'Running credit balance for this workspace. Always >= 0 (enforced by CHECK).
     Use deduct_workspace_credits() for atomic deductions with row locking.
     Use billing_ledger for full transaction history.';

-- ── Part B: Atomic deduction stored procedure ─────────────────

CREATE OR REPLACE FUNCTION deduct_workspace_credits(
    p_workspace_id  UUID,
    p_amount        DOUBLE PRECISION,
    p_tx_type       VARCHAR(50),
    p_reference     VARCHAR(255) DEFAULT NULL
)
RETURNS DOUBLE PRECISION
LANGUAGE plpgsql
AS $$
DECLARE
    v_current_credits DOUBLE PRECISION;
    v_new_credits     DOUBLE PRECISION;
BEGIN
    -- Acquire row-level exclusive lock on this workspace for the duration
    -- of the caller's transaction. Serializes concurrent credit operations.
    SELECT credits INTO v_current_credits
    FROM workspaces
    WHERE id = p_workspace_id
    FOR UPDATE;

    -- Guard: workspace must exist
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Workspace not found: %', p_workspace_id
            USING ERRCODE = 'P0002',
                  HINT    = 'Verify workspace_id is valid before calling deduct_workspace_credits';
    END IF;

    -- Guard: amount must be positive
    IF p_amount <= 0 THEN
        RAISE EXCEPTION 'Deduction amount must be positive, got: %', p_amount
            USING ERRCODE = 'P0003';
    END IF;

    v_new_credits := v_current_credits - p_amount;

    -- Guard: sufficient balance
    IF v_new_credits < 0 THEN
        RAISE EXCEPTION 'Insufficient credits: workspace % has %.4f credits, requested %.4f',
            p_workspace_id, v_current_credits, p_amount
            USING ERRCODE = 'P0001',
                  HINT    = 'Top up workspace credits before retrying';
    END IF;

    -- Atomic balance update
    UPDATE workspaces
    SET
        credits    = v_new_credits,
        updated_at = NOW()
    WHERE id = p_workspace_id;

    -- Write negative ledger entry (cost record)
    INSERT INTO billing_ledger (
        id,
        workspace_id,
        amount,
        transaction_type,
        reference,
        created_at
    )
    VALUES (
        gen_random_uuid(),
        p_workspace_id,
        -p_amount,          -- negative = cost
        p_tx_type,
        p_reference,
        NOW()
    );

    RETURN v_new_credits;
END;
$$;

COMMENT ON FUNCTION deduct_workspace_credits IS
    'Atomically deducts credits from a workspace with row-level locking.
     Must be called within an explicit transaction (BEGIN/COMMIT).
     Automatically appends a negative entry to billing_ledger.

     Exception codes:
       P0001 — Insufficient balance
       P0002 — Workspace not found
       P0003 — Invalid (non-positive) deduction amount

     Usage (Python/SQLAlchemy):
       result = await db.execute(
           text("SELECT deduct_workspace_credits(:wid, :amt, :type, :ref)"),
           {"wid": workspace_id, "amt": cost, "type": "tts_generation", "ref": job_id}
       )
       new_balance = result.scalar()
       await db.commit()

     SQLite note: This function does not exist in SQLite dev mode.
     Use with_for_update() + application-level balance check as fallback.';

INSERT INTO schema_migrations (version, description)
VALUES ('010', 'Credits integrity: non-negative CHECK + deduct_workspace_credits() atomic procedure')
ON CONFLICT (version) DO NOTHING;

COMMIT;
