import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const DEFAULT_SUPABASE_URL = 'https://ugkvfehugcakdqbikdyx.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVna3ZmZWh1Z2Nha2RxYmlrZHl4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA5MjI4NjAsImV4cCI6MjEwNjQ5ODg2MH0.IzeQYl5RG9mDUnh1InFPw_ZAp-xvory2Z9C6XE_dSqw';

export type CredentialSource = 'custom' | 'env' | 'store' | 'default';

export interface SupabaseConfigState {
  url: string;
  anonKey: string;
  isConnected: boolean;
  isCustom: boolean;
  source: CredentialSource;
  projectRef: string;
}

const DIRECT_CREDENTIALS_KEY = 'mega-marketplace-supabase-credentials';
export const SUPABASE_RECONNECTED_EVENT = 'ms-supabase-reconnected';

function stripSurroundingQuotes(raw: string): string {
  const trimmed = (raw || '').trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Normalizes a pasted Supabase URL. Automatically converts a pasted
 * Supabase Dashboard URL (https://supabase.com/dashboard/project/<ref>)
 * into the proper API URL (https://<ref>.supabase.co).
 */
export function sanitizeSupabaseUrl(raw: string): { url: string; convertedFromDashboard: boolean } {
  let clean = stripSurroundingQuotes(raw).replace(/\s+/g, '').replace(/\/+$/, '');
  if (!clean) return { url: '', convertedFromDashboard: false };

  // Strip common pasted suffixes like /rest/v1 or /auth/v1
  clean = clean.replace(/\/(rest|auth|storage|realtime)\/v1.*$/i, '');

  const dashboardMatch = clean.match(/supabase\.com\/dashboard\/project\/([a-z0-9-]+)/i);
  if (dashboardMatch?.[1]) {
    return {
      url: `https://${dashboardMatch[1]}.supabase.co`,
      convertedFromDashboard: true,
    };
  }

  if (!/^https?:\/\//i.test(clean) && /^[a-z0-9-]+\.supabase\.co$/i.test(clean)) {
    clean = `https://${clean}`;
  }

  return { url: clean, convertedFromDashboard: false };
}

/**
 * Strips quotes/whitespace from a pasted Supabase anon/publishable key.
 */
export function sanitizeSupabaseKey(raw: string): string {
  return stripSurroundingQuotes(raw).replace(/\s+/g, '');
}

/**
 * Safely checks whether a pasted key is accidentally a privileged service_role / secret key.
 */
export function isSecretSupabaseKey(rawKey: string): boolean {
  const key = sanitizeSupabaseKey(rawKey);
  if (!key) return false;
  if (/^sb_secret_/i.test(key)) return true;

  const parts = key.split('.');
  if (parts.length === 3) {
    try {
      const payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = payloadBase64.padEnd(Math.ceil(payloadBase64.length / 4) * 4, '=');
      const decoded = JSON.parse(atob(padded));
      if (decoded?.role === 'service_role') return true;
    } catch {
      // Not a decodable JWT — ignore
    }
  }
  return false;
}

// Helper to extract Supabase project reference id from URL (e.g., ugkvfehugcakdqbikdyx)
export function extractProjectRef(url: string): string {
  try {
    const { url: clean } = sanitizeSupabaseUrl(url);
    const parsed = new URL(clean);
    const hostParts = parsed.hostname.split('.');
    if (hostParts.length >= 3 && hostParts[1] === 'supabase' && hostParts[2] === 'co') {
      return hostParts[0];
    }
    return parsed.hostname;
  } catch {
    return 'custom-project';
  }
}

// Retrieve saved credentials with environment-aware precedence so Netlify env vars
// always power brand-new devices while explicit Setup overrides still work.
export function getSavedCredentials(): { url: string; anonKey: string; source: CredentialSource } {
  const env = (import.meta as any).env || {};
  const envUrl = sanitizeSupabaseUrl(env.VITE_SUPABASE_URL || '').url;
  const envKey = sanitizeSupabaseKey(env.VITE_SUPABASE_ANON_KEY || '');

  // 1. Explicit manual override saved from Supabase Setup page
  try {
    const rawDirect = localStorage.getItem(DIRECT_CREDENTIALS_KEY);
    if (rawDirect) {
      const parsed = JSON.parse(rawDirect);
      const directUrl = sanitizeSupabaseUrl(parsed.url || '').url;
      const directKey = sanitizeSupabaseKey(parsed.anonKey || '');
      if (directUrl && directKey && !isSecretSupabaseKey(directKey)) {
        return { url: directUrl, anonKey: directKey, source: 'custom' };
      }
    }
  } catch (e) {
    console.debug('Direct credentials parse error', e);
  }

  // 2. Deployed environment variables (Netlify / Vite .env)
  if (envUrl && envKey && !isSecretSupabaseKey(envKey)) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }

  // 3. Zustand persisted platformSettings in localStorage (v5 or legacy)
  try {
    const rawStore =
      localStorage.getItem('mega-store-marketplace-v5') ||
      localStorage.getItem('mega-store-marketplace-v4') ||
      localStorage.getItem('mega-marketplace-storage-v3') ||
      localStorage.getItem('mega-marketplace-storage-v2');
    if (rawStore) {
      const parsed = JSON.parse(rawStore);
      const settings = parsed.state?.platformSettings;
      const storeUrl = sanitizeSupabaseUrl(settings?.supabase_url || '').url;
      const storeKey = sanitizeSupabaseKey(settings?.supabase_anon_key || '');
      if (storeUrl && storeKey && !isSecretSupabaseKey(storeKey)) {
        return { url: storeUrl, anonKey: storeKey, source: 'store' };
      }
    }
  } catch (e) {
    console.debug('Store platformSettings parse error', e);
  }

  // 4. Default fallback credentials
  return {
    url: DEFAULT_SUPABASE_URL,
    anonKey: DEFAULT_SUPABASE_ANON_KEY,
    source: 'default',
  };
}

let currentCredentials = getSavedCredentials();
let activeClientInstance: SupabaseClient = createClient(
  currentCredentials.url,
  currentCredentials.anonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  }
);

// Proxy wrapper so any direct usage like `supabase.from(...)` or `supabase.auth...` always delegates to the live active client
export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = activeClientInstance as any;
    const value = client[prop];
    if (typeof value === 'function') {
      return value.bind(client);
    }
    return value;
  },
});

