-- Private seller applications: identity documents stay in private object storage.
BEGIN;

CREATE TABLE IF NOT EXISTS public.seller_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  seller_code text UNIQUE,
  legal_first_name text NOT NULL CHECK (length(trim(legal_first_name)) BETWEEN 2 AND 80),
  legal_last_name text NOT NULL CHECK (length(trim(legal_last_name)) BETWEEN 2 AND 100),
  email text NOT NULL,
  phone text NOT NULL,
  identity_document_key text NOT NULL,
  store_name text NOT NULL CHECK (length(trim(store_name)) BETWEEN 2 AND 120),
  zone text NOT NULL CHECK (length(trim(zone)) BETWEEN 2 AND 120),
  product_type text NOT NULL CHECK (length(trim(product_type)) BETWEEN 2 AND 120),
  description text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.assign_seller_application_code()
RETURNS trigger
LANGUAGE plpgsql
AS $
DECLARE
  prefix text;
BEGIN
  IF NEW.seller_code IS NOT NULL AND length(trim(NEW.seller_code)) > 0 THEN
    RETURN NEW;
  END IF;
  prefix := upper(left(regexp_replace(trim(COALESCE(NEW.legal_first_name, '')), '[^A-Za-z]', '', 'g'), 2));
  IF prefix !~ '^[A-Z]{2}  ON public.seller_applications(status, created_at ASC);

ALTER TABLE public.seller_applications ENABLE ROW LEVEL SECURITY;

COMMIT;


-- Prefer the legal first name from the verified application when assigning a seller code.
CREATE OR REPLACE FUNCTION public.assign_store_seller_code()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  seller_name text;
  prefix text;
BEGIN
  IF NEW.seller_code IS NOT NULL AND length(trim(NEW.seller_code)) > 0 THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(
    (SELECT a.legal_first_name FROM public.seller_applications a WHERE a.profile_id = NEW.owner_profile_id LIMIT 1),
    (SELECT p.full_name FROM public.profiles p WHERE p.id = NEW.owner_profile_id)
  ) INTO seller_name;

  prefix := upper(left(regexp_replace(trim(COALESCE(seller_name, '')), '[^A-Za-z]', '', 'g'), 2));
  IF prefix !~ '^[A-Z]{2}$' THEN
    prefix := 'SM';
  END IF;

  NEW.seller_code := prefix || nextval('public.seller_code_sequence')::text;
  RETURN NEW;
END;
$$;
 THEN
    prefix := 'SM';
  END IF;
  NEW.seller_code := prefix || nextval('public.seller_code_sequence')::text;
  RETURN NEW;
END;
$;

DROP TRIGGER IF EXISTS seller_applications_assign_code ON public.seller_applications;
CREATE TRIGGER seller_applications_assign_code
BEFORE INSERT ON public.seller_applications
FOR EACH ROW EXECUTE FUNCTION public.assign_seller_application_code();

UPDATE public.seller_applications
SET seller_code = 'SM' || nextval('public.seller_code_sequence')::text
WHERE seller_code IS NULL;
ALTER TABLE public.seller_applications ALTER COLUMN seller_code SET NOT NULL;

CREATE INDEX IF NOT EXISTS seller_applications_status_created_idx
  ON public.seller_applications(status, created_at ASC);

ALTER TABLE public.seller_applications ENABLE ROW LEVEL SECURITY;

COMMIT;


-- Prefer the legal first name from the verified application when assigning a seller code.
CREATE OR REPLACE FUNCTION public.assign_store_seller_code()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  seller_name text;
  prefix text;
BEGIN
  IF NEW.seller_code IS NOT NULL AND length(trim(NEW.seller_code)) > 0 THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(
    (SELECT a.legal_first_name FROM public.seller_applications a WHERE a.profile_id = NEW.owner_profile_id LIMIT 1),
    (SELECT p.full_name FROM public.profiles p WHERE p.id = NEW.owner_profile_id)
  ) INTO seller_name;

  prefix := upper(left(regexp_replace(trim(COALESCE(seller_name, '')), '[^A-Za-z]', '', 'g'), 2));
  IF prefix !~ '^[A-Z]{2}$' THEN
    prefix := 'SM';
  END IF;

  NEW.seller_code := prefix || nextval('public.seller_code_sequence')::text;
  RETURN NEW;
END;
$$;
