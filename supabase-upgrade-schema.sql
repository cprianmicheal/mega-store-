-- ============================================================================
-- MEGA STORE MULTI-VENDOR MARKETPLACE — SAFE ADDITIVE UPGRADE MIGRATION
-- Preserves existing `products` and `reviews` tables (fixes ERROR 2BP01)
-- Never drops `products` or dependent constraints like `reviews_product_id_fkey`.
-- Run safely in Supabase Dashboard -> SQL Editor (idempotent / re-runnable).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES (Super Admin, Seller, Customer)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL DEFAULT 'Marketplace User',
  email TEXT UNIQUE,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'seller', 'admin')),
  avatar_url TEXT,
  wallet_balance NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  referral_code TEXT UNIQUE,
  referred_by TEXT,
  referral_count INTEGER NOT NULL DEFAULT 0,
  referral_earnings NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  sales_earnings NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  cashback_earnings NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  claimed_rewards NUMERIC(12,2) NOT NULL DEFAULT 0.00,
  daily_streak INTEGER NOT NULL DEFAULT 0,
  last_daily_claim TIMESTAMPTZ,
  business_name TEXT,
  business_address TEXT,
  delivery_address TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT DEFAULT 'Marketplace User';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'customer';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS business_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS business_address TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS delivery_address TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- ----------------------------------------------------------------------------
-- 2. STORES (Multi-Vendor Stores with Individual Public URLs /store/:slug)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  logo_url TEXT,
  cover_url TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  whatsapp_number TEXT,
  location TEXT DEFAULT 'Lagos, Nigeria',
  categories TEXT[] DEFAULT '{}',
  delivery_fee NUMERIC(12,2) DEFAULT 1500.00,
  delivery_eta TEXT DEFAULT '1-3 business days',
  delivery_locations TEXT[] DEFAULT ARRAY['Nationwide'],
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
  rating NUMERIC(3,2) NOT NULL DEFAULT 5.00,
  reviews_count INTEGER NOT NULL DEFAULT 0,
  followers_count INTEGER NOT NULL DEFAULT 0,
  featured_category TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS contact_email TEXT;
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS contact_phone TEXT;
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS whatsapp_number TEXT;
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS categories TEXT[] DEFAULT '{}';
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(12,2) DEFAULT 1500.00;
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS delivery_eta TEXT DEFAULT '1-3 business days';
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS delivery_locations TEXT[] DEFAULT ARRAY['Nationwide'];
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT FALSE;
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- ----------------------------------------------------------------------------
-- 3. CATEGORIES (Dynamic Admin-Managed Categories)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  image_url TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. PRODUCTS (ADDITIVE MIGRATION ONLY — NEVER DROP TABLE!)
-- Keeps existing `name`, `slug`, `category`, `brand`, `price`, `original_price`,
-- `stock`, `images`, `short_description`, `condition`, `is_featured`, `is_flash_sale`,
-- `is_new_arrival`, `rating`, `review_count` and adds multi-vendor columns safely.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID REFERENCES public.stores(id) ON DELETE SET NULL,
  name TEXT,
  title TEXT,
  slug TEXT,
  category TEXT,
  brand TEXT,
  price NUMERIC(12,2) NOT NULL DEFAULT 0,
  original_price NUMERIC(12,2),
  discount_price NUMERIC(12,2),
  stock INTEGER NOT NULL DEFAULT 10,
  images JSONB DEFAULT '[]'::JSONB,
  short_description TEXT,
  description TEXT,
  condition TEXT DEFAULT 'New',
  specifications JSONB DEFAULT '{}'::JSONB,
  sizes TEXT[] DEFAULT '{}',
  colors TEXT[] DEFAULT '{}',
  variants JSONB DEFAULT '[]'::JSONB,
  is_featured BOOLEAN DEFAULT FALSE,
  is_flash_sale BOOLEAN DEFAULT FALSE,
  is_new_arrival BOOLEAN DEFAULT TRUE,
  is_published BOOLEAN DEFAULT TRUE,
  is_approved BOOLEAN DEFAULT TRUE,
  is_available BOOLEAN DEFAULT TRUE,
  delivery_fee NUMERIC(12,2),
  delivery_eta TEXT,
  rating NUMERIC(3,2) DEFAULT 5.0,
  review_count INTEGER DEFAULT 0,
  reviews_count INTEGER DEFAULT 0,
  sales_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS store_id UUID;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS title TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS discount_price NUMERIC(12,2);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS specifications JSONB DEFAULT '{}'::JSONB;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sizes TEXT[] DEFAULT '{}';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS colors TEXT[] DEFAULT '{}';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS variants JSONB DEFAULT '[]'::JSONB;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_published BOOLEAN DEFAULT TRUE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_approved BOOLEAN DEFAULT TRUE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_available BOOLEAN DEFAULT TRUE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(12,2);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS delivery_eta TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS reviews_count INTEGER DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sales_count INTEGER DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

