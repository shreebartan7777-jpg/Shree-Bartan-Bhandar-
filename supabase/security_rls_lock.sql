-- ============================================================================
-- श्री बर्तन भंडार — Maximum Security Row Level Security (RLS) + Admin Lock
--
-- HOW THIS WORKS:
-- 1. Automatically locks Admin access ONLY to your existing email account(s)
--    already registered in Supabase Auth (`auth.users`) — zero risk of email
--    typo locking out your main shopkeeper app!
-- 2. Even if someone ever creates a new email account in the future, they get
--    ZERO access because they are not in `public.admin_users`.
-- 3. `anon` (unauthenticated browser / hacker) gets ZERO access to customers,
--    transactions, customer_logins, push_subscriptions, products (including
--    private cost_price), and folders.
-- 4. `shop_profile` stays public read-only (SELECT only, zero edits) in case
--    your main shopkeeper app shows shop name/logo on its login screen.
-- 5. Your customer website Express server uses `SUPABASE_SERVICE_ROLE_KEY`
--    (`service_role`), which safely serves only WhatsApp-verified customers.
-- ============================================================================

-- Step 1: Private Admin Allowlist table (invisible to anon & authenticated)
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_users FROM anon, authenticated;

-- Snapshot your CURRENT existing shopkeeper admin account(s) from auth.users
INSERT INTO public.admin_users (user_id, email)
SELECT id, lower(email)
FROM auth.users
WHERE email IS NOT NULL
ON CONFLICT (user_id) DO NOTHING;

-- Safety check: stop cleanly if no admin user exists in auth.users
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.admin_users) THEN
    RAISE EXCEPTION 'No existing admin user found in auth.users. Aborting lock to prevent lockout.';
  END IF;
END $$;

-- Step 2: Hardened Admin verification helper function
CREATE OR REPLACE FUNCTION public.is_shop_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users a
    WHERE a.user_id = auth.uid()
      AND lower(a.email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );
$$;

REVOKE ALL ON FUNCTION public.is_shop_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_shop_admin() TO authenticated;

-- Step 3: Enable RLS & drop all old policies on all app tables
DO $$
DECLARE
  tbl TEXT;
  pol RECORD;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'customers',
    'transactions',
    'customer_logins',
    'push_subscriptions',
    'shop_profile',
    'folders',
    'products'
  ]
  LOOP
    IF to_regclass(format('public.%I', tbl)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      FOR pol IN
        SELECT policyname
        FROM pg_policies
        WHERE schemaname = 'public' AND tablename = tbl
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, tbl);
      END LOOP;
    END IF;
  END LOOP;
END $$;

-- Step 4: Total Lockdown Policies — ONLY Authorized Admin Email(s) via Main App
-- (Customer website Express server uses service_role and enforces WhatsApp verification)

CREATE POLICY "Authorized admin full access on customers"
  ON public.customers
  FOR ALL
  TO authenticated
  USING (public.is_shop_admin())
  WITH CHECK (public.is_shop_admin());

CREATE POLICY "Authorized admin full access on transactions"
  ON public.transactions
  FOR ALL
  TO authenticated
  USING (public.is_shop_admin())
  WITH CHECK (public.is_shop_admin());

CREATE POLICY "Authorized admin full access on customer_logins"
  ON public.customer_logins
  FOR ALL
  TO authenticated
  USING (public.is_shop_admin())
  WITH CHECK (public.is_shop_admin());

DO $$
BEGIN
  IF to_regclass('public.push_subscriptions') IS NOT NULL THEN
    CREATE POLICY "Authorized admin full access on push_subscriptions"
      ON public.push_subscriptions
      FOR ALL
      TO authenticated
      USING (public.is_shop_admin())
      WITH CHECK (public.is_shop_admin());
  END IF;
END $$;

CREATE POLICY "Authorized admin full access on products"
  ON public.products
  FOR ALL
  TO authenticated
  USING (public.is_shop_admin())
  WITH CHECK (public.is_shop_admin());

CREATE POLICY "Authorized admin full access on folders"
  ON public.folders
  FOR ALL
  TO authenticated
  USING (public.is_shop_admin())
  WITH CHECK (public.is_shop_admin());

-- Shop profile: public read-only (for login screen branding), Admin-only writes
CREATE POLICY "Public read-only on shop_profile"
  ON public.shop_profile
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authorized admin full access on shop_profile"
  ON public.shop_profile
  FOR ALL
  TO authenticated
  USING (public.is_shop_admin())
  WITH CHECK (public.is_shop_admin());

-- Step 5: Show which exact Admin Email(s) are authorized so you can verify
SELECT email AS authorized_admin_email, created_at
FROM public.admin_users
ORDER BY created_at ASC;