export const IS_MOCK_ENV = false; // Connected globally to Supabase

export function getActiveSupabaseClient(): SupabaseClient {
  return activeClientInstance;
}

export function getCurrentSupabaseConfig(): SupabaseConfigState {
  return {
    url: currentCredentials.url,
    anonKey: currentCredentials.anonKey,
    isConnected: Boolean(currentCredentials.url && currentCredentials.anonKey),
    isCustom: currentCredentials.source === 'custom',
    source: currentCredentials.source,
    projectRef: extractProjectRef(currentCredentials.url),
  };
}

function buildRestHeaders(anonKey: string): Record<string, string> {
  const headers: Record<string, string> = { apikey: anonKey };
  // Legacy JWT anon keys also accept Bearer Authorization; new sb_publishable_ keys work with apikey header
  if (anonKey.split('.').length === 3) {
    headers.Authorization = `Bearer ${anonKey}`;
  }
  return headers;
}

export interface SupabaseTestResult {
  success: boolean;
  latencyMs: number;
  message: string;
  projectRef: string;
  normalizedUrl?: string;
  missingTables?: string[];
  details?: any;
}

// Live connectivity & schema check against Supabase with accurate diagnostics
export async function testSupabaseConnection(url: string, anonKey: string): Promise<SupabaseTestResult> {
  const { url: cleanUrl, convertedFromDashboard } = sanitizeSupabaseUrl(url);
  const cleanKey = sanitizeSupabaseKey(anonKey);
  const startTime = performance.now();
  const projectRef = extractProjectRef(cleanUrl);

  if (!cleanUrl || !cleanKey) {
    return {
      success: false,
      latencyMs: 0,
      message: 'Both Supabase Project URL and Anon/Public Key are required.',
      projectRef,
    };
  }

  if (isSecretSupabaseKey(cleanKey)) {
    return {
      success: false,
      latencyMs: 0,
      message:
        'Security stop: you pasted a private service_role / secret key. Never use that in the browser! Copy the public "anon" or "publishable" key from Supabase Project Settings → API.',
      projectRef,
    };
  }

  if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
    return {
      success: false,
      latencyMs: 0,
      message: 'Supabase URL must start with https:// (for example: https://your-project-ref.supabase.co).',
      projectRef,
    };
  }

  if (!cleanUrl.includes('supabase.co') && !cleanUrl.includes('localhost') && !cleanUrl.includes('127.0.0.1')) {
    return {
      success: false,
      latencyMs: 0,
      message: `The URL "${cleanUrl}" does not look like a Supabase API URL. It should look like https://<project-ref>.supabase.co.`,
      projectRef,
    };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);
    const headers = buildRestHeaders(cleanKey);

    const restRootPromise = fetch(`${cleanUrl}/rest/v1/`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    const authHealthPromise = fetch(`${cleanUrl}/auth/v1/health`, {
      method: 'GET',
      headers: { apikey: cleanKey },
      signal: controller.signal,
    });

    const [restRootRes, authHealthRes] = await Promise.allSettled([restRootPromise, authHealthPromise]);
    clearTimeout(timeoutId);

    const isRestStatusOk = restRootRes.status === 'fulfilled' && restRootRes.value.ok;
    const restStatus = restRootRes.status === 'fulfilled' ? restRootRes.value.status : 0;
    const authStatus = authHealthRes.status === 'fulfilled' ? authHealthRes.value.status : 0;
    const isAuthOk = authHealthRes.status === 'fulfilled' && authHealthRes.value.ok;

    if (restStatus === 401 || authStatus === 401) {
      return {
        success: false,
        latencyMs: Math.round(performance.now() - startTime),
        message: `Supabase (${projectRef}) rejected the API key (HTTP 401 Invalid API key). Copy the exact Anon/Public key from Project Settings → API for project "${projectRef}".`,
        projectRef,
        normalizedUrl: cleanUrl,
      };
    }

    if (!isRestStatusOk && !isAuthOk) {
      const failureText =
        restRootRes.status === 'rejected'
          ? (restRootRes.reason as Error)?.name === 'AbortError'
            ? 'Connection timed out after 12 seconds. The Supabase project may be paused or unreachable from this network.'
            : (restRootRes.reason as Error)?.message || 'Network/CORS request failed.'
          : `HTTP ${restStatus || authStatus}`;

      return {
        success: false,
        latencyMs: Math.round(performance.now() - startTime),
        message: `Could not reach Supabase (${projectRef}): ${failureText}. Confirm the project is active (not paused) in your Supabase dashboard and the URL is exactly https://${projectRef}.supabase.co.`,
        projectRef,
        normalizedUrl: cleanUrl,
      };
    }

    // Check core marketplace tables so the user knows immediately if SQL setup is missing
    const tempClient = createClient(cleanUrl, cleanKey, {
      auth: { persistSession: false },
    });
    const coreTables = ['products', 'stores', 'orders', 'profiles', 'logistics_providers'];
    const checks = await Promise.allSettled(
      coreTables.map(async (table) => {
        const { error } = await tempClient.from(table).select('id').limit(1);
        return { table, error };
      })
    );

    const latencyMs = Math.round(performance.now() - startTime);
    const missingTables: string[] = [];
    const rlsErrors: string[] = [];

    for (const c of checks) {
      if (c.status === 'fulfilled' && c.value.error) {
        const code = c.value.error.code || '';
        const msg = c.value.error.message || '';
        if (code === 'PGRST205' || code === '42P01' || /does not exist|schema cache/i.test(msg)) {
          missingTables.push(c.value.table);
        } else if (code === '42501' || /permission denied|row-level security/i.test(msg)) {
          rlsErrors.push(c.value.table);
        }
      }
    }

    const convertedNote = convertedFromDashboard
      ? ` (Auto-converted dashboard URL to ${cleanUrl}.)`
      : '';

    if (missingTables.length > 0) {
      return {
        success: true,
        latencyMs,
        projectRef,
        normalizedUrl: cleanUrl,
        missingTables,
        message: `Connected to Supabase (${projectRef}) in ${latencyMs}ms${convertedNote}, but missing tables: ${missingTables.join(', ')}. Copy and run the Complete SQL script in Supabase SQL Editor so global sync works.`,
      };
    }

    if (rlsErrors.length > 0) {
      return {
        success: true,
        latencyMs,
        projectRef,
        normalizedUrl: cleanUrl,
        message: `Connected to Supabase (${projectRef}) in ${latencyMs}ms${convertedNote}. Re-run the latest supabase-complete-schema.sql to enable public read/sync policies on: ${rlsErrors.join(', ')}.`,
      };
    }

    return {
      success: true,
      latencyMs,
      projectRef,
      normalizedUrl: cleanUrl,
      message: `Connected live to Supabase (${projectRef}) in ${latencyMs}ms${convertedNote}. Core tables (products, stores, orders, profiles, logistics) verified!`,
    };
  } catch (error: any) {
    const latencyMs = Math.round(performance.now() - startTime);
    return {
      success: false,
      latencyMs,
      message: error?.message || 'Network error connecting to Supabase instance. Please verify project URL.',
      projectRef,
      normalizedUrl: cleanUrl,
      details: error,
    };
  }
}