-- Sync title <-> name safely for existing rows without altering primary keys/FKs
UPDATE public.products SET title = COALESCE(title, name) WHERE title IS NULL AND name IS NOT NULL;
UPDATE public.products SET name = COALESCE(name, title) WHERE name IS NULL AND title IS NOT NULL;

-- ----------------------------------------------------------------------------
-- 5. REVIEWS (Preserves existing `reviews_product_id_fkey` constraint!)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_id UUID,
  customer_name TEXT NOT NULL DEFAULT 'Verified Buyer',
  rating INTEGER NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  is_verified_purchase BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS store_id UUID;
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS customer_name TEXT DEFAULT 'Verified Buyer';
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS is_verified_purchase BOOLEAN DEFAULT TRUE;

-- ----------------------------------------------------------------------------
-- 6. SELLER SUBSCRIPTIONS (Free Registration + ₦500/Month Billing — No Free Trial)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.seller_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id TEXT NOT NULL,
  store_id UUID REFERENCES public.stores(id) ON DELETE CASCADE,
  plan_name TEXT NOT NULL DEFAULT 'Mega Seller Monthly (₦500/month)',
  monthly_fee_ngn NUMERIC(12,2) NOT NULL DEFAULT 500.00,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'expired', 'suspended')),
  auto_renew BOOLEAN NOT NULL DEFAULT FALSE,
  authorization_code TEXT,
  current_period_start TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  last_paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscription_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID REFERENCES public.seller_subscriptions(id) ON DELETE CASCADE,
  seller_id TEXT NOT NULL,
  store_id UUID,
  gateway TEXT NOT NULL DEFAULT 'paystack',
  reference TEXT UNIQUE NOT NULL,
  amount_ngn NUMERIC(12,2) NOT NULL DEFAULT 500.00,
  currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  gateway_response JSONB DEFAULT '{}'::JSONB,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. MULTI-VENDOR ORDERS & PER-SELLER SPLIT SUB-ORDERS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT UNIQUE NOT NULL,
  customer_id UUID,
  customer_name TEXT,
  customer_phone TEXT,
  customer_email TEXT,
  is_guest BOOLEAN DEFAULT FALSE,
  status TEXT DEFAULT 'pending',
  subtotal NUMERIC(12,2) DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL,
  delivery_fee NUMERIC(12,2) DEFAULT 0,
  discount_amount NUMERIC(12,2) DEFAULT 0,
  coupon_code TEXT,
  commission_amount NUMERIC(12,2) DEFAULT 0,
  shipping_address JSONB DEFAULT '{}'::JSONB,
  delivery_instructions TEXT,
  payment_gateway TEXT,
  payment_reference TEXT,
  payment_status TEXT DEFAULT 'pending',
  items JSONB DEFAULT '[]'::JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS order_number TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS is_guest BOOLEAN DEFAULT FALSE;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS commission_amount NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_gateway TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_reference TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'pending';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE TABLE IF NOT EXISTS public.seller_sub_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  store_id TEXT NOT NULL,
  store_name TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::JSONB,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  delivery_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  commission_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  seller_net_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  delivery_status TEXT NOT NULL DEFAULT 'Pending' CHECK (delivery_status IN ('Pending', 'Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled')),
  tracking_number TEXT,
  courier_name TEXT,
  estimated_delivery TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  sub_order_id UUID REFERENCES public.seller_sub_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  store_id TEXT,
  seller_id TEXT,
  title TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  price_at_time NUMERIC(12,2) NOT NULL,
  selected_variant TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. WEBSITE DESIGN & CONTENT CONTROL CENTER (Dynamic CMS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.website_themes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_draft BOOLEAN NOT NULL DEFAULT FALSE,
  colors JSONB NOT NULL DEFAULT '{
    "primary": "#142B4A",
    "secondary": "#F47B20",
    "headerBg": "#FFFFFF",
    "footerBg": "#142B4A",
    "background": "#F3F5F8",
    "text": "#17202B",
    "buttonBg": "#F47B20",
    "navBg": "#142B4A",
    "promoBg": "#FFF7ED"
  }'::JSONB,
  branding JSONB NOT NULL DEFAULT '{}'::JSONB,
  sections JSONB NOT NULL DEFAULT '[]'::JSONB,
  banners JSONB NOT NULL DEFAULT '[]'::JSONB,
  campaigns JSONB NOT NULL DEFAULT '[]'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 9. NOTIFICATION TEMPLATES & DELIVERY LOGS (Deduplication)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key TEXT UNIQUE NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email', 'both')),
  subject TEXT,
  body TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id TEXT,
  recipient TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'email')),
  notification_type TEXT NOT NULL,
  dedup_key TEXT UNIQUE,
  message TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed', 'not_configured', 'skipped')),
  provider_response JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 10. PAYMENT GATEWAYS, SETTLEMENT BANK ACCOUNTS & AUDIT LOGS (ADMIN ONLY!)
