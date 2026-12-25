-- ============================================================================
-- MEGA STORE: SOCIAL MEDIA ADVERTISING & CAMPAIGN BOOKING SYSTEM
-- Supabase PostgreSQL Migration + Storage + Realtime + Strict RLS
-- Run safely in Supabase SQL Editor (idempotent)
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper function: checks if authenticated user is an authorized Mega Store admin
create or replace function public.is_mega_ad_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role in ('super_admin', 'ad_manager')
  );
$$;

-- 1. ad_pricing (Admin-controlled platform fees, budget options, durations, discounts)
create table if not exists public.ad_pricing (
  id text primary key default 'default',
  currency text not null default 'NGN',
  platform_daily_fees jsonb not null default '{
    "facebook": 0,
    "instagram": 0,
    "tiktok": 0,
    "whatsapp": 0,
    "multi_platform": 0
  }'::jsonb,
  daily_budget_options jsonb not null default '[3000, 5000, 10000, 20000, 50000]'::jsonb,
  min_campaign_days integer not null default 3,
  max_campaign_days integer not null default 90,
  default_service_charge_ngn numeric(12,2) not null default 0,
  discount_enabled boolean not null default false,
  discount_percent numeric(5,2) not null default 0,
  discount_label text not null default '',
  pricing_note text not null default 'All daily management fees are separate from your actual social media ad spend.',
  updated_by text,
  updated_at timestamptz not null default now()
);

