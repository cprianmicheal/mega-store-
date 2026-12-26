import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  Image as ImageIcon,
  UserPlus,
  FileText,
  ShoppingBag,
  Shield,
  Upload,
  Trash2,
  Save,
  Eye,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
} from 'lucide-react';
import { useStore } from '../../store';
import { supabase } from '../../lib/supabase';
import { ServiceHeroEntry, WebsiteExperienceSettings, WebsitePolicyDocument } from '../../types';

interface AdminExperienceTabProps {
  adminToken: string | null;
}

type ExpSubTab =
  | 'loading_screen'
  | 'service_heroes'
  | 'registration'
  | 'policies'
  | 'order_feed'
  | 'privacy_rules';

const HERO_KEYS: ServiceHeroEntry['key'][] = ['customer', 'seller', 'logistics', 'services', 'registration'];

export const AdminExperienceTab: React.FC<AdminExperienceTabProps> = ({ adminToken }) => {
  const {
    experienceSettings,
    websitePolicies,
    orders,
    setExperienceSettings,
    setWebsitePolicies,
    uploadMarketplaceMedia,
    addToast,
  } = useStore();

  const [subTab, setSubTab] = useState<ExpSubTab>('loading_screen');
  const [draft, setDraft] = useState<WebsiteExperienceSettings>(experienceSettings);
  const [selectedHeroKey, setSelectedHeroKey] = useState<ServiceHeroEntry['key']>('customer');
  const [selectedPolicyKey, setSelectedPolicyKey] = useState<WebsitePolicyDocument['key']>('general_terms');
  const [policyDraft, setPolicyDraft] = useState<WebsitePolicyDocument | null>(
    websitePolicies.find((p) => p.key === 'general_terms') || websitePolicies[0] || null
  );
  const [bumpPolicyVersion, setBumpPolicyVersion] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showSplashPreview, setShowSplashPreview] = useState(false);

  useEffect(() => {
    setDraft(experienceSettings);
  }, [experienceSettings]);

  useEffect(() => {
    const found = websitePolicies.find((p) => p.key === selectedPolicyKey);
    if (found) setPolicyDraft(found);
  }, [selectedPolicyKey, websitePolicies]);

  useEffect(() => {
    if (!adminToken) return;
    (async () => {
      let loadedFromSupabase = false;
      try {
        const { data: expRow } = await supabase
          .from('site_experience_settings')
          .select('settings')
          .eq('id', 'global')
          .maybeSingle();
        if (expRow?.settings && Object.keys(expRow.settings).length > 0) {
          setDraft(expRow.settings as WebsiteExperienceSettings);
          setExperienceSettings(expRow.settings as WebsiteExperienceSettings);
          loadedFromSupabase = true;
        }
      } catch {
        // Fallback to server API below
      }

      fetch('/api/admin/experience', {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
        .then((r) => r.json())
        .then((data) => {
          if (!loadedFromSupabase && data?.success && data.experienceSettings) {
            setDraft(data.experienceSettings);
            setExperienceSettings(data.experienceSettings);
          }
          if (data?.success && Array.isArray(data.websitePolicies) && data.websitePolicies.length > 0) {
            setWebsitePolicies(data.websitePolicies);
          }
        })
        .catch(() => {});
    })();
  }, [adminToken, setExperienceSettings, setWebsitePolicies]);

  const publishExperience = async (nextState: WebsiteExperienceSettings = draft) => {
    if (!adminToken) {
      addToast('Admin session expired. Sign in again.', 'error');
      return;
    }
    setSaving(true);
    try {
      let saved: WebsiteExperienceSettings = {
        ...nextState,
        updatedAt: new Date().toISOString(),
      };

      try {
        const resp = await fetch('/api/admin/experience', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify(nextState),
        });
        const data = await resp.json();
        if (resp.ok && data.success && data.experienceSettings) {
          saved = data.experienceSettings as WebsiteExperienceSettings;
        }
      } catch {
        // Still publish directly to Supabase below
      }

      const { error: sbErr } = await supabase.from('site_experience_settings').upsert({
        id: 'global',
        settings: saved,
        updated_at: saved.updatedAt,
      });

      setDraft(saved);
      setExperienceSettings(saved);

      if (sbErr) {
        addToast(
          `Saved locally, but Supabase sync failed: ${sbErr.message}. Run the latest SQL script in Supabase.`,
          'warning',
          'Global Sync Warning'
        );
      } else {
        addToast('Website Experience & hero images published globally to all devices!', 'success', 'Published Live');
      }
    } catch {
      addToast('Unable to reach server to publish settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAsset = async (
    file: File,
    assignTo: ServiceHeroEntry['key'] | 'loading_logo' | 'general'
  ) => {
    setUploading(true);
    const res = await uploadMarketplaceMedia(file);
    setUploading(false);
    if (!res.success || !res.url) {
      addToast(res.error || 'Upload failed.', 'error');
      return;
    }

    const newItem = {
      id: `media-${Date.now()}`,
      label: file.name.replace(/\.[^.]+$/, '') || 'Uploaded Hero',
      url: res.url,
      assignedTo: assignTo,
      createdAt: new Date().toISOString(),
    };

    const nextDraft: WebsiteExperienceSettings = {
      ...draft,
      uploadedMediaRegistry: [newItem, ...(draft.uploadedMediaRegistry || [])],
      loadingScreen:
        assignTo === 'loading_logo'
          ? { ...draft.loadingScreen, logoUrl: res.url }
          : draft.loadingScreen,
      serviceHeroes:
        assignTo !== 'loading_logo' && assignTo !== 'general'
          ? {
              ...draft.serviceHeroes,
              [assignTo]: {
                ...draft.serviceHeroes[assignTo],
                imageUrl: res.url,
                updatedAt: new Date().toISOString(),
              },
            }
          : draft.serviceHeroes,
    };

    setDraft(nextDraft);
    addToast('Image uploaded and assigned to preview. Click Publish Changes Live to save.', 'success');
  };

  const handleDeleteMedia = async (id: string) => {
    if (!adminToken) return;
    try {
      await fetch(`/api/admin/experience/media/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
    } catch {
      // Ignore
    }
    const nextDraft = {
      ...draft,
      uploadedMediaRegistry: (draft.uploadedMediaRegistry || []).filter((m) => m.id !== id),
    };
    setDraft(nextDraft);
    setExperienceSettings(nextDraft);
    addToast('Media asset removed from library.', 'info');
  };

  const handleSavePolicy = async () => {
    if (!policyDraft || !adminToken) return;
    setSaving(true);
    try {
      const resp = await fetch(`/api/admin/policies/${encodeURIComponent(policyDraft.key)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          title: policyDraft.title,
          summary: policyDraft.summary,
          content: policyDraft.content,
          requireReacceptance: policyDraft.requireReacceptance,
          bumpVersion: bumpPolicyVersion,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        addToast(data.error || 'Could not update policy.', 'error');
        setSaving(false);
        return;
      }
      setWebsitePolicies(data.websitePolicies);
      setPolicyDraft(data.policy);

      try {
        await supabase.from('website_policies').upsert({
          key: data.policy.key,
          title: data.policy.title,
          summary: data.policy.summary,
          content: data.policy.content,
          version: data.policy.version,
          require_reacceptance: data.policy.requireReacceptance,
          updated_at: data.policy.updatedAt,
        });
      } catch {
        // Non-blocking mirror
      }

      addToast(`${data.policy.title} saved (Version ${data.policy.version}).`, 'success', 'Policy Published');
    } catch {
      addToast('Failed saving policy document.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const todaysOrders = useMemo(() => {
    const now = new Date();
    return orders.filter((o) => {
      const d = new Date(o.created_at);
      return (
        o.status !== 'cancelled' &&
        !Number.isNaN(d.getTime()) &&
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
      );
    });
  }, [orders]);

  const activeHero = draft.serviceHeroes[selectedHeroKey];

  return (
    <div className="space-y-5 text-xs">
      {/* Top Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#142B4A]">
            Website Experience Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Control the rotating logo loader, service hero banners, Selar-style registration roles, 6 marketplace policies, and live order feed rules.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => publishExperience()}
          className="px-4 py-2.5 rounded-xl bg-[#F47B20] hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Publishing...' : 'Publish Changes Live'}</span>
        </button>
      </div>

      {/* 6 Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'loading_screen' as const, label: 'Loading Screen & Logo', Icon: Sparkles },
          { id: 'service_heroes' as const, label: 'Service Hero Images', Icon: ImageIcon },
          { id: 'registration' as const, label: 'Registration Page', Icon: UserPlus },
          { id: 'policies' as const, label: 'Website Policies (6)', Icon: FileText },
          { id: 'order_feed' as const, label: 'Global Order Feed', Icon: ShoppingBag },
          { id: 'privacy_rules' as const, label: 'Notification Privacy', Icon: Shield },
        ].map((tab) => {
          const Icon = tab.Icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#142B4A] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. LOADING SCREEN & LOGO */}
      {subTab === 'loading_screen' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-[#142B4A]">Rotating Logo Splash Configuration</h3>
              <label className="inline-flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                <input
                  type="checkbox"
                  checked={draft.loadingScreen.enabled}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      loadingScreen: { ...p.loadingScreen, enabled: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-[#F47B20]"
                />
                <span>Enable Loader</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Welcome Headline</label>
                <input
                  type="text"
                  value={draft.loadingScreen.message}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      loadingScreen: { ...p.loadingScreen, message: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Sub-Message</label>
                <input
                  type="text"
                  value={draft.loadingScreen.subMessage}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      loadingScreen: { ...p.loadingScreen, subMessage: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Rotation Speed (sec)</label>
                <input
                  type="number"
                  step="0.5"
                  min="1.5"
                  max="10"
                  value={draft.loadingScreen.rotationSpeedSec}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      loadingScreen: { ...p.loadingScreen, rotationSpeedSec: Number(e.target.value) || 3.5 },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Ring Accent Color</label>
                <input
                  type="color"
                  value={draft.loadingScreen.ringColor}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      loadingScreen: { ...p.loadingScreen, ringColor: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Backdrop Color</label>
                <input
                  type="color"
                  value={draft.loadingScreen.backgroundColor}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      loadingScreen: { ...p.loadingScreen, backgroundColor: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Logo Image URL or Upload Replacement</label>
              <div className="flex flex-wrap gap-2">
                <input
                  type="url"
                  value={draft.loadingScreen.logoUrl}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      loadingScreen: { ...p.loadingScreen, logoUrl: e.target.value },
                    }))
                  }
                  className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 font-mono"
                />
                <label className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Uploading...' : 'Upload Logo'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadAsset(f, 'loading_logo');
                    }}
                  />
                </label>
              </div>
            </div>

            <label className="flex items-center gap-2 text-slate-700 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={draft.loadingScreen.showOncePerSession}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    loadingScreen: { ...p.loadingScreen, showOncePerSession: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#F47B20]"
              />
              <span>Show once per browser session (prevents interrupting page navigation)</span>
            </label>
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col items-center justify-center text-center space-y-4">
            <div
              className="w-full rounded-xl p-6 flex flex-col items-center justify-center"
              style={{ backgroundColor: draft.loadingScreen.backgroundColor }}
            >
              <div className="relative flex items-center justify-center w-24 h-24 mb-4">
                <div
                  className="absolute inset-0 rounded-full border-4 border-white/15"
                  style={{
                    borderTopColor: draft.loadingScreen.ringColor,
                    borderRightColor: draft.loadingScreen.ringColor,
                    animation: `ms-spin-slow ${Math.max(1.2, draft.loadingScreen.rotationSpeedSec * 0.65)}s linear infinite`,
                  }}
                />
                <div
                  className="w-18 h-18 rounded-full bg-white p-2 flex items-center justify-center"
                  style={{ animation: `ms-spin-slow ${draft.loadingScreen.rotationSpeedSec}s linear infinite` }}
                >
                  <img
                    src={draft.loadingScreen.logoUrl}
                    alt="Logo Preview"
                    className="w-12 h-12 object-contain rounded-full"
                  />
                </div>
              </div>
              <p className="text-sm font-extrabold text-white">{draft.loadingScreen.message}</p>
              <p className="text-[11px] text-slate-300 mt-1">{draft.loadingScreen.subMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowSplashPreview(true);
                setTimeout(() => setShowSplashPreview(false), 1800);
              }}
              className="px-4 py-2 rounded-lg border border-slate-300 font-bold text-[#142B4A] hover:bg-slate-50 inline-flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Test Fullscreen Transition (1.8s)</span>
            </button>
            {showSplashPreview && (
              <div
                className="fixed inset-0 z-[110] flex flex-col items-center justify-center"
                style={{ backgroundColor: draft.loadingScreen.backgroundColor }}
              >
                <img
                  src={draft.loadingScreen.logoUrl}
                  alt="Preview"
                  className="w-24 h-24 rounded-full bg-white p-3 object-contain animate-ms-spin-slow"
                />
                <p className="text-white font-extrabold text-lg mt-4">{draft.loadingScreen.message}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. SERVICE HERO IMAGES MANAGEMENT */}
      {subTab === 'service_heroes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap gap-2 pb-3 border-b border-slate-100">
              {HERO_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedHeroKey(key)}
                  className={`px-3 py-1.5 rounded-lg font-bold capitalize cursor-pointer ${
                    selectedHeroKey === key
                      ? 'bg-[#F47B20] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {key} Hero
                </button>
              ))}
            </div>

            {activeHero && (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Hero Banner Title</label>
                  <input
                    type="text"
                    value={activeHero.title}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        serviceHeroes: {
                          ...p.serviceHeroes,
                          [selectedHeroKey]: { ...activeHero, title: e.target.value },
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Hero Subtitle</label>
                  <textarea
                    rows={2}
                    value={activeHero.subtitle}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        serviceHeroes: {
                          ...p.serviceHeroes,
                          [selectedHeroKey]: { ...activeHero, subtitle: e.target.value },
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">CTA Label</label>
                    <input
                      type="text"
                      value={activeHero.ctaText}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          serviceHeroes: {
                            ...p.serviceHeroes,
                            [selectedHeroKey]: { ...activeHero, ctaText: e.target.value },
                          },
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Image URL or Upload</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={activeHero.imageUrl}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            serviceHeroes: {
                              ...p.serviceHeroes,
                              [selectedHeroKey]: { ...activeHero, imageUrl: e.target.value },
                            },
                          }))
                        }
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 font-mono"
                      />
                      <label className="px-3 py-2 rounded-lg bg-[#142B4A] text-white font-bold cursor-pointer inline-flex items-center gap-1 shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{uploading ? '...' : 'Upload'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadAsset(f, selectedHeroKey);
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Media Asset Registry */}
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-extrabold text-[#142B4A]">Uploaded Hero Image Library</h4>
                <span className="text-[11px] text-slate-500">Click Assign to apply to {selectedHeroKey}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto">
                {(draft.uploadedMediaRegistry || []).map((item) => (
                  <div key={item.id} className="p-2 rounded-xl border border-slate-200 flex items-center gap-2.5 bg-slate-50">
                    <img src={item.url} alt={item.label} className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-200" />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-slate-800 truncate">{item.label}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              serviceHeroes: {
                                ...p.serviceHeroes,
                                [selectedHeroKey]: { ...p.serviceHeroes[selectedHeroKey], imageUrl: item.url },
                              },
                            }))
                          }
                          className="text-[11px] font-bold text-[#F47B20] hover:underline"
                        >
                          Assign Here
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMedia(item.id)}
                          className="text-[11px] text-rose-600 hover:underline inline-flex items-center gap-0.5"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h4 className="font-extrabold text-[#142B4A]">Live Hero Preview ({selectedHeroKey})</h4>
            {activeHero && (
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-[#142B4A] text-white">
                <div className="h-48 overflow-hidden relative">
                  <img src={activeHero.imageUrl} alt={activeHero.title} className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#142B4A] via-[#142B4A]/40 to-transparent" />
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="text-[11px] font-bold text-[#F47B20] uppercase">{activeHero.label}</div>
                  <div className="text-base font-extrabold">{activeHero.title}</div>
                  <p className="text-xs text-slate-300">{activeHero.subtitle}</p>
                  <div className="pt-2">
                    <span className="inline-block px-3 py-1.5 rounded-lg bg-[#F47B20] text-white font-bold text-xs">
                      {activeHero.ctaText}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. REGISTRATION PAGE MANAGEMENT */}
      {subTab === 'registration' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 max-w-3xl">
          <h3 className="text-sm font-extrabold text-[#142B4A]">Selar-Style Registration Page Controls</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Registration Headline</label>
              <input
                type="text"
                value={draft.registrationPage.headline}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    registrationPage: { ...p.registrationPage, headline: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Default Selected Role</label>
              <select
                value={draft.registrationPage.defaultRole}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    registrationPage: {
                      ...p.registrationPage,
                      defaultRole: e.target.value as WebsiteExperienceSettings['registrationPage']['defaultRole'],
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="customer">Customer / Buyer</option>
                <option value="seller">Seller / Merchant</option>
                <option value="logistics_provider">Logistics Provider</option>
                <option value="service_provider">Service Provider</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Subheadline</label>
            <textarea
              rows={2}
              value={draft.registrationPage.subheadline}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  registrationPage: { ...p.registrationPage, subheadline: e.target.value },
                }))
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label className="block font-bold text-slate-700">Enabled Account Types on Registration Form</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(['customer', 'seller', 'logistics_provider', 'service_provider'] as const).map((r) => {
                const checked = draft.registrationPage.enabledRoles.includes(r);
                return (
                  <label key={r} className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const cur = draft.registrationPage.enabledRoles;
                        const next = e.target.checked
                          ? Array.from(new Set([...cur, r]))
                          : cur.filter((item) => item !== r);
                        if (next.length === 0) return;
                        setDraft((p) => ({
                          ...p,
                          registrationPage: { ...p.registrationPage, enabledRoles: next },
                        }));
                      }}
                      className="h-4 w-4 accent-[#F47B20]"
                    />
                    <span className="capitalize font-semibold">{r.replace('_', ' ')}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-2">
            <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.registrationPage.requireEmailVerification}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    registrationPage: { ...p.registrationPage, requireEmailVerification: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#F47B20]"
              />
              <span>Prompt email verification after signup</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.registrationPage.showBenefitsList}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    registrationPage: { ...p.registrationPage, showBenefitsList: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#F47B20]"
              />
              <span>Display benefits checklist beside registration</span>
            </label>
          </div>
        </div>
      )}

      {/* 4. WEBSITE POLICY MANAGEMENT (6 POLICIES + VERSIONING) */}
      {subTab === 'policies' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-2">
            {websitePolicies.map((pol) => (
              <button
                key={pol.key}
                type="button"
                onClick={() => setSelectedPolicyKey(pol.key)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  selectedPolicyKey === pol.key
                    ? 'bg-white border-[#142B4A] ring-1 ring-[#142B4A]'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="font-bold text-slate-900">{pol.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Version {pol.version} · {pol.requireReacceptance ? 'Mandatory Gate' : 'Optional'}
                </div>
              </button>
            ))}
          </div>

          {policyDraft && (
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-extrabold text-[#142B4A]">{policyDraft.title}</h3>
                  <span className="text-[11px] text-slate-500">Current published version: v{policyDraft.version}</span>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSavePolicy}
                  className="px-4 py-2 rounded-lg bg-[#142B4A] hover:bg-slate-800 text-white font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Policy Update</span>
                </button>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Policy Title</label>
                <input
                  type="text"
                  value={policyDraft.title}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Short Summary</label>
                <input
                  type="text"
                  value={policyDraft.summary}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, summary: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Policy Content</label>
                <textarea
                  rows={8}
                  value={policyDraft.content}
                  onChange={(e) => setPolicyDraft({ ...policyDraft, content: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap gap-5 pt-2 border-t border-slate-100">
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={policyDraft.requireReacceptance}
                    onChange={(e) => setPolicyDraft({ ...policyDraft, requireReacceptance: e.target.checked })}
                    className="h-4 w-4 accent-[#F47B20]"
                  />
                  <span>Require acceptance before Checkout & Account Registration</span>
                </label>
                <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={bumpPolicyVersion}
                    onChange={(e) => setBumpPolicyVersion(e.target.checked)}
                    className="h-4 w-4 accent-[#F47B20]"
                  />
                  <span>Increment version (v{policyDraft.version + 1}) and require fresh user consent</span>
                </label>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 5. GLOBAL ORDER NOTIFICATIONS FEED */}
      {subTab === 'order_feed' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-[#142B4A]">
                Real-Time Today Order Feed ({todaysOrders.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Only real non-cancelled orders placed today where customer consent is enabled appear publicly.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = {
                  ...draft,
                  liveOrderNotifications: {
                    ...draft.liveOrderNotifications,
                    pauseGlobalFeed: !draft.liveOrderNotifications.pauseGlobalFeed,
                  },
                };
                setDraft(next);
                publishExperience(next);
              }}
              className={`px-3.5 py-2 rounded-lg font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                draft.liveOrderNotifications.pauseGlobalFeed
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-600 text-white'
              }`}
            >
              {draft.liveOrderNotifications.pauseGlobalFeed ? (
                <>
                  <PlayCircle className="w-4 h-4" />
                  <span>Resume Live Feed</span>
                </>
              ) : (
                <>
                  <PauseCircle className="w-4 h-4" />
                  <span>Pause Live Feed</span>
                </>
              )}
            </button>
          </div>

          {todaysOrders.length === 0 ? (
            <div className="p-6 text-center text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
              No live orders placed today yet. When a real customer submits an order today, it appears here automatically without any fake seed alerts.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {todaysOrders.map((ord) => (
                <div key={ord.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">
                      {ord.customer_name.split(' ')[0]} · {ord.customer_city_state || 'Nigeria'} —{' '}
                      <span className="text-[#F47B20]">{ord.items[0]?.product.title || ord.order_number}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Order {ord.order_number} · {new Date(ord.created_at).toLocaleTimeString()} · Consent:{' '}
                      {ord.allow_public_notification === false ? 'Opted Out' : 'Allowed'}
                    </div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. NOTIFICATION VISIBILITY & PRIVACY RULES */}
      {subTab === 'privacy_rules' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 max-w-3xl">
          <h3 className="text-sm font-extrabold text-[#142B4A]">Live Order Toast Visibility & PII Redaction</h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Desktop Position</label>
              <select
                value={draft.liveOrderNotifications.position}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    liveOrderNotifications: {
                      ...p.liveOrderNotifications,
                      position: e.target.value as 'bottom-left' | 'bottom-right',
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
              >
                <option value="bottom-left">Bottom Left</option>
                <option value="bottom-right">Bottom Right</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Display Duration (ms)</label>
              <input
                type="number"
                step="500"
                min="2500"
                max="10000"
                value={draft.liveOrderNotifications.displayDurationMs}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    liveOrderNotifications: {
                      ...p.liveOrderNotifications,
                      displayDurationMs: Number(e.target.value) || 5000,
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Cycle Interval (ms)</label>
              <input
                type="number"
                step="1000"
                min="5000"
                max="60000"
                value={draft.liveOrderNotifications.intervalMs}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    liveOrderNotifications: {
                      ...p.liveOrderNotifications,
                      intervalMs: Number(e.target.value) || 11000,
                    },
                  }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.liveOrderNotifications.enabled}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    liveOrderNotifications: { ...p.liveOrderNotifications, enabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#F47B20]"
              />
              <span>Enable Live Website Order Notifications</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.liveOrderNotifications.requireCustomerConsent}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    liveOrderNotifications: { ...p.liveOrderNotifications, requireCustomerConsent: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#F47B20]"
              />
              <span>Honor customer privacy opt-out preference (checkout & profile)</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.liveOrderNotifications.hidePiiStrictly}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    liveOrderNotifications: { ...p.liveOrderNotifications, hidePiiStrictly: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#F47B20]"
              />
              <span>Strictly redact email, phone number, and street address from public toast</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