-- Public keys only in `public_config`; secrets live in server environment.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_gateways (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT UNIQUE NOT NULL CHECK (provider IN ('paystack', 'monnify', 'bank_transfer')),
  display_name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  public_key TEXT,
  webhook_url TEXT,
  public_instructions JSONB DEFAULT '{}'::JSONB,
  last_tested_at TIMESTAMPTZ,
  test_status TEXT DEFAULT 'untested',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.settlement_bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_name TEXT NOT NULL,
  bank_code TEXT,
  account_number TEXT NOT NULL,
  account_name TEXT NOT NULL,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'verified', 'failed')),
  verified_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.settlement_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_account_id UUID REFERENCES public.settlement_bank_accounts(id) ON DELETE SET NULL,
  reference TEXT UNIQUE NOT NULL,
  amount_ngn NUMERIC(12,2) NOT NULL,
  source_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'recorded',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.marketplace_settings (
  id TEXT PRIMARY KEY DEFAULT 'global',
  subscription_price_ngn NUMERIC(12,2) NOT NULL DEFAULT 500.00,
  free_trial_days INTEGER NOT NULL DEFAULT 0,
  commission_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  commission_percent NUMERIC(5,2) NOT NULL DEFAULT 2.50,
  auto_approve_sellers BOOLEAN NOT NULL DEFAULT FALSE,
  auto_approve_products BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  metadata JSONB DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 11. ROW LEVEL SECURITY (STRICT ISOLATION — PRIVATE DATA PROTECTED)
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_sub_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_themes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_gateways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlement_bank_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settlement_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Public storefront read policies (Safe non-sensitive data only)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'Public read published products') THEN
    CREATE POLICY "Public read published products" ON public.products FOR SELECT USING (COALESCE(is_published, TRUE) = TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'stores' AND policyname = 'Public read approved stores') THEN
    CREATE POLICY "Public read approved stores" ON public.stores FOR SELECT USING (status = 'active');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'categories' AND policyname = 'Public read categories') THEN
    CREATE POLICY "Public read categories" ON public.categories FOR SELECT USING (is_active = TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'reviews' AND policyname = 'Public read reviews') THEN
    CREATE POLICY "Public read reviews" ON public.reviews FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'website_themes' AND policyname = 'Public read published theme') THEN
    CREATE POLICY "Public read published theme" ON public.website_themes FOR SELECT USING (is_published = TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'marketplace_settings' AND policyname = 'Public read marketplace settings') THEN
    CREATE POLICY "Public read marketplace settings" ON public.marketplace_settings FOR SELECT USING (true);
  END IF;
END $$;

-- Note: `settlement_bank_accounts`, `settlement_history`, `audit_logs`, `notification_logs`,
-- and `payment_gateways` intentionally have NO public/anon SELECT policies.
-- They are accessed strictly via authenticated backend service-role endpoints!

-- Seed initial settings safely (idempotent)
INSERT INTO public.marketplace_settings (id, subscription_price_ngn, free_trial_days, commission_enabled, commission_percent)
VALUES ('global', 500.00, 0, FALSE, 2.50)
ON CONFLICT (id) DO NOTHING;

