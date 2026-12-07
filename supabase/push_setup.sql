-- ============================================================================
-- श्री बर्तन भंडार — Background Web Push Subscriptions Table & Realtime Setup
-- Run this SQL once in Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id BIGSERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL,
  customer_name TEXT,
  phone TEXT,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  device_info TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_customer_id
  ON public.push_subscriptions (customer_id);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_phone
  ON public.push_subscriptions (phone);

-- Enable Row Level Security: only service_role (Edge Function) can read subscriptions;
-- PWA clients can register/update/remove only valid non-empty subscriptions.
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow PWA insert push subscription" ON public.push_subscriptions;
CREATE POLICY "Allow PWA insert push subscription"
  ON public.push_subscriptions
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    customer_id > 0
    AND length(trim(endpoint)) > 10
    AND length(trim(p256dh)) > 10
    AND length(trim(auth)) > 4
  );

DROP POLICY IF EXISTS "Allow PWA update push subscription" ON public.push_subscriptions;
CREATE POLICY "Allow PWA update push subscription"
  ON public.push_subscriptions
  FOR UPDATE
  TO anon, authenticated
  USING (length(trim(endpoint)) > 10)
  WITH CHECK (
    customer_id > 0
    AND length(trim(endpoint)) > 10
    AND length(trim(p256dh)) > 10
    AND length(trim(auth)) > 4
  );

DROP POLICY IF EXISTS "Allow PWA delete push subscription" ON public.push_subscriptions;
CREATE POLICY "Allow PWA delete push subscription"
  ON public.push_subscriptions
  FOR DELETE
  TO anon, authenticated
  USING (length(trim(endpoint)) > 10);

-- Optional: Enable Supabase Realtime for instant foreground updates too
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'transactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'products'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'shop_profile'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.shop_profile;
  END IF;
END $$;
