-- 017_firebase_identity_mapping.sql

-- Drop the constraints pointing to auth.users
ALTER TABLE public.profiles 
  DROP CONSTRAINT IF EXISTS profiles_id_fkey;

ALTER TABLE public.customer_profiles 
  DROP CONSTRAINT IF EXISTS customer_profiles_user_id_fkey;

-- Optionally, we could add a foreign key from customer_profiles.user_id to profiles.id
-- ALTER TABLE public.customer_profiles
--   ADD CONSTRAINT customer_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS public.user_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid text NOT NULL UNIQUE,
  profile_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_user_identities_profile FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_identities_firebase_uid ON public.user_identities(firebase_uid);
CREATE INDEX IF NOT EXISTS idx_user_identities_profile_id ON public.user_identities(profile_id);
