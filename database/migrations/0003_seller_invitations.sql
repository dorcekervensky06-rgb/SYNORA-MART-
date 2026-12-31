-- SYNORA Mart: invitation-only seller onboarding.
BEGIN;

CREATE TABLE public.seller_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  store_name text NOT NULL,
  city text NOT NULL,
  product_type text NOT NULL,
  description text,
  invited_by uuid NOT NULL REFERENCES public.profiles(id),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  accepted_by uuid REFERENCES public.profiles(id),
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (email = lower(trim(email))),
  CHECK (length(trim(store_name)) BETWEEN 2 AND 120),
  CHECK (length(trim(city)) BETWEEN 2 AND 100),
  CHECK (length(trim(product_type)) BETWEEN 2 AND 120),
  CHECK (expires_at > created_at),
  CHECK (accepted_at IS NULL OR accepted_by IS NOT NULL)
);

CREATE INDEX seller_invitations_email_created_idx
  ON public.seller_invitations(email, created_at DESC);
CREATE INDEX seller_invitations_active_expiry_idx
  ON public.seller_invitations(expires_at)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

ALTER TABLE public.seller_invitations ENABLE ROW LEVEL SECURITY;

COMMIT;