function recreateActiveClient(cleanUrl: string, cleanKey: string, source: CredentialSource) {
  currentCredentials = { url: cleanUrl, anonKey: cleanKey, source };
  activeClientInstance = createClient(cleanUrl, cleanKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SUPABASE_RECONNECTED_EVENT, { detail: { url: cleanUrl, source } }));
  }
}

// Apply credentials globally across the entire app
export function applySupabaseCredentialsGlobally(
  url: string,
  anonKey: string
): { success: boolean; config: SupabaseConfigState; error?: string } {
  const { url: cleanUrl } = sanitizeSupabaseUrl(url);
  const cleanKey = sanitizeSupabaseKey(anonKey);

  if (!cleanUrl || !cleanKey) {
    return { success: false, config: getCurrentSupabaseConfig(), error: 'Both URL and Anon Key are required.' };
  }

  if (isSecretSupabaseKey(cleanKey)) {
    return {
      success: false,
      config: getCurrentSupabaseConfig(),
      error: 'Refused: do not paste a private service_role / secret key into the frontend. Use the public anon/publishable key.',
    };
  }

  // Save to direct localStorage key
  localStorage.setItem(
    DIRECT_CREDENTIALS_KEY,
    JSON.stringify({ url: cleanUrl, anonKey: cleanKey, updated_at: new Date().toISOString() })
  );

  // Recreate client & notify listeners to immediately resync
  recreateActiveClient(cleanUrl, cleanKey, 'custom');

  // Synchronize into Zustand store in localStorage (v5 and legacy)
  try {
    for (const storeKey of [
      'mega-store-marketplace-v5',
      'mega-store-marketplace-v4',
      'mega-marketplace-storage-v3',
      'mega-marketplace-storage-v2',
    ]) {
      const rawStore = localStorage.getItem(storeKey);
      if (rawStore) {
        const parsed = JSON.parse(rawStore);
        if (parsed.state) {
          parsed.state.platformSettings = {
            ...(parsed.state.platformSettings || {}),
            supabase_url: cleanUrl,
            supabase_anon_key: cleanKey,
          };
          localStorage.setItem(storeKey, JSON.stringify(parsed));
        }
      }
    }
  } catch (e) {
    console.debug('Failed to sync with storage', e);
  }

  return {
    success: true,
    config: getCurrentSupabaseConfig(),
  };
}

/**
 * Clears any manual browser override so the app falls back to Netlify's
 * VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY environment variables.
 */
export function resetToSiteDefaultCredentials(): SupabaseConfigState {
  localStorage.removeItem(DIRECT_CREDENTIALS_KEY);
  try {
    const rawStore = localStorage.getItem('mega-store-marketplace-v5');
    if (rawStore) {
      const parsed = JSON.parse(rawStore);
      if (parsed?.state?.platformSettings) {
        delete parsed.state.platformSettings.supabase_url;
        delete parsed.state.platformSettings.supabase_anon_key;
        localStorage.setItem('mega-store-marketplace-v5', JSON.stringify(parsed));
      }
    }
  } catch {
    // ignore
  }
  const next = getSavedCredentials();
  recreateActiveClient(next.url, next.anonKey, next.source);
  return getCurrentSupabaseConfig();
}