-- 2. ad_packages (Admin-managed editable advertising packages)
create table if not exists public.ad_packages (
  id text primary key,
  name text not null,
  slug text not null unique,
  tagline text not null default '',
  description text not null default '',
  platforms jsonb not null default '[]'::jsonb,
  daily_management_fee_ngn numeric(12,2) not null default 0,
  suggested_daily_ad_spend_ngn numeric(12,2) not null default 0,
  min_duration_days integer not null default 3,
  service_charge_ngn numeric(12,2) not null default 0,
  discount_percent numeric(5,2) not null default 0,
  features jsonb not null default '[]'::jsonb,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. ad_bookings (Customer advertising submissions)
create table if not exists public.ad_bookings (
  id text primary key,
  booking_reference text not null unique,
  customer_id uuid references auth.users(id) on delete set null,
  customer_external_id text,
  customer_name text not null,
  email text not null,
  phone_whatsapp text not null,
  business_name text not null,
  promotion_type text not null check (promotion_type in (
    'mega_store_product',
    'external_product_link',
    'business_website',
    'whatsapp_link',
    'social_media_page',
    'service_promotion'
  )),
  mega_product_id text,
  mega_product_title text,
  target_url text default '',
  item_name text not null,
  package_id text references public.ad_packages(id) on delete set null,
  package_name text,
  platforms jsonb not null default '[]'::jsonb,
  objective text not null,
  target_audience text not null,
  target_location text not null,
  preferred_duration_days integer not null check (preferred_duration_days >= 1),
  preferred_daily_budget_ngn numeric(12,2) not null default 0,
  estimated_total_budget_ngn numeric(12,2) not null default 0,
  description text not null default '',
  caption_text text not null default '',
  extra_instructions text not null default '',
  status text not null default 'new_booking' check (status in (
    'new_booking',
    'under_review',
    'awaiting_payment',
    'awaiting_customer_approval',
    'approved',
    'ready_to_launch',
    'campaign_running',
    'paused',
    'completed',
    'rejected'
  )),
  payment_status text not null default 'unpaid' check (payment_status in (
    'unpaid',
    'pending_verification',
    'paid',
    'refunded'
  )),
  media_revision_requested boolean not null default false,
  media_revision_note text default '',
  admin_notes text default '',
  rejection_reason text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ad_bookings_customer on public.ad_bookings(customer_id);
create index if not exists idx_ad_bookings_status on public.ad_bookings(status);
create index if not exists idx_ad_bookings_email on public.ad_bookings(lower(email));

-- 4. ad_media (Uploaded promotional videos, pictures, banners)
create table if not exists public.ad_media (
  id text primary key,
  booking_id text not null references public.ad_bookings(id) on delete cascade,
  customer_id uuid references auth.users(id) on delete set null,
  media_kind text not null check (media_kind in ('image', 'video', 'banner')),
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null default 0,
  storage_provider text not null default 'supabase',
  storage_path text not null,
  public_url text not null,
  caption text default '',
  is_revision boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ad_media_booking on public.ad_media(booking_id);

-- 5. ad_quotes (Admin-issued itemized quotations separating management fee & ad spend)
create table if not exists public.ad_quotes (
  id text primary key,
  booking_id text not null references public.ad_bookings(id) on delete cascade,
  quote_number text not null unique,
  version integer not null default 1,
  daily_management_fee_ngn numeric(12,2) not null default 0,
  daily_ad_budget_ngn numeric(12,2) not null default 0,
  duration_days integer not null check (duration_days >= 1),
  total_management_fee_ngn numeric(12,2) not null default 0,
  total_ad_spend_ngn numeric(12,2) not null default 0,
  additional_charges_ngn numeric(12,2) not null default 0,
  additional_charges_note text default '',
  discount_amount_ngn numeric(12,2) not null default 0,
  discount_note text default '',
  total_amount_ngn numeric(12,2) not null default 0,
  currency text not null default 'NGN',
  status text not null default 'sent' check (status in ('draft', 'sent', 'approved', 'rejected', 'superseded')),
  admin_note text default '',
  customer_note text default '',
  sent_at timestamptz,
  responded_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_ad_quotes_booking on public.ad_quotes(booking_id);

-- 6. ad_payments (Server-verified advertising campaign payments)
create table if not exists public.ad_payments (
  id text primary key,
  booking_id text not null references public.ad_bookings(id) on delete cascade,
  quote_id text references public.ad_quotes(id) on delete set null,
  customer_id uuid references auth.users(id) on delete set null,
  reference text not null unique,
  gateway text not null,
  amount_ngn numeric(12,2) not null,
  currency text not null default 'NGN',
  status text not null default 'initialized' check (status in ('initialized', 'verified', 'failed', 'refunded')),
  verified_by text,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_ad_payments_booking on public.ad_payments(booking_id);

-- 7. ad_campaigns (Manual execution records managed by authorized admin)
create table if not exists public.ad_campaigns (
  id text primary key,
  booking_id text not null unique references public.ad_bookings(id) on delete cascade,
  status text not null default 'ready_to_launch' check (status in (
    'ready_to_launch',
    'campaign_running',
    'paused',
    'completed',
    'rejected'
  )),
  platforms jsonb not null default '[]'::jsonb,
  ad_account_label text default '',
  external_campaign_ref text default '',
  launched_manually_by text,
  start_date date,
  end_date date,
  actual_daily_budget_ngn numeric(12,2) not null default 0,
  progress_notes text default '',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 8. ad_campaign_reports (Strictly real manually entered or platform-imported metrics)
create table if not exists public.ad_campaign_reports (
  id text primary key,
  booking_id text not null references public.ad_bookings(id) on delete cascade,
  campaign_id text references public.ad_campaigns(id) on delete set null,
  customer_id uuid references auth.users(id) on delete set null,
  title text not null,
  data_source text not null check (data_source in ('manual_entry', 'platform_import')),
  impressions integer not null default 0,
  reach integer not null default 0,
  clicks integer not null default 0,
  link_visits integer not null default 0,
  messages_received integer not null default 0,
  leads_generated integer not null default 0,
  amount_spent_ngn numeric(12,2) not null default 0,
  duration_days integer not null default 0,
  other_metrics jsonb not null default '{}'::jsonb,
  summary_note text default '',
  attachment_url text default '',
  is_public_showcase boolean not null default false,
  reported_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ad_reports_booking on public.ad_campaign_reports(booking_id);

-- 9. ad_notifications (In-app + email audit trail for advertising events)
create table if not exists public.ad_notifications (
  id text primary key,
  booking_id text references public.ad_bookings(id) on delete cascade,
  recipient_role text not null check (recipient_role in ('customer', 'admin')),
  customer_id uuid references auth.users(id) on delete set null,
  recipient_email text,
  event_type text not null,
  title text not null,
  message text not null,
  channel text not null default 'in_app',
  email_status text default 'not_sent',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ad_notifications_booking on public.ad_notifications(booking_id);
create index if not exists idx_ad_notifications_customer on public.ad_notifications(customer_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.ad_pricing enable row level security;
alter table public.ad_packages enable row level security;
alter table public.ad_bookings enable row level security;
alter table public.ad_media enable row level security;
alter table public.ad_quotes enable row level security;
alter table public.ad_payments enable row level security;
alter table public.ad_campaigns enable row level security;
alter table public.ad_campaign_reports enable row level security;
alter table public.ad_notifications enable row level security;

-- Public catalog read (pricing & active packages only)
drop policy if exists "Public can view ad pricing" on public.ad_pricing;
create policy "Public can view ad pricing" on public.ad_pricing
  for select using (true);

drop policy if exists "Admins manage ad pricing" on public.ad_pricing;
create policy "Admins manage ad pricing" on public.ad_pricing
  for all using (public.is_mega_ad_admin()) with check (public.is_mega_ad_admin());

drop policy if exists "Public can view active ad packages" on public.ad_packages;
create policy "Public can view active ad packages" on public.ad_packages
  for select using (is_active = true or public.is_mega_ad_admin());

drop policy if exists "Admins manage ad packages" on public.ad_packages;
create policy "Admins manage ad packages" on public.ad_packages
  for all using (public.is_mega_ad_admin()) with check (public.is_mega_ad_admin());

-- ad_bookings: customers see & insert their own; only admins approve/price/update status
drop policy if exists "Customers read own ad bookings" on public.ad_bookings;
create policy "Customers read own ad bookings" on public.ad_bookings
  for select using (auth.uid() = customer_id or public.is_mega_ad_admin());

drop policy if exists "Customers create own ad bookings" on public.ad_bookings;
create policy "Customers create own ad bookings" on public.ad_bookings
  for insert with check (auth.uid() = customer_id and status = 'new_booking' and payment_status = 'unpaid');

drop policy if exists "Admins update ad bookings" on public.ad_bookings;
create policy "Admins update ad bookings" on public.ad_bookings
  for update using (public.is_mega_ad_admin()) with check (public.is_mega_ad_admin());

drop policy if exists "Admins delete ad bookings" on public.ad_bookings;
create policy "Admins delete ad bookings" on public.ad_bookings
  for delete using (public.is_mega_ad_admin());

-- ad_media
drop policy if exists "Customers read own ad media" on public.ad_media;
create policy "Customers read own ad media" on public.ad_media
  for select using (
    public.is_mega_ad_admin()
    or exists (
      select 1 from public.ad_bookings b
      where b.id = ad_media.booking_id and b.customer_id = auth.uid()
    )
  );

drop policy if exists "Customers upload own ad media" on public.ad_media;
create policy "Customers upload own ad media" on public.ad_media
  for insert with check (
    exists (
      select 1 from public.ad_bookings b
      where b.id = ad_media.booking_id and b.customer_id = auth.uid()
    )
    or public.is_mega_ad_admin()
  );

-- ad_quotes: customers can only read quotes for their own bookings
drop policy if exists "Customers read own ad quotes" on public.ad_quotes;
create policy "Customers read own ad quotes" on public.ad_quotes
  for select using (
    public.is_mega_ad_admin()
    or exists (
      select 1 from public.ad_bookings b
      where b.id = ad_quotes.booking_id and b.customer_id = auth.uid()
    )
  );

drop policy if exists "Admins manage ad quotes" on public.ad_quotes;
create policy "Admins manage ad quotes" on public.ad_quotes
  for all using (public.is_mega_ad_admin()) with check (public.is_mega_ad_admin());

-- ad_payments: read own; only backend service role / admin writes verified payments
drop policy if exists "Customers read own ad payments" on public.ad_payments;
create policy "Customers read own ad payments" on public.ad_payments
  for select using (auth.uid() = customer_id or public.is_mega_ad_admin());

drop policy if exists "Admins manage ad payments" on public.ad_payments;
create policy "Admins manage ad payments" on public.ad_payments
  for all using (public.is_mega_ad_admin()) with check (public.is_mega_ad_admin());

-- ad_campaigns
drop policy if exists "Customers read own ad campaigns" on public.ad_campaigns;
create policy "Customers read own ad campaigns" on public.ad_campaigns
  for select using (
    public.is_mega_ad_admin()
    or exists (
      select 1 from public.ad_bookings b
      where b.id = ad_campaigns.booking_id and b.customer_id = auth.uid()
    )
  );

drop policy if exists "Admins manage ad campaigns" on public.ad_campaigns;
create policy "Admins manage ad campaigns" on public.ad_campaigns
  for all using (public.is_mega_ad_admin()) with check (public.is_mega_ad_admin());

-- ad_campaign_reports
drop policy if exists "Customers read own or showcased ad reports" on public.ad_campaign_reports;
create policy "Customers read own or showcased ad reports" on public.ad_campaign_reports
  for select using (
    is_public_showcase = true
    or auth.uid() = customer_id
    or public.is_mega_ad_admin()
  );

drop policy if exists "Admins manage ad reports" on public.ad_campaign_reports;
create policy "Admins manage ad reports" on public.ad_campaign_reports
  for all using (public.is_mega_ad_admin()) with check (public.is_mega_ad_admin());

-- ad_notifications
drop policy if exists "Customers read own ad notifications" on public.ad_notifications;
create policy "Customers read own ad notifications" on public.ad_notifications
  for select using (auth.uid() = customer_id or public.is_mega_ad_admin());

drop policy if exists "Admins manage ad notifications" on public.ad_notifications;
create policy "Admins manage ad notifications" on public.ad_notifications
  for all using (public.is_mega_ad_admin()) with check (public.is_mega_ad_admin());

-- ============================================================================
-- SUPABASE STORAGE BUCKET (ad-media)
-- ============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ad-media',
  'ad-media',
  true,
  52428800,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Authenticated upload ad media" on storage.objects;
create policy "Authenticated upload ad media" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'ad-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Public view ad media" on storage.objects;
create policy "Public view ad media" on storage.objects
  for select
  using (bucket_id = 'ad-media');

-- ============================================================================
-- REALTIME PUBLICATION
-- ============================================================================
do $$
begin
  alter publication supabase_realtime add table public.ad_bookings;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.ad_quotes;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.ad_campaigns;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.ad_notifications;
exception when duplicate_object then null;
end $$;
