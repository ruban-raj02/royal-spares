-- ==============================================================================
-- Migration: 20261124133000_auth_profiles.sql
-- Auth Profiles Sync Trigger, Backfill, and Re-runnable Row Level Security (RLS)
-- ==============================================================================

-- 1. Trigger function to automatically create/sync profile on user creation
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_full_name text;
  v_phone text;
  v_providers text[];
BEGIN
  -- Extract full_name from raw_user_meta_data (full_name or name)
  v_full_name := COALESCE(
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'name'
  );

  -- Extract phone from new.phone or raw_user_meta_data phone
  v_phone := COALESCE(
    new.phone,
    new.raw_user_meta_data->>'phone'
  );

  -- Extract providers array from raw_app_meta_data->'providers'
  IF new.raw_app_meta_data ? 'providers' AND jsonb_typeof(new.raw_app_meta_data->'providers') = 'array' THEN
    SELECT ARRAY(SELECT jsonb_array_elements_text(new.raw_app_meta_data->'providers'))
    INTO v_providers;
  ELSE
    v_providers := ARRAY[]::text[];
  END IF;

  INSERT INTO public.profiles (
    id,
    email,
    full_name,
    phone,
    providers,
    last_sign_in_at
  )
  VALUES (
    new.id,
    new.email,
    v_full_name,
    v_phone,
    v_providers,
    new.last_sign_in_at
  )
  ON CONFLICT (id) DO UPDATE
  SET email = excluded.email;

  RETURN new;
END;
$$;

-- Drop trigger if it already exists, then re-create
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- 2. Backfill existing auth.users into public.profiles
INSERT INTO public.profiles (id, email)
SELECT id, email FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- 3. Enable RLS conditionally on tables (skipping tables if they do not exist)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'addresses') THEN
    ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_roles') THEN
    ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'wishlist') THEN
    ALTER TABLE public.wishlist ENABLE ROW LEVEL SECURITY;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'orders') THEN
    ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- 4. Re-runnable Policies

-- Profiles: select, insert, update where auth.uid() = id
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'profiles') THEN
    DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
    CREATE POLICY "profiles_select_own" ON public.profiles
      FOR SELECT
      USING (auth.uid() = id);

    DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
    CREATE POLICY "profiles_insert_own" ON public.profiles
      FOR INSERT
      WITH CHECK (auth.uid() = id);

    DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
    CREATE POLICY "profiles_update_own" ON public.profiles
      FOR UPDATE
      USING (auth.uid() = id)
      WITH CHECK (auth.uid() = id);
  END IF;
END $$;

-- Addresses: ALL where auth.uid() = user_id (with check too)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'addresses') THEN
    DROP POLICY IF EXISTS "addresses_all_own" ON public.addresses;
    CREATE POLICY "addresses_all_own" ON public.addresses
      FOR ALL
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- User Roles: select own
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_roles') THEN
    DROP POLICY IF EXISTS "user_roles_select_own" ON public.user_roles;
    CREATE POLICY "user_roles_select_own" ON public.user_roles
      FOR SELECT
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- Wishlist: ALL / select own via user_id
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'wishlist') THEN
    DROP POLICY IF EXISTS "wishlist_all_own" ON public.wishlist;
    CREATE POLICY "wishlist_all_own" ON public.wishlist
      FOR ALL
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- Orders: ALL / select own via user_id
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'orders') THEN
    DROP POLICY IF EXISTS "orders_all_own" ON public.orders;
    CREATE POLICY "orders_all_own" ON public.orders
      FOR ALL
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