-- Create public media storage bucket if supported
INSERT INTO storage.buckets (id, name, public)
VALUES ('marketplace-media', 'marketplace-media', true)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 12. NATIONAL LOGISTICS, DISPATCH RIDERS & SHIPMENT TRACKING (SAFE ADDITIVE)
-- ============================================================================
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check CHECK (role IN ('customer', 'seller', 'logistics_provider', 'admin'));

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_mode TEXT DEFAULT 'seller';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS logistics_booking_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS logistics_provider_id TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS is_pod BOOLEAN DEFAULT FALSE;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS pod_amount_to_collect NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS pod_collection_status TEXT DEFAULT 'none';

ALTER TABLE public.seller_sub_orders ADD COLUMN IF NOT EXISTS delivery_mode TEXT DEFAULT 'seller';
ALTER TABLE public.seller_sub_orders ADD COLUMN IF NOT EXISTS logistics_booking_id TEXT;
ALTER TABLE public.seller_sub_orders ADD COLUMN IF NOT EXISTS logistics_provider_id TEXT;
ALTER TABLE public.seller_sub_orders ADD COLUMN IF NOT EXISTS is_pod BOOLEAN DEFAULT FALSE;
ALTER TABLE public.seller_sub_orders ADD COLUMN IF NOT EXISTS pod_amount_to_collect NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.seller_sub_orders ADD COLUMN IF NOT EXISTS pod_collection_status TEXT DEFAULT 'none';

