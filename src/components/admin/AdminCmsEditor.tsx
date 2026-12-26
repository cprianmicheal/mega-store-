import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  Eye,
  History,
  Layout,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PublicCmsConfig } from '../../types';
import { useStore } from '../../store';
import { ImageDropzone } from '../ImageDropzone';
import { supabase } from '../../lib/supabase';

interface AdminCmsEditorProps {
  adminToken: string;
}

const FESTIVAL_OPTIONS = [
  'Christmas',
  'New Year',
  "Valentine's Day",
  'Easter',
  'Ramadan',
  'Eid Celebrations',
  'Black Friday',
  'Cyber Monday',
  'Independence Day',
  'Back-to-School Sales',
  'Special Promotional Campaign',
];

const SECTION_TYPE_OPTIONS = [
  { type: 'hero_carousel', label: 'Hero Promotional Banners' },
  { type: 'categories_strip', label: 'Categories Strip' },
  { type: 'flash_sales', label: 'Flash Sales' },
  { type: 'trending_products', label: 'Trending Products' },
  { type: 'recommended_products', label: 'Recommended Products' },
  { type: 'best_selling', label: 'Best-Selling Products' },
  { type: 'new_arrivals', label: 'New Arrivals' },
  { type: 'featured_sellers', label: 'Featured Verified Sellers' },
  { type: 'special_offers', label: 'Special Offers' },
  { type: 'recently_viewed', label: 'Recently Viewed Products' },
  { type: 'custom_promo', label: 'Custom Promotional Grid' },
];

