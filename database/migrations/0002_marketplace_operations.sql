-- SYNORA Mart extension schema: carts, engagement, seller operations and wholesale.
-- RLS is enabled without permissive policies: direct client access remains denied.
BEGIN;

CREATE TABLE public.carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id),
  variant_id uuid REFERENCES public.product_variants(id),
  quantity integer NOT NULL CHECK (quantity > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cart_id, product_id, variant_id)
);

CREATE TABLE public.favorites (
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (profile_id, product_id)
);

CREATE TABLE public.product_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  asker_profile_id uuid NOT NULL REFERENCES public.profiles(id),
  question text NOT NULL CHECK (length(trim(question)) > 0),
  answer text,
  answered_by uuid REFERENCES public.profiles(id),
  answered_at timestamptz,
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public','private')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id),
  opened_by uuid NOT NULL REFERENCES public.profiles(id),
  subject text NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','under_review','resolved','rejected')),
  seller_response text,
  seller_responded_at timestamptz,
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  decision_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.return_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id),
  order_item_id uuid NOT NULL REFERENCES public.order_items(id),
  requested_by uuid NOT NULL REFERENCES public.profiles(id),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','rejected','received','refunded')),
  reviewed_by uuid REFERENCES public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_profile_id uuid NOT NULL REFERENCES public.profiles(id),
  body text NOT NULL CHECK (length(trim(body)) > 0),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published','hidden','removed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.community_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  author_profile_id uuid NOT NULL REFERENCES public.profiles(id),
  body text NOT NULL CHECK (length(trim(body)) > 0),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('published','hidden','removed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.user_blocks (
  blocker_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_profile_id, blocked_profile_id),
  CHECK (blocker_profile_id <> blocked_profile_id)
);

CREATE TABLE public.promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id),
  code text NOT NULL,
  discount_type text NOT NULL CHECK (discount_type IN ('percentage','fixed_gdes')),
  discount_value numeric(12,2) NOT NULL CHECK (discount_value > 0),
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit integer CHECK (usage_limit IS NULL OR usage_limit > 0),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, code),
  CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

CREATE TABLE public.promo_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promo_code_id uuid NOT NULL REFERENCES public.promo_codes(id),
  order_id uuid NOT NULL REFERENCES public.orders(id),
  buyer_profile_id uuid NOT NULL REFERENCES public.profiles(id),
  discount_gdes numeric(12,2) NOT NULL CHECK (discount_gdes >= 0),
  redeemed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (promo_code_id, order_id)
);

CREATE TABLE public.promotion_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id),
  product_id uuid REFERENCES public.products(id),
  campaign_type text NOT NULL CHECK (campaign_type IN ('boost','sponsored_listing')),
  price_gdes numeric(12,2) NOT NULL CHECK (price_gdes >= 0),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  payment_status text NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','proof_submitted','confirmed','rejected','refunded')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','active','expired','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

CREATE TABLE public.seller_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  invited_by uuid NOT NULL REFERENCES public.profiles(id),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, profile_id)
);

CREATE TABLE public.wholesale_quote_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id),
  buyer_profile_id uuid NOT NULL REFERENCES public.profiles(id),
  requested_quantity integer NOT NULL CHECK (requested_quantity > 0),
  target_unit_price_gdes numeric(12,2) CHECK (target_unit_price_gdes IS NULL OR target_unit_price_gdes >= 0),
  message text,
  quoted_unit_price_gdes numeric(12,2) CHECK (quoted_unit_price_gdes IS NULL OR quoted_unit_price_gdes >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','quoted','accepted','rejected','converted')),
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.delivery_zones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  department text NOT NULL,
  city text NOT NULL,
  fee_gdes numeric(12,2) NOT NULL CHECK (fee_gdes >= 0),
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE public.seller_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.stores(id),
  period_start date NOT NULL,
  period_end date NOT NULL,
  gross_sales_gdes numeric(12,2) NOT NULL CHECK (gross_sales_gdes >= 0),
  commission_due_gdes numeric(12,2) NOT NULL CHECK (commission_due_gdes >= 0),
  commission_paid_gdes numeric(12,2) NOT NULL DEFAULT 0 CHECK (commission_paid_gdes >= 0),
  payment_reference text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','partially_paid','paid','disputed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start),
  CHECK (commission_paid_gdes <= commission_due_gdes)
);

CREATE INDEX cart_items_cart_idx ON public.cart_items(cart_id);
CREATE INDEX favorites_product_idx ON public.favorites(product_id);
CREATE INDEX questions_product_created_idx ON public.product_questions(product_id, created_at DESC);
CREATE INDEX complaints_status_created_idx ON public.complaints(status, created_at DESC);
CREATE INDEX community_posts_created_idx ON public.community_posts(created_at DESC);
CREATE INDEX community_comments_post_created_idx ON public.community_comments(post_id, created_at);
CREATE INDEX promotion_campaigns_active_idx ON public.promotion_campaigns(status, starts_at, ends_at);
CREATE INDEX wholesale_requests_product_idx ON public.wholesale_quote_requests(product_id, status, created_at DESC);
CREATE INDEX settlements_store_period_idx ON public.seller_settlements(store_id, period_start DESC);

ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotion_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wholesale_quote_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_settlements ENABLE ROW LEVEL SECURITY;

COMMIT;