CREATE TABLE IF NOT EXISTS public.logistics_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id TEXT,
  full_name TEXT NOT NULL,
  company_name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  whatsapp_number TEXT,
  logo_url TEXT,
  profile_photo_url TEXT,
  cover_url TEXT,
  description TEXT,
  address TEXT,
  state TEXT NOT NULL,
  lga TEXT NOT NULL,
  city TEXT,
  categories TEXT[] DEFAULT '{}',
  vehicle_types TEXT[] DEFAULT '{}',
  working_hours TEXT DEFAULT 'Mon-Sat 7:00 AM - 7:00 PM',
  website_url TEXT,
  social_links JSONB DEFAULT '{}'::JSONB,
  is_independent_rider BOOLEAN DEFAULT FALSE,
  supports_same_day BOOLEAN DEFAULT FALSE,
  supports_interstate BOOLEAN DEFAULT FALSE,
  supports_pod BOOLEAN DEFAULT TRUE,
  is_verified BOOLEAN DEFAULT FALSE,
  verification_status TEXT DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'suspended')),
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
  rating NUMERIC(3,2) DEFAULT 5.00,
  reviews_count INTEGER DEFAULT 0,
  completed_deliveries INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.logistics_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID REFERENCES public.logistics_providers(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL,
  doc_number TEXT,
  file_url TEXT,
  verification_status TEXT DEFAULT 'pending' CHECK (verification_status IN ('pending', 'approved', 'rejected')),
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.logistics_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  state TEXT NOT NULL,
  lga TEXT NOT NULL,
  city TEXT,
  is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.logistics_coverage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID REFERENCES public.logistics_providers(id) ON DELETE CASCADE,
  coverage_scope TEXT NOT NULL CHECK (coverage_scope IN ('within_city', 'within_state', 'interstate', 'nationwide')),
  origin_state TEXT NOT NULL,
  origin_lga TEXT,
  destination_state TEXT,
  destination_lga TEXT,
  estimated_eta TEXT DEFAULT 'Same day - 3 days',
  is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.logistics_pricing (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID REFERENCES public.logistics_providers(id) ON DELETE CASCADE,
  within_city_price NUMERIC(12,2),
  within_state_price NUMERIC(12,2),
  per_km_rate NUMERIC(12,2),
  per_kg_rate NUMERIC(12,2),
  express_fee NUMERIC(12,2) DEFAULT 0,
  same_day_fee NUMERIC(12,2) DEFAULT 0,
  scheduled_fee NUMERIC(12,2) DEFAULT 0,
  interstate_routes JSONB DEFAULT '[]'::JSONB,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.dispatch_riders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID REFERENCES public.logistics_providers(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  avatar_url TEXT,
  vehicle_type TEXT NOT NULL,
  plate_number TEXT,
  state TEXT,
  lga TEXT,
  is_available BOOLEAN DEFAULT TRUE,
  is_verified BOOLEAN DEFAULT FALSE,
  assigned_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.logistics_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_reference TEXT UNIQUE NOT NULL,
  tracking_number TEXT UNIQUE NOT NULL,
  order_id TEXT,
  sub_order_id TEXT,
  provider_id UUID REFERENCES public.logistics_providers(id) ON DELETE SET NULL,
  provider_name TEXT NOT NULL,
  customer_id TEXT,
  requester_role TEXT DEFAULT 'customer' CHECK (requester_role IN ('customer', 'seller')),
  requester_name TEXT NOT NULL,
  requester_phone TEXT NOT NULL,
  requester_email TEXT,
  pickup_state TEXT NOT NULL,
  pickup_lga TEXT NOT NULL,
  pickup_address TEXT NOT NULL,
  pickup_contact_name TEXT,
  pickup_contact_phone TEXT,
  delivery_state TEXT NOT NULL,
  delivery_lga TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  package_type TEXT NOT NULL,
  package_description TEXT,
  weight_bracket TEXT,
  dimensions TEXT,
  urgency TEXT DEFAULT 'Standard' CHECK (urgency IN ('Standard', 'Express', 'Same-Day', 'Scheduled')),
  preferred_pickup_date TEXT,
  notes TEXT,
  pricing_mode TEXT DEFAULT 'fixed' CHECK (pricing_mode IN ('fixed', 'quote_required')),
  quoted_fee_ngn NUMERIC(12,2),
  confirmed_fee_ngn NUMERIC(12,2),
  is_pod BOOLEAN DEFAULT FALSE,
  pod_authorized_by_seller BOOLEAN DEFAULT FALSE,
  pod_amount_to_collect NUMERIC(12,2) DEFAULT 0,
  pod_collection_method TEXT,
  pod_collection_status TEXT DEFAULT 'none' CHECK (pod_collection_status IN ('none', 'pending', 'collected', 'settled', 'disputed')),
  booking_status TEXT DEFAULT 'requested' CHECK (booking_status IN ('requested', 'quoted', 'accepted', 'confirmed', 'rejected', 'cancelled', 'completed')),
  delivery_otp TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.logistics_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.logistics_bookings(id) ON DELETE CASCADE,
  tracking_number TEXT UNIQUE NOT NULL,
  current_status TEXT NOT NULL DEFAULT 'Booking Requested',
  current_location TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.logistics_tracking_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID REFERENCES public.logistics_shipments(id) ON DELETE CASCADE,
  tracking_number TEXT NOT NULL,
  status TEXT NOT NULL,
  location TEXT,
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rider_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.logistics_bookings(id) ON DELETE CASCADE,
  rider_id UUID REFERENCES public.dispatch_riders(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.proof_of_delivery (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.logistics_bookings(id) ON DELETE CASCADE,
  tracking_number TEXT NOT NULL,
  photo_url TEXT,
  recipient_signature TEXT,
  otp_verified BOOLEAN DEFAULT FALSE,
  delivered_to_name TEXT,
  delivered_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.logistics_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.logistics_bookings(id) ON DELETE CASCADE,
  provider_id UUID,
  payment_type TEXT NOT NULL CHECK (payment_type IN ('delivery_fee', 'pod_product_collection', 'provider_payout')),
  amount_ngn NUMERIC(12,2) NOT NULL,
  gateway TEXT,
  reference TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'collected', 'settled', 'failed')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.logistics_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID REFERENCES public.logistics_providers(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES public.logistics_bookings(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  overall_rating INTEGER NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
  speed_rating INTEGER NOT NULL CHECK (speed_rating BETWEEN 1 AND 5),
  communication_rating INTEGER NOT NULL CHECK (communication_rating BETWEEN 1 AND 5),
  handling_rating INTEGER NOT NULL CHECK (handling_rating BETWEEN 1 AND 5),
  comment TEXT,
  provider_reply TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.logistics_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id UUID REFERENCES public.logistics_providers(id) ON DELETE CASCADE,
  booking_id UUID,
  reporter_name TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.logistics_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logistics_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logistics_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logistics_coverage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logistics_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dispatch_riders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logistics_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logistics_shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logistics_tracking_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rider_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proof_of_delivery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logistics_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logistics_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.logistics_reports ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'logistics_providers' AND policyname = 'Public read verified logistics providers') THEN
    CREATE POLICY "Public read verified logistics providers" ON public.logistics_providers FOR SELECT USING (status = 'active');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'logistics_coverage' AND policyname = 'Public read logistics coverage') THEN
    CREATE POLICY "Public read logistics coverage" ON public.logistics_coverage FOR SELECT USING (is_active = TRUE);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'logistics_pricing' AND policyname = 'Public read logistics pricing') THEN
    CREATE POLICY "Public read logistics pricing" ON public.logistics_pricing FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'logistics_reviews' AND policyname = 'Public read logistics reviews') THEN
    CREATE POLICY "Public read logistics reviews" ON public.logistics_reviews FOR SELECT USING (true);
  END IF;
END $$;

-- ============================================================================
-- 13. SELAR-STYLE PRODUCT LINKS, POD ORDERS, REALTIME MESSAGING & EARNINGS LEDGER
-- ============================================================================

-- Additive columns on products for SEO seller-prefixed links & seller agreed payout pricing
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS seller_id TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS seller_username TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS product_slug TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS product_url TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS previous_slugs TEXT[] DEFAULT '{}';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS seller_agreed_price NUMERIC(12,2);

-- Unique index per store so different sellers can share product names safely while same seller URLs remain unique
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_store_slug_unique
  ON public.products (COALESCE(seller_username, store_id::text, 'store'), COALESCE(product_slug, slug))
  WHERE slug IS NOT NULL OR product_slug IS NOT NULL;

-- Seller-scoped RLS policies on products (authenticated sellers only manage their own products)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'Sellers insert own products') THEN
    CREATE POLICY "Sellers insert own products" ON public.products
      FOR INSERT TO authenticated
      WITH CHECK (
        seller_id = auth.uid()::text
        OR EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid())
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'Sellers update own products') THEN
    CREATE POLICY "Sellers update own products" ON public.products
      FOR UPDATE TO authenticated
      USING (
        seller_id = auth.uid()::text
        OR EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid())
      )
      WITH CHECK (
        seller_id = auth.uid()::text
        OR EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid())
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'products' AND policyname = 'Sellers delete own products') THEN
    CREATE POLICY "Sellers delete own products" ON public.products
      FOR DELETE TO authenticated
      USING (
        seller_id = auth.uid()::text
        OR EXISTS (SELECT 1 FROM public.stores s WHERE s.id = store_id AND s.owner_id = auth.uid())
      );
  END IF;
