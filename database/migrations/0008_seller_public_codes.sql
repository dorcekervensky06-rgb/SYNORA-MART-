-- Stable public seller codes. Legal identity remains private in profiles/admin records.
BEGIN;

CREATE SEQUENCE IF NOT EXISTS public.seller_code_sequence START WITH 200 INCREMENT BY 1;

ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS seller_code text;

UPDATE public.stores s
SET seller_code = upper(left(split_part(trim(COALESCE(p.full_name, '')), ' ', 1), 2))
                 || nextval('public.seller_code_sequence')::text
FROM public.profiles p
WHERE p.id = s.owner_profile_id
  AND s.seller_code IS NULL;

UPDATE public.stores
SET seller_code = 'SM' || nextval('public.seller_code_sequence')::text
WHERE seller_code IS NULL;

ALTER TABLE public.stores ALTER COLUMN seller_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS stores_seller_code_uidx ON public.stores(seller_code);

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

  SELECT full_name INTO seller_name
  FROM public.profiles
  WHERE id = NEW.owner_profile_id;

  prefix := upper(left(split_part(trim(COALESCE(seller_name, '')), ' ', 1), 2));
  IF prefix !~ '^[A-Z]{2}$' THEN
    prefix := 'SM';
  END IF;

  NEW.seller_code := prefix || nextval('public.seller_code_sequence')::text;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stores_assign_seller_code ON public.stores;
CREATE TRIGGER stores_assign_seller_code
BEFORE INSERT ON public.stores
FOR EACH ROW
EXECUTE FUNCTION public.assign_store_seller_code();

COMMIT;
