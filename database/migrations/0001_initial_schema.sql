-- SYNORA Mart initial schema. Review and test before applying to Neon.
BEGIN;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE TYPE public.account_role AS ENUM ('client','seller','administrator');
CREATE TYPE public.store_status AS ENUM ('pending','approved','suspended','rejected');
CREATE TYPE public.product_status AS ENUM ('draft','published','archived','rejected');
CREATE TYPE public.order_status AS ENUM ('pending','accepted','preparing','shipped','delivered','cancelled','disputed');
CREATE TYPE public.payment_method AS ENUM ('cash_on_delivery','moncash','natcash');
CREATE TYPE public.payment_status AS ENUM ('pending','proof_submitted','confirmed','rejected','refunded');

CREATE TABLE public.profiles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), auth_user_id text UNIQUE,
 full_name text NOT NULL, email text, phone text, city text,
 preferred_language text NOT NULL DEFAULT 'fr' CHECK(preferred_language IN ('fr','ht','en','es')),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.user_roles (
 profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 role public.account_role NOT NULL, granted_by uuid REFERENCES public.profiles(id),
 granted_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(profile_id,role)
);
CREATE TABLE public.stores (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_profile_id uuid NOT NULL REFERENCES public.profiles(id),
 name text NOT NULL, description text, product_type text, city text NOT NULL,
 status public.store_status NOT NULL DEFAULT 'pending', approved_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.categories (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid REFERENCES public.categories(id),
 name_fr text NOT NULL, slug text NOT NULL UNIQUE, active boolean NOT NULL DEFAULT true, sort_order integer NOT NULL DEFAULT 0
);
CREATE TABLE public.products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), store_id uuid NOT NULL REFERENCES public.stores(id),
 category_id uuid REFERENCES public.categories(id), title text NOT NULL, description text,
 price_gdes numeric(12,2) NOT NULL CHECK(price_gdes>=0), status public.product_status NOT NULL DEFAULT 'draft',
 is_wholesale_available boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.product_images (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 storage_key text NOT NULL, alt_text text, sort_order smallint NOT NULL DEFAULT 0 CHECK(sort_order BETWEEN 0 AND 2),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(product_id,sort_order)
);
CREATE TABLE public.product_variants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 sku text, color text, size text, stock_quantity integer NOT NULL DEFAULT 0 CHECK(stock_quantity>=0), UNIQUE(product_id,sku)
);
CREATE TABLE public.wholesale_tiers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 minimum_quantity integer NOT NULL CHECK(minimum_quantity>0), unit_price_gdes numeric(12,2) NOT NULL CHECK(unit_price_gdes>=0),
 UNIQUE(product_id,minimum_quantity)
);
CREATE TABLE public.delivery_addresses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), profile_id uuid NOT NULL REFERENCES public.profiles(id),
 recipient_name text NOT NULL, phone text NOT NULL, department text, city text NOT NULL,
 street_address text NOT NULL, delivery_instructions text, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_number text NOT NULL UNIQUE,
 buyer_profile_id uuid NOT NULL REFERENCES public.profiles(id), store_id uuid NOT NULL REFERENCES public.stores(id),
 delivery_address_id uuid REFERENCES public.delivery_addresses(id), status public.order_status NOT NULL DEFAULT 'pending',
 subtotal_gdes numeric(12,2) NOT NULL CHECK(subtotal_gdes>=0), delivery_fee_gdes numeric(12,2) NOT NULL DEFAULT 0 CHECK(delivery_fee_gdes>=0),
 total_gdes numeric(12,2) NOT NULL CHECK(total_gdes>=0), customer_received_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 product_id uuid NOT NULL REFERENCES public.products(id), variant_id uuid REFERENCES public.product_variants(id),
 product_title_snapshot text NOT NULL, quantity integer NOT NULL CHECK(quantity>0),
 unit_price_gdes numeric(12,2) NOT NULL CHECK(unit_price_gdes>=0), line_total_gdes numeric(12,2) NOT NULL CHECK(line_total_gdes>=0)
);
CREATE TABLE public.payments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id),
 method public.payment_method NOT NULL, status public.payment_status NOT NULL DEFAULT 'pending',
 amount_gdes numeric(12,2) NOT NULL CHECK(amount_gdes>=0), confirmed_by uuid REFERENCES public.profiles(id),
 confirmed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.payment_proofs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), payment_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
 storage_key text NOT NULL, submitted_by uuid NOT NULL REFERENCES public.profiles(id), submitted_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.commission_ledger (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), store_id uuid NOT NULL REFERENCES public.stores(id),
 order_id uuid NOT NULL REFERENCES public.orders(id), rate_percent numeric(5,2) NOT NULL CHECK(rate_percent BETWEEN 0 AND 100),
 amount_gdes numeric(12,2) NOT NULL CHECK(amount_gdes>=0),
 status text NOT NULL DEFAULT 'due' CHECK(status IN ('due','paid','waived','reversed')),
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(order_id)
);
CREATE TABLE public.delivery_reports (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id),
 submitted_by uuid NOT NULL REFERENCES public.profiles(id), customer_confirmation_code_hash text,
 evidence_storage_key text, delivered_at timestamptz NOT NULL,
 admin_validated_by uuid REFERENCES public.profiles(id), admin_validated_at timestamptz,
 validation_status text NOT NULL DEFAULT 'pending' CHECK(validation_status IN ('pending','approved','rejected')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.reviews (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES public.orders(id),
 product_id uuid NOT NULL REFERENCES public.products(id), reviewer_profile_id uuid NOT NULL REFERENCES public.profiles(id),
 rating smallint NOT NULL CHECK(rating BETWEEN 1 AND 5), comment text, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(order_id,product_id,reviewer_profile_id)
);
CREATE TABLE public.conversations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.conversation_members (
 conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
 profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE, PRIMARY KEY(conversation_id,profile_id)
);
CREATE TABLE public.messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
 sender_profile_id uuid NOT NULL REFERENCES public.profiles(id), body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.notifications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 title text NOT NULL, body text NOT NULL, read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.audit_logs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_profile_id uuid REFERENCES public.profiles(id),
 action text NOT NULL, entity_type text NOT NULL, entity_id uuid, metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_store_status_idx ON public.products(store_id,status);
CREATE INDEX products_category_idx ON public.products(category_id);
CREATE INDEX orders_buyer_created_idx ON public.orders(buyer_profile_id,created_at DESC);
CREATE INDEX orders_store_created_idx ON public.orders(store_id,created_at DESC);
CREATE INDEX messages_conversation_created_idx ON public.messages(conversation_id,created_at);
CREATE INDEX notifications_profile_created_idx ON public.notifications(profile_id,created_at DESC);
CREATE INDEX commission_store_status_idx ON public.commission_ledger(store_id,status);
-- Default deny for direct clients until explicit authorization policies are installed.
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wholesale_tiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commission_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
COMMIT;