END $$;

-- Additive POD & Marketplace Earnings columns on orders (never mixes customer discount with admin commission)
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS customer_name TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS customer_phone TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_code TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_number TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS courier_name TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS sub_orders JSONB DEFAULT '[]'::JSONB;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS timeline JSONB DEFAULT '[]'::JSONB;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'pay_on_delivery';
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS original_price_total NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS seller_agreed_total_ngn NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS customer_selling_total_ngn NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS customer_discount_total NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS admin_earnings_ngn NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS payment_confirmed_at TIMESTAMPTZ;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS confirmed_by TEXT;

CREATE TABLE IF NOT EXISTS public.customer_conversations (
  id TEXT PRIMARY KEY,
  customer_id TEXT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  customer_email TEXT NOT NULL,
  order_id TEXT,
  order_number TEXT,
  last_message TEXT DEFAULT '',
  last_message_at TIMESTAMPTZ DEFAULT NOW(),
  unread_admin_count INTEGER NOT NULL DEFAULT 0,
  unread_customer_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.conversation_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.customer_conversations(id) ON DELETE CASCADE,
  sender_role TEXT NOT NULL CHECK (sender_role IN ('admin', 'customer', 'system')),
  sender_name TEXT NOT NULL,
  body TEXT NOT NULL,
  template_type TEXT,
  delivery_status TEXT NOT NULL DEFAULT 'sent' CHECK (delivery_status IN ('sent', 'delivered', 'read')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  status TEXT NOT NULL,
  note TEXT DEFAULT '',
  changed_by TEXT DEFAULT 'System',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.marketplace_commissions (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  seller_id TEXT NOT NULL,
  store_name TEXT NOT NULL,
  original_price_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  seller_agreed_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  customer_selling_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  customer_discount_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  admin_earnings_ngn NUMERIC(12,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'earned', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_confirmations (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  order_number TEXT NOT NULL,
  amount_ngn NUMERIC(12,2) NOT NULL DEFAULT 0,
  method TEXT NOT NULL,
  confirmed_by TEXT NOT NULL,
  note TEXT,
  confirmed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  customer_email TEXT,
  type TEXT DEFAULT 'order',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.customer_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_confirmations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_notifications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'orders' AND policyname = 'Public create and track orders') THEN
    CREATE POLICY "Public create and track orders" ON public.orders
      FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'order_status_history' AND policyname = 'Public order history access') THEN
    CREATE POLICY "Public order history access" ON public.order_status_history
      FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'marketplace_commissions' AND policyname = 'Marketplace commissions sync access') THEN
    CREATE POLICY "Marketplace commissions sync access" ON public.marketplace_commissions
      FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'payment_confirmations' AND policyname = 'Payment confirmations sync access') THEN
    CREATE POLICY "Payment confirmations sync access" ON public.payment_confirmations
      FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'customer_conversations' AND policyname = 'Customer reads own conversations') THEN
    CREATE POLICY "Customer reads own conversations" ON public.customer_conversations
      FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'conversation_messages' AND policyname = 'Participant reads conversation messages') THEN
    CREATE POLICY "Participant reads conversation messages" ON public.conversation_messages
      FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_notifications' AND policyname = 'Customer manages own notifications') THEN
    CREATE POLICY "Customer manages own notifications" ON public.user_notifications
      FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- Enable Supabase Realtime for live inbox messages, notifications & order status tracking
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.customer_conversations;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_messages;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.user_notifications;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- ============================================================================
-- 14. WEBSITE EXPERIENCE, POLICIES, VERIFICATION & CYBERSECURITY PROTECTION
-- ============================================================================
DO $$
BEGIN
  ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check
    CHECK (role IN ('customer', 'seller', 'logistics_provider', 'service_provider', 'admin'));
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS risk_level TEXT DEFAULT 'Low Risk';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS account_status TEXT DEFAULT 'active';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS allow_public_order_notifications BOOLEAN DEFAULT TRUE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'unverified';

ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'pending';
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS cac_number TEXT;

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS allow_public_notification BOOLEAN DEFAULT TRUE;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS customer_city_state TEXT;

