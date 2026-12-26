import React, { useState } from 'react';
import { 
  Database, 
  CheckCircle2, 
  AlertCircle, 
  Copy, 
  ExternalLink, 
  Clipboard, 
  RefreshCw, 
  Zap, 
  Eye, 
  EyeOff, 
  Server, 
  Code, 
  ShieldCheck,
  ArrowRight,
  Terminal
} from 'lucide-react';
import { 
  DEFAULT_SUPABASE_URL, 
  DEFAULT_SUPABASE_ANON_KEY, 
  getSavedCredentials, 
  getCurrentSupabaseConfig, 
  testSupabaseConnection, 
  applySupabaseCredentialsGlobally,
  resetToSiteDefaultCredentials,
  sanitizeSupabaseUrl,
  sanitizeSupabaseKey,
} from '../lib/supabase';
import { useStore } from '../store';
import completeSchemaSql from '../../supabase-complete-schema.sql?raw';

export default function SupabaseSetup() {
  const { addToast, updatePlatformSettings, fetchGlobalSupabaseProducts } = useStore();
  const saved = getSavedCredentials();
  
  const [url, setUrl] = useState(saved.url);
  const [anonKey, setAnonKey] = useState(saved.anonKey);
  const [showKey, setShowKey] = useState(false);
  
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    tested: boolean;
    success: boolean;
    latencyMs: number;
    message: string;
    projectRef?: string;
  } | null>(null);

  const [isApplying, setIsApplying] = useState(false);
  const [appliedSuccess, setAppliedSuccess] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);
  const [envPasteText, setEnvPasteText] = useState('');
  const [generatedEnv, setGeneratedEnv] = useState('');
  const [adminPasswordForEnv, setAdminPasswordForEnv] = useState('');
  const [showAdminPwForEnv, setShowAdminPwForEnv] = useState(false);

  const buildNetlifyEnvFile = (projectUrl: string, publicAnonKey: string, adminPwInput?: string) => {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    const randomSessionSecret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://your-site.netlify.app';
    const pwValue = (adminPwInput ?? adminPasswordForEnv).trim() || 'your-admin-password';
    return [
      `# Mega Store — Generated Environment Variables for Netlify`,
      `# Paste into Netlify -> Site configuration -> Environment variables`,
      `APP_URL="${appOrigin}"`,
      `ADMIN_PASSWORD="${pwValue}"`,
      `SESSION_SECRET="${randomSessionSecret}"`,
      ``,
      `# Public Supabase Credentials (safe for browser)`,
      `VITE_SUPABASE_URL="${projectUrl.trim().replace(/\/$/, '')}"`,
      `VITE_SUPABASE_ANON_KEY="${publicAnonKey.trim()}"`,
      ``,
      `# Server-Only Supabase Key (never add VITE_ prefix)`,
      `SUPABASE_SERVICE_ROLE_KEY="paste-service-role-key-from-supabase-api-settings"`,
    ].join('\n');
  };

  const parseEnvBlock = (raw: string) => {
    setEnvPasteText(raw);
    const urlMatch = raw.match(/VITE_SUPABASE_URL\s*=\s*["']?([^"'\r\n]+)["']?/i);
    const keyMatch = raw.match(/VITE_SUPABASE_ANON_KEY\s*=\s*["']?([^"'\r\n]+)["']?/i);
    if (urlMatch?.[1]) setUrl(urlMatch[1].trim());
    if (keyMatch?.[1]) setAnonKey(keyMatch[1].trim());
    if (urlMatch?.[1] && keyMatch?.[1]) {
      addToast('Extracted Supabase URL & Anon Key from .env block! Click Apply & Connect Globally.', 'success', '.env Parsed');
    }
  };

  const currentConfig = getCurrentSupabaseConfig();

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const result = await testSupabaseConnection(url, anonKey);
      if (result.normalizedUrl && result.normalizedUrl !== url.trim()) {
        setUrl(result.normalizedUrl);
      }
      setTestResult({
        tested: true,
        success: result.success,
        latencyMs: result.latencyMs,
        message: result.message,
        projectRef: result.projectRef
      });
      if (result.success) {
        addToast(
          result.missingTables?.length
            ? `Connected (${result.latencyMs}ms) — run the Complete SQL script for missing tables.`
            : `Supabase reachable! Latency: ${result.latencyMs}ms`,
          result.missingTables?.length ? 'warning' : 'success',
          result.missingTables?.length ? 'SQL Setup Needed' : 'Connection Verified'
        );
      } else {
        addToast(result.message, 'error', 'Connection Test Failed');
      }
    } catch (err: any) {
      setTestResult({
        tested: true,
        success: false,
        latencyMs: 0,
        message: err?.message || 'Failed to ping Supabase endpoint'
      });
    } finally {
      setIsTesting(false);
    }
  };

  const handlePasteUrl = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text.trim());
        addToast('Pasted Supabase Project URL', 'info', 'Clipboard');
      }
    } catch {
      addToast('Please paste manually using Ctrl+V or right-click', 'info');
    }
  };

  const handlePasteKey = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setAnonKey(text.trim());
        addToast('Pasted Supabase Anon Key', 'info', 'Clipboard');
      }
    } catch {
      addToast('Please paste manually using Ctrl+V or right-click', 'info');
    }
  };

  const handleApplyGlobally = () => {
    const cleanUrl = sanitizeSupabaseUrl(url).url;
    const cleanKey = sanitizeSupabaseKey(anonKey);
    if (!cleanUrl || !cleanKey) {
      addToast('Please provide both Supabase Project URL and Anon Key', 'error', 'Missing Credentials');
      return;
    }

    setIsApplying(true);
    try {
      const applied = applySupabaseCredentialsGlobally(cleanUrl, cleanKey);
      if (!applied.success) {
        setIsApplying(false);
        addToast(applied.error || 'Failed to apply credentials', 'error', 'Configuration Refused');
        return;
      }

      setUrl(cleanUrl);
      setAnonKey(cleanKey);
      updatePlatformSettings({
        supabase_url: cleanUrl,
        supabase_anon_key: cleanKey
      });
      void fetchGlobalSupabaseProducts();

      const envFileContent = buildNetlifyEnvFile(cleanUrl, cleanKey);
      setGeneratedEnv(envFileContent);
      setAppliedSuccess(true);
      addToast('Connected globally & syncing live data! Your Netlify .env file is generated below.', 'success', 'Ready for Netlify');
      setTimeout(() => {
        setIsApplying(false);
      }, 400);
    } catch (err: any) {
      setIsApplying(false);
      addToast(err?.message || 'Failed to apply credentials', 'error', 'Configuration Error');
    }
  };

  const handleDownloadEnv = (content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = '.env';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(href);
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(completeSchemaSql);
    setCopiedCode(true);
    addToast('Complete 55-table SQL script copied! Paste into Supabase SQL Editor and click Run.', 'success', 'Copied Full SQL');
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleDownloadSql = () => {
    const blob = new Blob([completeSchemaSql], { type: 'text/sql;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = 'supabase-complete-schema.sql';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(href);
  };

  const envSnippet = generatedEnv || `VITE_SUPABASE_URL="${url.trim()}"\nVITE_SUPABASE_ANON_KEY="${anonKey.trim()}"`;

  return (
    <div className="max-w-5xl mx-auto py-8 px-4 space-y-8 animate-in fade-in duration-300">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-cyan-800 rounded-3xl p-6 sm:p-10 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center space-x-2 bg-white/15 backdrop-blur-md px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-emerald-200">
            <Database className="w-3.5 h-3.5" />
            <span>Global Database Integration</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
            Connect Your Supabase Project
          </h1>
          <p className="text-white/80 text-sm sm:text-base leading-relaxed">
            Paste your Supabase credentials to link and sync your entire Mega Marketplace globally. This configures live authentication, product databases, orders, and real-time vendor updates.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <div className="bg-black/25 backdrop-blur-xs rounded-xl px-4 py-2 border border-white/10 flex items-center space-x-2.5">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-300"></span>
              </span>
              <span className="text-xs font-semibold">
                Status: <strong className="text-emerald-300 font-mono">{currentConfig.projectRef}</strong>{' '}
                ({currentConfig.source === 'env' ? 'Netlify / .env' : currentConfig.source === 'custom' ? 'Browser Override' : 'Default'})
              </span>
            </div>

            {currentConfig.source === 'custom' && (
              <button
                type="button"
                onClick={() => {
                  const next = resetToSiteDefaultCredentials();
                  setUrl(next.url);
                  setAnonKey(next.anonKey);
                  setTestResult(null);
                  setAppliedSuccess(false);
                  void fetchGlobalSupabaseProducts();
                  addToast(`Switched back to site default (${next.projectRef}).`, 'info', 'Override Cleared');
                }}
                className="inline-flex items-center space-x-1.5 text-xs font-bold bg-white/15 hover:bg-white/25 text-white px-3.5 py-2 rounded-xl border border-white/20 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Use Site Default (.env)</span>
              </button>
            )}

            <a 
              href="https://supabase.com/dashboard" 
              target="_blank" 
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1.5 text-xs font-bold bg-white text-emerald-900 hover:bg-emerald-50 px-4 py-2 rounded-xl shadow-xs transition-colors"
            >
              <span>Open Supabase Dashboard</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Ambient background decoration */}
        <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-white/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Form: Paste & Apply */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h2 className="text-lg font-black text-slate-900 flex items-center space-x-2">
              <Server className="w-5 h-5 text-emerald-600" />
              <span>Paste Supabase Credentials</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter your project URL and anonymous API key to bind the marketplace client globally.
            </p>
          </div>

          {/* One-Shot .env Paste Box */}
          <div className="space-y-2 bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-extrabold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-emerald-600" />
                <span>Quick Setup: Paste Full .env Block (Auto-Fills Below)</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setEnvPasteText('');
                  setUrl('');
                  setAnonKey('');
                  setTestResult(null);
                  setAppliedSuccess(false);
                }}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-800 underline cursor-pointer"
              >
                Clear All
              </button>
            </div>
            <textarea
              rows={2}
              value={envPasteText}
              onChange={(e) => parseEnvBlock(e.target.value)}
              placeholder={'VITE_SUPABASE_URL="https://your-project.supabase.co"\nVITE_SUPABASE_ANON_KEY="your-anon-public-key"'}
              className="w-full text-[11px] font-mono px-3 py-2.5 rounded-xl border border-emerald-300 bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-200 outline-none"
            />
            <p className="text-[11px] text-emerald-800/80">
              No coding needed: paste your Project URL and Anon Key below (or paste both lines above), test, then click <strong>Apply &amp; Connect Globally</strong>.
            </p>
          </div>

          {/* Project URL */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center space-x-1">
                <span>Supabase Project URL</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handlePasteUrl}
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 transition-colors cursor-pointer"
                >
                  <Clipboard className="w-3 h-3" />
                  <span>Paste URL</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUrl('')}
                  className="text-xs text-slate-400 hover:text-slate-600 underline cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUrl(DEFAULT_SUPABASE_URL);
                    setAnonKey(DEFAULT_SUPABASE_ANON_KEY);
                    addToast('Restored provided Supabase credentials', 'info');
                  }}
                  className="text-xs text-slate-400 hover:text-slate-600 underline cursor-pointer"
                >
                  Reset Default
                </button>
              </div>
            </div>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://your-project-ref.supabase.co"
              className="w-full text-xs font-mono px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all"
            />
            <p className="text-[11px] text-slate-500">
              Your Supabase base URL, formatted as <code>https://[project-id].supabase.co</code>
            </p>
          </div>

          {/* Anon Key */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-slate-700 uppercase tracking-wider flex items-center space-x-1">
                <span>Supabase Anon / Public Key</span>
                <span className="text-rose-500">*</span>
              </label>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handlePasteKey}
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 transition-colors cursor-pointer"
                >
                  <Clipboard className="w-3 h-3" />
                  <span>Paste Key</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAnonKey('')}
                  className="text-xs text-slate-400 hover:text-slate-600 underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="relative">
              <textarea
                rows={3}
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className={`w-full text-xs font-mono px-4 py-3 rounded-xl border border-slate-300 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all pr-10 ${
                  !showKey ? 'filter blur-[1.5px] hover:blur-none transition-all' : ''
                }`}
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
                title={showKey ? 'Hide key' : 'Show key'}
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-500">
              The public safe-to-expose anonymous client key provided in Supabase API settings.
            </p>
          </div>

          {/* Test results banner */}
          {testResult && (
            <div
              className={`rounded-2xl p-4 border text-xs flex items-start space-x-3 animate-in fade-in duration-200 ${
                testResult.success 
                  ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950' 
                  : 'bg-rose-50/90 border-rose-300 text-rose-950'
              }`}
            >
              {testResult.success ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1">
                <div className="font-bold flex items-center space-x-2">
                  <span>{testResult.success ? 'Supabase Connection Live' : 'Connection Failed'}</span>
                  {testResult.latencyMs > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono ${
                        testResult.success ? 'bg-emerald-200 text-emerald-900' : 'bg-rose-200 text-rose-900'
                      }`}
                    >
                      {testResult.latencyMs}ms response time
                    </span>
                  )}
                </div>
                <p className="opacity-90">{testResult.message}</p>
              </div>
            </div>
          )}

          {appliedSuccess && (
            <div className="bg-emerald-50 border-2 border-emerald-500 rounded-2xl p-4 text-xs space-y-3 shadow-sm">
              <div className="flex items-start space-x-3 text-emerald-950">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-extrabold text-sm">Connected Globally — Netlify .env File Generated!</strong>
                  <span className="text-emerald-900">
                    Copy or download the file below and paste its variables into <strong>Netlify → Site configuration → Environment variables</strong>, replace <code className="font-mono font-bold">ADMIN_PASSWORD</code> and <code className="font-mono font-bold">SUPABASE_SERVICE_ROLE_KEY</code>, then trigger a redeploy.
                  </span>
                </div>
              </div>

              <div className="bg-slate-950 rounded-xl p-3.5 border border-slate-800 overflow-x-auto">
                <pre className="text-[11px] font-mono text-emerald-400 whitespace-pre-wrap break-all">
                  {generatedEnv}
                </pre>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-emerald-950 block">
                  Optional: Insert your Admin Password into the generated .env (stays only in browser memory)
                </label>
                <div className="relative max-w-sm">
                  <input
                    type={showAdminPwForEnv ? 'text' : 'password'}
                    value={adminPasswordForEnv}
                    onChange={(e) => {
                      const next = e.target.value;
                      setAdminPasswordForEnv(next);
                      setGeneratedEnv((prev) =>
                        prev
                          ? prev.replace(
                              /^ADMIN_PASSWORD=".*"$/m,
                              `ADMIN_PASSWORD="${next.trim() || 'your-admin-password'}"`
                            )
                          : buildNetlifyEnvFile(url, anonKey, next)
                      );
                    }}
                    placeholder="Type admin password for Netlify .env"
                    className="w-full px-3 py-2 pr-9 rounded-lg border border-emerald-300 bg-white text-xs font-mono focus:outline-none focus:border-emerald-600"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPwForEnv(!showAdminPwForEnv)}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    title={showAdminPwForEnv ? 'Hide password' : 'Show password'}
                  >
                    {showAdminPwForEnv ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(generatedEnv);
                    setCopiedEnv(true);
                    addToast('Generated Netlify .env copied to clipboard!', 'success', 'Copied .env');
                    setTimeout(() => setCopiedEnv(false), 2500);
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedEnv ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedEnv ? 'Copied!' : 'Copy All for Netlify'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadEnv(generatedEnv)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>Download .env File</span>
                </button>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={isTesting || !url.trim() || !anonKey.trim()}
              className="w-full sm:w-auto px-5 py-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isTesting ? 'animate-spin' : ''}`} />
              <span>{isTesting ? 'Testing Latency...' : 'Test Connection Latency'}</span>
            </button>

            <button
              type="button"
              onClick={handleApplyGlobally}
              disabled={isApplying || !url.trim() || !anonKey.trim()}
              className="w-full sm:w-auto px-8 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-black shadow-lg shadow-emerald-600/25 flex items-center justify-center space-x-2 transition-all disabled:opacity-50"
            >
              <Zap className="w-4 h-4 text-emerald-200" />
              <span>{isApplying ? 'Applying Globally...' : 'Apply & Connect Globally'}</span>
            </button>
          </div>
        </div>

        {/* Right Column: Step-by-step & Schema */}
        <div className="space-y-6">
          {/* Quick Steps Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <h3 className="text-sm font-black text-slate-900 flex items-center space-x-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>3-Step Quick Setup</span>
            </h3>
            <ol className="space-y-3 text-xs text-slate-600">
              <li className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">1</span>
                <span>Open your Supabase Project at <strong>supabase.com</strong>.</span>
              </li>
              <li className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">2</span>
                <span>Navigate to <strong>Project Settings → API</strong>. Copy URL & anon key.</span>
              </li>
              <li className="flex items-start space-x-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-black flex items-center justify-center text-[10px] shrink-0 mt-0.5">3</span>
                <span>Paste here and click <strong>"Apply & Connect Globally"</strong>.</span>
              </li>
            </ol>
          </div>

          {/* SQL Tables Script Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 flex items-center space-x-2">
                <Code className="w-4 h-4 text-emerald-600" />
                <span>Supabase SQL Tables</span>
              </h3>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadSql}
                  className="text-xs font-bold text-slate-600 hover:text-slate-900 underline"
                >
                  Download
                </button>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1"
                >
                  {copiedCode ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied!' : 'Copy Full SQL'}</span>
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500">
              Complete 55-table SQL script for the entire website (products, stores, orders, logistics, ads, policies, cybersecurity &amp; app install tracking).
            </p>
            <div className="bg-slate-950 rounded-xl p-3 max-h-48 overflow-y-auto border border-slate-800">
              <pre className="text-[10px] font-mono text-emerald-400">
                {completeSchemaSql.slice(0, 650)}...
              </pre>
            </div>
          </div>

          {/* .env Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900 flex items-center space-x-2">
                <Terminal className="w-4 h-4 text-emerald-600" />
                <span>.env Format</span>
              </h3>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(envSnippet);
                  setCopiedEnv(true);
                  addToast('Copied .env values to clipboard', 'success');
                  setTimeout(() => setCopiedEnv(false), 2000);
                }}
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center space-x-1"
              >
                {copiedEnv ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedEnv ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
            <div className="bg-slate-950 rounded-xl p-3 border border-slate-800">
              <pre className="text-[11px] font-mono text-emerald-400 whitespace-pre-wrap break-all">
                {envSnippet}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
