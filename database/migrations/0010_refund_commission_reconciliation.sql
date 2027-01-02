-- Track commission reversed by verified customer refunds.
BEGIN;

ALTER TABLE public.commission_ledger
  ADD COLUMN IF NOT EXISTS reversed_amount_gdes numeric(12,2) NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'commission_ledger_reversed_amount_check'
      AND conrelid = 'public.commission_ledger'::regclass
  ) THEN
    ALTER TABLE public.commission_ledger
      ADD CONSTRAINT commission_ledger_reversed_amount_check
      CHECK (reversed_amount_gdes >= 0 AND reversed_amount_gdes <= amount_gdes);
  END IF;
END $$;

COMMIT;
