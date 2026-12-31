-- SYNORA Mart: complete seller delivery reports.
BEGIN;
ALTER TABLE public.delivery_reports
  ADD COLUMN amount_paid_gdes numeric NOT NULL DEFAULT 0,
  ADD COLUMN notes text,
  ADD COLUMN customer_confirmed_at timestamptz;
ALTER TABLE public.delivery_reports
  ADD CONSTRAINT delivery_reports_amount_paid_gdes_check CHECK (amount_paid_gdes >= 0);
CREATE UNIQUE INDEX delivery_reports_order_id_key ON public.delivery_reports(order_id);
COMMIT;
