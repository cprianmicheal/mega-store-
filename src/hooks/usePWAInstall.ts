import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type AppInstallAction =
  | 'shown'
  | 'accepted'
  | 'dismissed'
  | 'ios_guide_opened'
  | 'browser_guide_opened'
  | 'continue_website'
  | 'installed';

export interface AppInstallSettings {
  is_enabled: boolean;
  headline: string;
  subheadline: string;
  app_button_label: string;
  website_button_label: string;
}

const DEFAULT_SETTINGS: AppInstallSettings = {
  is_enabled: true,
  headline: 'Download Mega Store App',
  subheadline: 'Faster shopping on your phone or continue on the website.',
  app_button_label: 'Download',
  website_button_label: 'Web',
};

const SESSION_KEY_STORAGE = 'ms_pwa_session_key';

function getOrCreateSessionKey(): string {
  try {
    let existing = sessionStorage.getItem(SESSION_KEY_STORAGE);
    if (!existing) {
      existing = `pwa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(SESSION_KEY_STORAGE, existing);
    }
    return existing;
  } catch {
    return `pwa-${Date.now().toString(36)}`;
  }
}

export function detectClientPlatform(): { deviceType: 'mobile' | 'tablet' | 'desktop'; platform: 'android' | 'ios' | 'desktop' | 'other' } {
  if (typeof navigator === 'undefined') {
    return { deviceType: 'desktop', platform: 'other' };
  }
  const ua = navigator.userAgent.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(ua) || (ua.includes('macintosh') && typeof document !== 'undefined' && 'ontouchend' in document);
  const isAndroid = /android/.test(ua);
  const isTablet = /ipad|tablet|(android(?!.*mobile))/.test(ua);
  const isMobile = !isTablet && /iphone|ipod|android.*mobile|windows phone|blackberry/.test(ua);

  return {
    deviceType: isTablet ? 'tablet' : isMobile ? 'mobile' : 'desktop',
    platform: isIOS ? 'ios' : isAndroid ? 'android' : !isMobile && !isTablet ? 'desktop' : 'other',
  };
}

export async function logAppInstallEvent(action: AppInstallAction, userId?: string | null): Promise<void> {
  try {
    const { deviceType, platform } = detectClientPlatform();
    const pagePath = typeof window !== 'undefined' ? window.location.pathname : '/';
    await supabase.from('app_install_prompts').insert({
      action,
      device_type: deviceType,
      platform,
      session_key: getOrCreateSessionKey(),
      page_path: pagePath.slice(0, 200),
      user_id: userId || null,
    });
  } catch {
    // Non-blocking telemetry: silently skip when offline or before SQL table is created
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [settings, setSettings] = useState<AppInstallSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const { platform } = detectClientPlatform();
    setIsIOS(platform === 'ios');
    setIsAndroid(platform === 'android');

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      void logAppInstallEvent('installed');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Optional remote copy/toggle from Supabase app_install_settings
    void (async () => {
      try {
        const { data } = await supabase
          .from('app_install_settings')
          .select('is_enabled, headline, subheadline, app_button_label, website_button_label')
          .eq('id', 'default')
          .maybeSingle();
        if (data) {
          setSettings({
            is_enabled: data.is_enabled ?? DEFAULT_SETTINGS.is_enabled,
            headline: data.headline || DEFAULT_SETTINGS.headline,
            subheadline: data.subheadline || DEFAULT_SETTINGS.subheadline,
            app_button_label: data.app_button_label || DEFAULT_SETTINGS.app_button_label,
            website_button_label: data.website_button_label || DEFAULT_SETTINGS.website_button_label,
          });
        }
      } catch {
        // Keep safe defaults if table isn't created yet or offline
      }
    })();

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = useCallback(async (userId?: string | null) => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      void logAppInstallEvent('accepted', userId);
      return true;
    }
    void logAppInstallEvent('dismissed', userId);
    return false;
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isAndroid,
    settings,
    install,
  };
}
