-- Concurrency guards and query indexes for marketplace workflows.
-- Existing duplicate active return requests must be reconciled before this migration.
BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.return_requests
    WHERE status <> 'rejected'
    GROUP BY order_item_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot create return_requests_one_active_per_item: duplicate active return requests exist; reconcile them first.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS return_requests_one_active_per_item
  ON public.return_requests (order_item_id)
  WHERE status <> 'rejected';

CREATE INDEX IF NOT EXISTS payment_proofs_payment_id_idx
  ON public.payment_proofs (payment_id);
CREATE INDEX IF NOT EXISTS payments_order_id_idx
  ON public.payments (order_id);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx
  ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS order_items_product_id_idx
  ON public.order_items (product_id);
CREATE INDEX IF NOT EXISTS reviews_product_created_idx
  ON public.reviews (product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS delivery_addresses_profile_created_idx
  ON public.delivery_addresses (profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS conversation_members_profile_id_idx
  ON public.conversation_members (profile_id);
CREATE INDEX IF NOT EXISTS community_posts_author_created_idx
  ON public.community_posts (author_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS community_comments_author_created_idx
  ON public.community_comments (author_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS complaints_order_id_idx
  ON public.complaints (order_id);
CREATE INDEX IF NOT EXISTS complaints_opened_by_created_idx
  ON public.complaints (opened_by, created_at DESC);
CREATE INDEX IF NOT EXISTS community_reports_reported_by_idx
  ON public.community_reports (reported_by);

COMMIT;
