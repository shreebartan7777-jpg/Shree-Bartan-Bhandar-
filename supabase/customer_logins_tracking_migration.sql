-- ============================================================================
-- Shree Bartan Bhandar: Zero-Setup Customer Login, Heartbeat & Logout Columns
-- 100% SAFE NON-DESTRUCTIVE MIGRATION (No rows deleted, no existing data lost)
-- ============================================================================

ALTER TABLE public.customer_logins
  ADD COLUMN IF NOT EXISTS device_model text,
  ADD COLUMN IF NOT EXISTS session_status text DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz,
  ADD COLUMN IF NOT EXISTS logged_out_at timestamptz,
  ADD COLUMN IF NOT EXISTS is_logged_out boolean DEFAULT false;

UPDATE public.customer_logins
SET
  device_model = COALESCE(NULLIF(TRIM(device_model), ''), device_info),
  session_status = COALESCE(NULLIF(TRIM(session_status), ''), 'ACTIVE'),
  last_seen_at = COALESCE(last_seen_at, logged_in_at),
  is_logged_out = COALESCE(is_logged_out, false)
WHERE
  device_model IS NULL
  OR session_status IS NULL
  OR last_seen_at IS NULL
  OR is_logged_out IS NULL;

CREATE INDEX IF NOT EXISTS idx_customer_logins_session_status
  ON public.customer_logins (session_status);

CREATE INDEX IF NOT EXISTS idx_customer_logins_last_seen_at
  ON public.customer_logins (last_seen_at DESC);