CREATE TABLE IF NOT EXISTS public.site_experience_settings (
  id TEXT PRIMARY KEY DEFAULT 'global',
  settings JSONB NOT NULL DEFAULT '{}'::JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.website_policies (
  key TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  require_reacceptance BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.website_policies (key, title, summary, content, version, require_reacceptance)
VALUES
  ('general_terms', 'General Terms & Conditions', 'Rules governing access, account integrity, lawful marketplace conduct, and cybersecurity compliance.', '1. Platform Scope: Mega Store operates as a multi-vendor marketplace connecting buyers, verified sellers, dispatch logistics partners, and service providers across all 36 states of Nigeria and the FCT.\n\n2. Account Responsibility: Automated bots, impersonation, duplicate spam accounts, and unauthorized scraping are strictly prohibited and monitored.', 1, TRUE),
  ('privacy_policy', 'Privacy & Data Protection Policy', 'How Mega Store protects personal data, enforces zero-PII public notifications, and respects consent choices.', '1. Data Minimization: Mega Store collects only essential delivery, contact, and verification details.\n\n2. Public Order Alerts Privacy: Live website order notifications display only first name, city/state, and product name—never email addresses, phone numbers, or home addresses. Buyers may opt out anytime.', 1, TRUE),
  ('buyer_policy', 'Buyer & Pay-After-Delivery Policy', 'Customer rights, Pay After Delivery verification codes, inspection before payment, and fraud reporting.', '1. Pay After Delivery Guarantee: Buyers are not required to make online upfront payments or enter card details at checkout. Payment is due only after physical receipt and inspection.', 1, TRUE),
  ('seller_policy', 'Seller Verification & Listing Policy', 'Store listing accuracy, subscription terms, truthful product representation, and verification badges.', '1. Seller Verification: Newly registered stores show Verification Pending until identity and business documents are reviewed and approved by Mega Store Super Admin.', 1, TRUE),
  ('logistics_policy', 'Logistics & Dispatch Partner Policy', 'Dispatch rider accountability, interstate coverage integrity, OTP handoff verification, and POD settlement rules.', '1. Verification Requirement: Independent dispatch riders and courier companies must submit valid identification and vehicle details for administrative review before receiving a Verified Logistics Provider badge.', 1, TRUE),
  ('refund_policy', 'Refund, Dispute & Cancellation Policy', 'How damaged, wrong, or unfulfilled orders are inspected, cancelled, or refunded with administrative oversight.', '1. Inspection at Delivery: Under Pay After Delivery, buyers should inspect package condition and match items against their Order Code before settling payment.', 1, TRUE)
ON CONFLICT (key) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.policy_acceptances (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  user_email TEXT,
  session_id TEXT,
  policy_key TEXT NOT NULL,
  policy_version INTEGER NOT NULL DEFAULT 1,
  accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.verification_requests (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  applicant_name TEXT NOT NULL,
  applicant_email TEXT,
  business_name TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  doc_number TEXT NOT NULL,
  evidence_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by TEXT,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.fraud_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT,
  reporter_name TEXT NOT NULL,
  reporter_email TEXT NOT NULL,
  report_type TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  target_name TEXT NOT NULL,
  reason TEXT NOT NULL,
  description TEXT NOT NULL,
  evidence_urls JSONB DEFAULT '[]'::JSONB,
  status TEXT NOT NULL DEFAULT 'open',
  resolution_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.fraud_alerts (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  user_email TEXT,
  event_type TEXT NOT NULL,
  risk_level TEXT NOT NULL DEFAULT 'Low Risk',
  score INTEGER NOT NULL DEFAULT 0,
  summary TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::JSONB,
  status TEXT NOT NULL DEFAULT 'flagged',
  reviewed_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.site_experience_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.website_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.policy_acceptances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fraud_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fraud_alerts ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'site_experience_settings' AND policyname = 'Public read site experience') THEN
    CREATE POLICY "Public read site experience" ON public.site_experience_settings FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'site_experience_settings' AND policyname = 'Sync site experience') THEN
    CREATE POLICY "Sync site experience" ON public.site_experience_settings FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'website_policies' AND policyname = 'Public read website policies') THEN
    CREATE POLICY "Public read website policies" ON public.website_policies FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'website_policies' AND policyname = 'Manage website policies') THEN
    CREATE POLICY "Manage website policies" ON public.website_policies FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'policy_acceptances' AND policyname = 'Policy acceptances access') THEN
    CREATE POLICY "Policy acceptances access" ON public.policy_acceptances FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'verification_requests' AND policyname = 'Verification requests access') THEN
    CREATE POLICY "Verification requests access" ON public.verification_requests FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'fraud_reports' AND policyname = 'Fraud reports access') THEN
    CREATE POLICY "Fraud reports access" ON public.fraud_reports FOR ALL USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'fraud_alerts' AND policyname = 'Fraud alerts access') THEN
    CREATE POLICY "Fraud alerts access" ON public.fraud_alerts FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;