export function AdminCmsEditor({ adminToken }: AdminCmsEditorProps) {
  const { cms, setCms, addToast } = useStore();
  const [draft, setDraft] = useState<PublicCmsConfig>(cms);
  const [history, setHistory] = useState<Array<{ versionId: string; savedAt: string; label: string }>>([]);
  const [subTab, setSubTab] = useState<'banners' | 'campaigns' | 'colors' | 'layout'>('banners');
  const [showPreview, setShowPreview] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [presetName, setPresetName] = useState('');

  useEffect(() => {
    const loadCmsAdmin = async () => {
      // 1. Prefer globally published Supabase CMS so Netlify never reverts to stale ephemeral /tmp defaults
      try {
        const { data: remoteRow } = await supabase
          .from('site_experience_settings')
          .select('settings')
          .eq('id', 'cms_global')
          .maybeSingle();
        if (remoteRow?.settings && Array.isArray(remoteRow.settings.banners)) {
          setDraft(remoteRow.settings as PublicCmsConfig);
          setCms(remoteRow.settings as PublicCmsConfig);
          return;
        }
      } catch {
        // Fallback to server API below
      }

      try {
        const resp = await fetch('/api/admin/cms', {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        const data = await resp.json();
        if (resp.ok && data.success && data.draft) {
          setDraft(data.draft);
          setHistory(data.history || []);
        }
      } catch {
        // Keep store CMS as baseline
      }
    };
    loadCmsAdmin();
  }, [adminToken, setCms]);

  const handleSaveDraft = async () => {
    setIsSaving(true);
    try {
      const resp = await fetch('/api/admin/cms/draft', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ draft }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast('Design draft saved on server.', 'success');
      } else {
        addToast(data.error || 'Could not save draft.', 'error');
      }
    } catch {
      addToast('Server unreachable while saving draft.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePublishLive = async () => {
    setIsSaving(true);
    try {
      let publishedConfig: PublicCmsConfig = {
        ...draft,
        publishedAt: new Date().toISOString(),
      };

      // Save to backend API when available
      try {
        const resp = await fetch('/api/admin/cms/publish', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ payload: draft }),
        });
        const data = await resp.json();
        if (resp.ok && data.success && data.published) {
          publishedConfig = data.published;
          const refresh = await fetch('/api/admin/cms', {
            headers: { Authorization: `Bearer ${adminToken}` },
          });
          const refreshData = await refresh.json();
          if (refreshData.history) setHistory(refreshData.history);
        }
      } catch {
        // Continue to Supabase global publish even if ephemeral API fails
      }

      // Persist globally to Supabase so every device & Netlify visitor immediately receives the new hero images
      const { error: sbErr } = await supabase.from('site_experience_settings').upsert({
        id: 'cms_global',
        settings: publishedConfig,
        updated_at: new Date().toISOString(),
      });

      setCms(publishedConfig);
      setDraft(publishedConfig);

      if (sbErr) {
        addToast(
          `Updated locally, but Supabase global save failed: ${sbErr.message}. Run the latest SQL script in Supabase.`,
          'warning',
          'Global Sync Warning'
        );
      } else {
        addToast('Hero banners & storefront appearance published globally to all devices!', 'success', 'Published Live');
      }
    } catch (err: any) {
      addToast(err?.message || 'Unable to publish design right now.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRestoreVersion = async (versionId?: string) => {
    setIsSaving(true);
    try {
      const resp = await fetch('/api/admin/cms/restore', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ versionId }),
      });
      const data = await resp.json();
      if (resp.ok && data.success && data.published) {
        setCms(data.published);
        setDraft(data.draft || data.published);
        await supabase.from('site_experience_settings').upsert({
          id: 'cms_global',
          settings: data.published,
          updated_at: new Date().toISOString(),
        });
        addToast('Restored previous storefront design globally!', 'success');
      } else {
        addToast(data.error || 'No previous design version found.', 'info');
      }
    } catch {
      addToast('Restore failed.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const addHeroBanner = () => {
    setDraft((prev) => ({
      ...prev,
      banners: [
        ...prev.banners,
        {
          id: `banner-${Date.now()}`,
          title: 'New Mega Promotion',
          subtitle: 'Shop verified sellers nationwide with fast delivery and buyer protection.',
          ctaText: 'Shop Deals',
          ctaLink: '/explore',
          imageUrl: '/images/hero-marketplace.jpg',
          badgeText: 'Featured Offer',
          isActive: true,
          position: prev.banners.length + 1,
        },
      ],
    }));
  };

  const moveBanner = (index: number, dir: -1 | 1) => {
    setDraft((prev) => {
      const next = [...prev.banners];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      const tmp = next[index];
      next[index] = next[target];
      next[target] = tmp;
      return {
        ...prev,
        banners: next.map((b, i) => ({ ...b, position: i + 1 })),
      };
    });
  };

  const addCampaign = () => {
    setDraft((prev) => ({
      ...prev,
      campaigns: [
        ...prev.campaigns,
        {
          id: `camp-${Date.now()}`,
          festival: 'Black Friday',
          headline: 'Black Friday Mega Deals — Up to 50% Off',
          description: 'Limited-time offers from top verified sellers.',
          bannerImageUrl: '/images/promo-seasonal.jpg',
          accentColor: '#F47B20',
          ctaText: 'Explore Offers',
          ctaLink: '/explore?flash=true',
          isActive: true,
        },
      ],
    }));
  };

  const moveSection = (index: number, dir: -1 | 1) => {
    setDraft((prev) => {
      const sorted = [...prev.sections].sort((a, b) => a.position - b.position);
      const target = index + dir;
      if (target < 0 || target >= sorted.length) return prev;
      const tmp = sorted[index];
      sorted[index] = sorted[target];
      sorted[target] = tmp;
      return {
        ...prev,
        sections: sorted.map((s, i) => ({ ...s, position: i + 1 })),
      };
    });
  };

  const addSection = (type: string, label: string) => {
    setDraft((prev) => ({
      ...prev,
      sections: [
        ...prev.sections,
        {
          id: `sec-${Date.now()}`,
          type,
          title: label,
          subtitle: 'Updated dynamically from Website Design Manager',
          isVisible: true,
          position: prev.sections.length + 1,
        },
      ],
    }));
  };

  const saveThemePreset = () => {
    if (!presetName.trim()) {
      addToast('Enter a theme preset name first.', 'info');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      themeName: presetName.trim(),
      savedThemePresets: [
        ...(prev.savedThemePresets || []),
        { id: `preset-${Date.now()}`, name: presetName.trim(), colors: { ...prev.colors } },
      ],
    }));
    setPresetName('');
    addToast('Theme preset saved in draft.', 'success');
  };

  const sortedSections = [...draft.sections].sort((a, b) => a.position - b.position);

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#17202B] flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#F47B20]" />
            <span>Website Design & Content Manager</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Edit banners, seasonal festival themes, brand colors, logos, and homepage layout dynamically without redeploying.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPreview(!showPreview)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showPreview ? 'Hide Preview' : 'Live Preview'}</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveDraft}
            className="px-3.5 py-2 rounded-xl border border-[#142B4A] text-[#142B4A] hover:bg-[#142B4A]/5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Draft</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handlePublishLive}
            className="px-4 py-2 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Publish Changes Live</span>
          </button>
          {history.length > 0 && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => handleRestoreVersion(history[0].versionId)}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Previous</span>
            </button>
          )}
        </div>
      </div>

      {/* Live Preview Strip */}
      {showPreview && (
        <div
          className="rounded-2xl border-2 border-[#F47B20] overflow-hidden shadow-lg"
          style={{ backgroundColor: draft.colors.background, color: draft.colors.text }}
        >
          {draft.branding.showAnnouncement && (
            <div
              className="px-4 py-2 text-center text-xs font-semibold text-white"
              style={{ backgroundColor: draft.colors.primary }}
            >
              {draft.branding.announcementText}
            </div>
          )}
          <div
            className="px-6 py-4 flex items-center justify-between border-b border-slate-200"
            style={{ backgroundColor: draft.colors.headerBg }}
          >
            <div className="flex items-center gap-2 font-extrabold text-base">
              {draft.branding.logoUrl && (
                <img src={draft.branding.logoUrl} alt="Logo" className="w-7 h-7 rounded object-cover" />
              )}
              <span style={{ color: draft.colors.primary }}>{draft.branding.siteName}</span>
            </div>
            <div className="flex gap-2">
              <span
                className="px-3 py-1 rounded-lg text-white text-xs font-bold"
                style={{ backgroundColor: draft.colors.buttonBg }}
              >
                Sample CTA
              </span>
            </div>
          </div>
          {draft.banners.find((b) => b.isActive) && (
            <div className="p-6">
              <div
                className="rounded-2xl p-6 text-white relative overflow-hidden"
                style={{ backgroundColor: draft.colors.primary }}
              >
                <div className="text-xs font-bold uppercase opacity-80">Hero Banner Preview</div>
                <div className="text-xl font-extrabold mt-1">
                  {draft.banners.find((b) => b.isActive)?.title}
                </div>
                <div className="text-xs opacity-90 mt-1 max-w-lg">
                  {draft.banners.find((b) => b.isActive)?.subtitle}
                </div>
              </div>
            </div>
          )}
          <div
            className="px-6 py-4 text-xs text-white flex justify-between"
            style={{ backgroundColor: draft.colors.footerBg }}
          >
            <span>{draft.branding.footerAbout}</span>
            <span>{draft.branding.footerCopyright}</span>
          </div>
        </div>
      )}

      {/* Sub Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'banners', label: `Hero Banners (${draft.banners.length})`, icon: Layout },
            { id: 'campaigns', label: `Festival & Seasonal (${draft.campaigns.length})`, icon: Calendar },
            { id: 'colors', label: 'Theme Colors & Presets', icon: Palette },
            { id: 'layout', label: 'Logo, Footer & Sections', icon: History },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[#142B4A] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* HERO BANNERS MANAGER */}
      {subTab === 'banners' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-slate-500">
              Schedule display and expiration dates, reorder positions, toggle active status, or upload custom hero graphics.
            </p>
            <button
              type="button"
              onClick={addHeroBanner}
              className="px-3.5 py-2 rounded-xl bg-[#142B4A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Hero Banner</span>
            </button>
          </div>

          {draft.banners.map((banner, idx) => (
            <div key={banner.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-slate-100 font-bold">#{idx + 1}</span>
                  <span className="font-extrabold text-sm text-slate-900">{banner.title}</span>
                  <label className="inline-flex items-center gap-1.5 ml-3 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={banner.isActive}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          banners: prev.banners.map((b) =>
                            b.id === banner.id ? { ...b, isActive: e.target.checked } : b
                          ),
                        }))
                      }
                      className="accent-[#142B4A]"
                    />
                    <span>{banner.isActive ? 'Active' : 'Hidden'}</span>
                  </label>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveBanner(idx, -1)}
                    disabled={idx === 0}
                    className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveBanner(idx, 1)}
                    disabled={idx === draft.banners.length - 1}
                    className="p-1.5 rounded-lg border border-slate-200 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        banners: prev.banners.filter((b) => b.id !== banner.id),
                      }))
                    }
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Promotional Heading</label>
                  <input
                    type="text"
                    value={banner.title}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        banners: prev.banners.map((b) =>
                          b.id === banner.id ? { ...b, title: e.target.value } : b
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Badge Text</label>
                  <input
                    type="text"
                    value={banner.badgeText || ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        banners: prev.banners.map((b) =>
                          b.id === banner.id ? { ...b, badgeText: e.target.value } : b
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Hero Description</label>
                  <input
                    type="text"
                    value={banner.subtitle}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        banners: prev.banners.map((b) =>
                          b.id === banner.id ? { ...b, subtitle: e.target.value } : b
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Button Text</label>
                  <input
                    type="text"
                    value={banner.ctaText}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        banners: prev.banners.map((b) =>
                          b.id === banner.id ? { ...b, ctaText: e.target.value } : b
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Destination Link</label>
                  <input
                    type="text"
                    value={banner.ctaLink}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        banners: prev.banners.map((b) =>
                          b.id === banner.id ? { ...b, ctaLink: e.target.value } : b
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Schedule Start Date (Optional)</label>
                  <input
                    type="date"
                    value={banner.startDate ? banner.startDate.slice(0, 10) : ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        banners: prev.banners.map((b) =>
                          b.id === banner.id ? { ...b, startDate: e.target.value || undefined } : b
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Expiration Date (Optional)</label>
                  <input
                    type="date"
                    value={banner.endDate ? banner.endDate.slice(0, 10) : ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        banners: prev.banners.map((b) =>
                          b.id === banner.id ? { ...b, endDate: e.target.value || undefined } : b
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="md:col-span-2">
                  <ImageDropzone
                    label="Hero Banner Image"
                    aspectRatio="banner"
                    value={banner.imageUrl}
                    onChange={(url) =>
                      setDraft((prev) => ({
                        ...prev,
                        banners: prev.banners.map((b) =>
                          b.id === banner.id ? { ...b, imageUrl: url || '/images/hero-marketplace.jpg' } : b
                        ),
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* FESTIVAL & SEASONAL CAMPAIGNS */}
      {subTab === 'campaigns' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-slate-500">
              Schedule Christmas, New Year, Valentine&apos;s, Easter, Ramadan, Eid, Black Friday, Cyber Monday, Independence Day & Back-to-School themes to activate and expire automatically.
            </p>
            <button
              type="button"
              onClick={addCampaign}
              className="px-3.5 py-2 rounded-xl bg-[#142B4A] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Add Festival Campaign</span>
            </button>
          </div>

          {draft.campaigns.map((camp) => (
            <div key={camp.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-3">
                  <span className="font-extrabold text-sm text-[#142B4A]">{camp.festival}</span>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={camp.isActive}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          campaigns: prev.campaigns.map((c) =>
                            c.id === camp.id ? { ...c, isActive: e.target.checked } : c
                          ),
                        }))
                      }
                      className="accent-[#142B4A]"
                    />
                    <span>{camp.isActive ? 'Scheduled Active' : 'Disabled'}</span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      campaigns: prev.campaigns.filter((c) => c.id !== camp.id),
                    }))
                  }
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Festival / Event</label>
                  <select
                    value={camp.festival}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        campaigns: prev.campaigns.map((c) =>
                          c.id === camp.id ? { ...c, festival: e.target.value } : c
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
                  >
                    {FESTIVAL_OPTIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Accent Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={camp.accentColor}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          campaigns: prev.campaigns.map((c) =>
                            c.id === camp.id ? { ...c, accentColor: e.target.value } : c
                          ),
                        }))
                      }
                      className="w-10 h-9 rounded border border-slate-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={camp.accentColor}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          campaigns: prev.campaigns.map((c) =>
                            c.id === camp.id ? { ...c, accentColor: e.target.value } : c
                          ),
                        }))
                      }
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 font-mono"
                    />
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Campaign Headline</label>
                  <input
                    type="text"
                    value={camp.headline}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        campaigns: prev.campaigns.map((c) =>
                          c.id === camp.id ? { ...c, headline: e.target.value } : c
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Description</label>
                  <input
                    type="text"
                    value={camp.description}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        campaigns: prev.campaigns.map((c) =>
                          c.id === camp.id ? { ...c, description: e.target.value } : c
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Start Date</label>
                  <input
                    type="date"
                    value={camp.startDate ? camp.startDate.slice(0, 10) : ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        campaigns: prev.campaigns.map((c) =>
                          c.id === camp.id ? { ...c, startDate: e.target.value || undefined } : c
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Expiration Date</label>
                  <input
                    type="date"
                    value={camp.endDate ? camp.endDate.slice(0, 10) : ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        campaigns: prev.campaigns.map((c) =>
                          c.id === camp.id ? { ...c, endDate: e.target.value || undefined } : c
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div className="md:col-span-2">
                  <ImageDropzone
                    label="Seasonal Design Graphic"
                    aspectRatio="banner"
                    value={camp.bannerImageUrl}
                    onChange={(url) =>
                      setDraft((prev) => ({
                        ...prev,
                        campaigns: prev.campaigns.map((c) =>
                          c.id === camp.id ? { ...c, bannerImageUrl: url || '/images/promo-seasonal.jpg' } : c
                        ),
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* THEME COLORS & PRESETS */}
      {subTab === 'colors' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-6 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-extrabold text-[#17202B]">Visual Color Pickers</h3>
              <p className="text-slate-500">Current Theme: <strong>{draft.themeName}</strong></p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(draft.savedThemePresets || []).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      themeName: preset.name,
                      colors: { ...preset.colors },
                    }))
                  }
                  className="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <span
                    className="w-3 h-3 rounded-full border border-slate-300"
                    style={{ backgroundColor: preset.colors.primary }}
                  />
                  <span
                    className="w-3 h-3 rounded-full border border-slate-300"
                    style={{ backgroundColor: preset.colors.secondary }}
                  />
                  <span>{preset.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(
              [
                ['primary', 'Primary Brand Color'],
                ['secondary', 'Secondary Accent Color'],
                ['headerBg', 'Header Background Color'],
                ['footerBg', 'Footer Background Color'],
                ['background', 'Page Background Color'],
                ['text', 'Primary Text Color'],
                ['buttonBg', 'Primary Button Color'],
                ['navBg', 'Navigation Strip Color'],
                ['promoBg', 'Promotional Section Color'],
              ] as Array<[keyof PublicCmsConfig['colors'], string]>
            ).map(([key, label]) => (
              <div key={key} className="p-3.5 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-slate-800">{label}</div>
                  <div className="font-mono text-[11px] text-slate-500">{draft.colors[key]}</div>
                </div>
                <input
                  type="color"
                  value={draft.colors[key]}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      colors: { ...prev.colors, [key]: e.target.value },
                    }))
                  }
                  className="w-10 h-9 rounded border border-slate-300 cursor-pointer"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Save current palette as preset name..."
              className="px-3.5 py-2 rounded-xl border border-slate-300 min-w-[240px]"
            />
            <button
              type="button"
              onClick={saveThemePreset}
              className="px-4 py-2 rounded-xl bg-[#142B4A] text-white font-bold cursor-pointer"
            >
              Save Theme Preset
            </button>
          </div>
        </div>
      )}

      {/* BRANDING, FOOTER & SECTION LAYOUT */}
      {subTab === 'layout' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-extrabold text-[#17202B]">Logo, Favicon, Announcement & Footer</h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Storefront Brand Name</label>
                <input
                  type="text"
                  value={draft.branding.siteName}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      branding: { ...prev.branding, siteName: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Tagline</label>
                <input
                  type="text"
                  value={draft.branding.tagline}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      branding: { ...prev.branding, tagline: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ImageDropzone
                label="Website Logo"
                aspectRatio="square"
                value={draft.branding.logoUrl}
                onChange={(url) =>
                  setDraft((prev) => ({
                    ...prev,
                    branding: { ...prev.branding, logoUrl: url },
                  }))
                }
              />
              <ImageDropzone
                label="Favicon Icon"
                aspectRatio="square"
                value={draft.branding.faviconUrl}
                onChange={(url) =>
                  setDraft((prev) => ({
                    ...prev,
                    branding: { ...prev.branding, faviconUrl: url },
                  }))
                }
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-bold text-slate-700">Top Announcement Bar Text</label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.branding.showAnnouncement}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        branding: { ...prev.branding, showAnnouncement: e.target.checked },
                      }))
                    }
                  />
                  <span>Show Bar</span>
                </label>
              </div>
              <input
                type="text"
                value={draft.branding.announcementText}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    branding: { ...prev.branding, announcementText: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Support Email</label>
                <input
                  type="email"
                  value={draft.branding.supportEmail}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      branding: { ...prev.branding, supportEmail: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Support Phone</label>
                <input
                  type="text"
                  value={draft.branding.supportPhone}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      branding: { ...prev.branding, supportPhone: e.target.value },
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Footer About Text</label>
              <textarea
                rows={2}
                value={draft.branding.footerAbout}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    branding: { ...prev.branding, footerAbout: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1">Footer Copyright</label>
              <input
                type="text"
                value={draft.branding.footerCopyright}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    branding: { ...prev.branding, footerCopyright: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-extrabold text-[#17202B]">Homepage Sections Layout</h3>
              <select
                onChange={(e) => {
                  const found = SECTION_TYPE_OPTIONS.find((s) => s.type === e.target.value);
                  if (found) addSection(found.type, found.label);
                  e.target.value = '';
                }}
                defaultValue=""
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-bold"
              >
                <option value="" disabled>+ Add Section...</option>
                {SECTION_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.type} value={opt.type}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2.5">
              {sortedSections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-500">#{idx + 1}</span>
                      <input
                        type="checkbox"
                        checked={sec.isVisible}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            sections: prev.sections.map((s) =>
                              s.id === sec.id ? { ...s, isVisible: e.target.checked } : s
                            ),
                          }))
                        }
                        className="accent-[#142B4A]"
                      />
                      <span className="text-[11px] font-semibold text-slate-500">{sec.type}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded border border-slate-200 bg-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === sortedSections.length - 1}
                        className="p-1 rounded border border-slate-200 bg-white disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            sections: prev.sections.filter((s) => s.id !== sec.id),
                          }))
                        }
                        className="p-1 rounded text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={sec.title}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          sections: prev.sections.map((s) =>
                            s.id === sec.id ? { ...s, title: e.target.value } : s
                          ),
                        }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                    />
                    <input
                      type="text"
                      value={sec.subtitle || ''}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          sections: prev.sections.map((s) =>
                            s.id === sec.id ? { ...s, subtitle: e.target.value } : s
                          ),
                        }))
                      }
                      placeholder="Subtitle..."
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
