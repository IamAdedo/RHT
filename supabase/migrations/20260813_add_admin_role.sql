-- Phase 3 (RBAC) — part 1 of 2.
--
-- Adds the operational `admin` role and a soft-deactivation flag to profiles.
--
-- IMPORTANT: Postgres does NOT allow a newly-added enum value to be *used* in
-- the same transaction it was added in. This migration therefore ONLY adds the
-- value and the column. Everything that *references* 'admin' (RLS policy grants,
-- the categories table, the privilege-escalation guard) lives in the next
-- migration (20260814), which runs in its own transaction once 'admin' is
-- committed. Apply these two files IN ORDER.

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'admin';

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