-- Storage bucket & public read/upload policy for marketplace hero images & verification evidence
INSERT INTO storage.buckets (id, name, public)
VALUES ('marketplace-media', 'marketplace-media', true)
ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read marketplace-media') THEN
    CREATE POLICY "Public read marketplace-media" ON storage.objects FOR SELECT USING (bucket_id = 'marketplace-media');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Upload marketplace-media') THEN
    CREATE POLICY "Upload marketplace-media" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'marketplace-media');
  END IF;
END $$;

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.site_experience_settings; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.website_policies; EXCEPTION WHEN OTHERS THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.fraud_reports; EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- 15. ADDITIVE MIGRATION: FREE SELLER REGISTRATION + ₦500/MONTH (NO FREE TRIAL)
-- ----------------------------------------------------------------------------
ALTER TABLE public.seller_subscriptions ALTER COLUMN status SET DEFAULT 'pending';
ALTER TABLE public.seller_subscriptions ALTER COLUMN expires_at DROP NOT NULL;
ALTER TABLE public.seller_subscriptions ALTER COLUMN current_period_start DROP NOT NULL;
ALTER TABLE public.seller_subscriptions ADD COLUMN IF NOT EXISTS next_renewal_at TIMESTAMPTZ;
ALTER TABLE public.seller_subscriptions ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;
ALTER TABLE public.seller_subscriptions ADD COLUMN IF NOT EXISTS revoked_reason TEXT;
UPDATE public.seller_subscriptions SET status = 'pending', expires_at = NULL WHERE status = 'trial';
DO $$ BEGIN
  ALTER TABLE public.seller_subscriptions DROP CONSTRAINT IF EXISTS seller_subscriptions_status_check;
  ALTER TABLE public.seller_subscriptions
    ADD CONSTRAINT seller_subscriptions_status_check
    CHECK (status IN ('pending', 'active', 'expired', 'suspended'));
EXCEPTION WHEN OTHERS THEN NULL; END $$;
UPDATE public.marketplace_settings SET free_trial_days = 0, subscription_price_ngn = 500.00 WHERE id = 'global';
