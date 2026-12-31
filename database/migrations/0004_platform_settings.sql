-- SYNORA Mart: administrator-managed platform settings.
BEGIN;
CREATE TABLE public.platform_settings (
  setting_key text PRIMARY KEY,
  numeric_value numeric,
  text_value text,
  updated_by uuid REFERENCES public.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (numeric_value IS NULL OR (numeric_value >= 0 AND numeric_value <= 100))
);
INSERT INTO public.platform_settings (setting_key, numeric_value)
VALUES ('commission_rate_percent', NULL)
ON CONFLICT (setting_key) DO NOTHING;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
COMMIT;
