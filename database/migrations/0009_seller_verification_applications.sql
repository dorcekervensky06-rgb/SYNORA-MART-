-- Private seller applications: identity documents stay in private object storage.
BEGIN;

CREATE TABLE IF NOT EXISTS public.seller_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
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

CREATE INDEX IF NOT EXISTS seller_applications_status_created_idx
  ON public.seller_applications(status, created_at ASC);

ALTER TABLE public.seller_applications ENABLE ROW LEVEL SECURITY;

COMMIT;
