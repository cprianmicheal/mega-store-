-- ============================================================================
-- MEGA STORE — APP VS WEBSITE INSTALL PROMPT (PWA) SUPABASE SQL SCRIPT
-- Safe & self-contained: works even if public.profiles does not exist yet!
-- Paste directly into Supabase Dashboard -> SQL Editor -> Run
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 0. Safe admin-check helper (never throws 42P01 if public.profiles is missing)
CREATE OR REPLACE FUNCTION public.is_mega_store_admin()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_admin BOOLEAN := FALSE;
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN (''admin'', ''super_admin''))'
    INTO v_is_admin;
  END IF;
  RETURN COALESCE(v_is_admin, FALSE);
END;
$$;

-- 1. Remote settings so you can customize or toggle the notification from Supabase
CREATE TABLE IF NOT EXISTS public.app_install_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  headline TEXT NOT NULL DEFAULT 'Download Mega Store App',
  subheadline TEXT NOT NULL DEFAULT 'Faster shopping on your phone or continue on the website.',
  app_button_label TEXT NOT NULL DEFAULT 'Download',
  website_button_label TEXT NOT NULL DEFAULT 'Web',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.app_install_settings (id, is_enabled, headline, subheadline, app_button_label, website_button_label)
VALUES (
  'default',
  TRUE,
  'Download Mega Store App',
  'Faster shopping on your phone or continue on the website.',
  'Download',
  'Web'
)
ON CONFLICT (id) DO NOTHING;

-- 2. Visitor choice log (tracks Download App vs Continue on Website analytics)
CREATE TABLE IF NOT EXISTS public.app_install_prompts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  session_key TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN (
    'shown',
    'accepted',
    'dismissed',
    'ios_guide_opened',
    'browser_guide_opened',
    'continue_website',
    'installed'
  )),
  device_type TEXT NOT NULL DEFAULT 'mobile' CHECK (device_type IN ('mobile', 'tablet', 'desktop')),
  platform TEXT NOT NULL DEFAULT 'other' CHECK (platform IN ('android', 'ios', 'desktop', 'other')),
  page_path TEXT DEFAULT '/',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_install_prompts_action_created
  ON public.app_install_prompts (action, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_app_install_prompts_platform
  ON public.app_install_prompts (platform, device_type);

-- 3. Strict Row Level Security (RLS)
ALTER TABLE public.app_install_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_install_prompts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read app install settings" ON public.app_install_settings;
CREATE POLICY "Public read app install settings"
  ON public.app_install_settings FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admins manage app install settings" ON public.app_install_settings;
CREATE POLICY "Admins manage app install settings"
  ON public.app_install_settings FOR ALL
  USING (public.is_mega_store_admin())
  WITH CHECK (public.is_mega_store_admin());

DROP POLICY IF EXISTS "Visitors can log app install choice" ON public.app_install_prompts;
CREATE POLICY "Visitors can log app install choice"
  ON public.app_install_prompts FOR INSERT
  WITH CHECK (TRUE);

DROP POLICY IF EXISTS "Admins read app install analytics" ON public.app_install_prompts;
CREATE POLICY "Admins read app install analytics"
  ON public.app_install_prompts FOR SELECT
  USING (public.is_mega_store_admin());

DROP POLICY IF EXISTS "Admins delete app install analytics" ON public.app_install_prompts;
CREATE POLICY "Admins delete app install analytics"
  ON public.app_install_prompts FOR DELETE
  USING (public.is_mega_store_admin());
