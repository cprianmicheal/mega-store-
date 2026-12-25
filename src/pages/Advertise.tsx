import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  Layers,
  Trash2,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { useStore } from '../store';
import type {
  AdBookingBundle,
  AdPackage,
  AdPlatform,
  AdPricingSettings,
  AdPromotionType,
} from '../types';
import {
  AD_OBJECTIVES,
  AD_PLATFORM_META,
  AD_PROMOTION_TYPE_LABELS,
  PlatformIcon,
  formatBytes,
  formatNgnFee,
} from '../components/ads/SocialPlatformIcons';
import {
  AD_MEDIA_LIMITS,
  uploadAdMediaFile,
  validateAdFileClient,
  type UploadedAdMediaResult,
} from '../lib/adMediaUpload';

import heroImg from '../assets/images/ads_hero_studio_1798160107258.jpg';
import platformImg from '../assets/images/ads_platform_social_1798160108035.jpg';
import videoImg from '../assets/images/ads_video_production_1798160108579.jpg';
import growthImg from '../assets/images/ads_brand_growth_1798160108187.jpg';

const HERO_IMG = heroImg;
const PLATFORM_IMG = platformImg;
const VIDEO_IMG = videoImg;
const GROWTH_IMG = growthImg;

interface ShowcasedReport {
  id: string;
  title: string;
  businessName: string;
  platforms: AdPlatform[];
  dataSource: 'manual_entry' | 'platform_import';
  impressions: number;
  reach: number;
  clicks: number;
  linkVisits: number;
  messagesReceived: number;
  leadsGenerated: number;
  amountSpentNgn: number;
  durationDays: number;
  summaryNote?: string;
  createdAt: string;
}

interface PendingMediaItem extends UploadedAdMediaResult {
  localId: string;
  caption: string;
}

interface UploadQueueItem {
  id: string;
  fileName: string;
  progress: number;
  error?: string;
}

export default function Advertise() {
  const { user, isAuthenticated, products, addToast } = useStore();
  const bookingSectionRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pricing, setPricing] = useState<AdPricingSettings | null>(null);
  const [packages, setPackages] = useState<AdPackage[]>([]);
  const [showcasedReports, setShowcasedReports] = useState<ShowcasedReport[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Booking form state
  const [selectedPackageId, setSelectedPackageId] = useState<string>('');
  const [customerName, setCustomerName] = useState(user.full_name || '');
  const [email, setEmail] = useState(user.email || '');
  const [phoneWhatsapp, setPhoneWhatsapp] = useState(user.phone || '');
  const [businessName, setBusinessName] = useState('');
  const [promotionType, setPromotionType] = useState<AdPromotionType>('mega_store_product');
  const [megaProductId, setMegaProductId] = useState('');
  const [itemName, setItemName] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [platforms, setPlatforms] = useState<AdPlatform[]>(['facebook', 'instagram']);
  const [objective, setObjective] = useState(AD_OBJECTIVES[0]);
  const [targetAudience, setTargetAudience] = useState('');
  const [targetLocation, setTargetLocation] = useState('Lagos, Abuja & Port Harcourt');
  const [durationDays, setDurationDays] = useState(7);
  const [dailyBudgetNgn, setDailyBudgetNgn] = useState(5000);
  const [description, setDescription] = useState('');
  const [captionText, setCaptionText] = useState('');
  const [extraInstructions, setExtraInstructions] = useState('');

  // Media uploads
  const [uploadedMedia, setUploadedMedia] = useState<PendingMediaItem[]>([]);
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedBooking, setSubmittedBooking] = useState<AdBookingBundle | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const resp = await fetch('/api/ads/public-catalog');
      const data = await resp.json();
      if (resp.ok && data.success) {
        setPricing(data.pricing);
        setPackages(data.packages || []);
        setShowcasedReports(data.showcasedReports || []);
        if (data.pricing?.minCampaignDays) {
          setDurationDays((prev) => Math.max(prev, Number(data.pricing.minCampaignDays)));
        }
        if (Array.isArray(data.pricing?.dailyBudgetOptions) && data.pricing.dailyBudgetOptions.length > 0) {
          setDailyBudgetNgn((prev) =>
            data.pricing.dailyBudgetOptions.includes(prev) ? prev : data.pricing.dailyBudgetOptions[0]
          );
        }
      }
    } catch {
      // Keep graceful empty state
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (isAuthenticated) {
      if (!customerName && user.full_name) setCustomerName(user.full_name);
      if (!email && user.email) setEmail(user.email);
      if (!phoneWhatsapp && user.phone) setPhoneWhatsapp(user.phone);
    }
  }, [isAuthenticated, user.full_name, user.email, user.phone]);

  const scrollToBooking = () => {
    bookingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const applyPackage = (pkg: AdPackage) => {
    setSelectedPackageId(pkg.id);
    setPlatforms(pkg.platforms.length > 0 ? pkg.platforms : ['facebook']);
    if (pkg.minDurationDays > 0) setDurationDays(pkg.minDurationDays);
    if (pkg.suggestedDailyAdSpendNgn > 0) setDailyBudgetNgn(pkg.suggestedDailyAdSpendNgn);
    scrollToBooking();
    addToast(`Selected "${pkg.name}" — complete the booking form below.`, 'info');
  };

  const togglePlatform = (platform: AdPlatform) => {
    setPlatforms((prev) =>
      prev.includes(platform)
        ? prev.length > 1
          ? prev.filter((p) => p !== platform)
          : prev
        : [...prev, platform]
    );
  };

  const handleMegaProductSelect = (productId: string) => {
    setMegaProductId(productId);
    const prod = products.find((p) => p.id === productId);
    if (prod) {
      setItemName(prod.title);
      setTargetUrl(`${window.location.origin}/product/${prod.slug}`);
      if (!description && prod.description) {
        setDescription(prod.description.slice(0, 350));
      }
    }
  };

  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === selectedPackageId) || null,
    [packages, selectedPackageId]
  );

  // Estimate management fee separately from actual daily ad spend (never locks final price!)
  const estimateBreakdown = useMemo(() => {
    const safeDays = Math.max(pricing?.minCampaignDays || 1, Number(durationDays || 1));
    const safeDailySpend = Math.max(0, Number(dailyBudgetNgn || 0));
    const estimatedAdSpend = safeDailySpend * safeDays;

    let dailyMgmtFee = 0;
    let serviceCharge = pricing?.defaultServiceChargeNgn || 0;
    let discountPercent = pricing?.discountEnabled ? pricing.discountPercent : 0;

    if (selectedPackage) {
      dailyMgmtFee = selectedPackage.dailyManagementFeeNgn;
      serviceCharge = selectedPackage.serviceChargeNgn || serviceCharge;
      if (selectedPackage.discountPercent > 0) discountPercent = selectedPackage.discountPercent;
    } else if (pricing) {
      if (platforms.includes('multi_platform') && pricing.platformDailyFees.multi_platform > 0) {
        dailyMgmtFee = pricing.platformDailyFees.multi_platform;
      } else {
        dailyMgmtFee = platforms.reduce(
          (sum, p) => sum + Number(pricing.platformDailyFees[p] || 0),
          0
        );
      }
    }

    const totalMgmtFee = dailyMgmtFee * safeDays;
    const subtotalBeforeDiscount = totalMgmtFee + serviceCharge;
    const discountAmount =
      discountPercent > 0 ? Math.round((subtotalBeforeDiscount * discountPercent) / 100) : 0;
    const hasAdminConfiguredFee = totalMgmtFee > 0 || serviceCharge > 0;
    const estimatedGrandTotal = estimatedAdSpend + totalMgmtFee + serviceCharge - discountAmount;

    return {
      safeDays,
      safeDailySpend,
      estimatedAdSpend,
      dailyMgmtFee,
      totalMgmtFee,
      serviceCharge,
      discountPercent,
      discountAmount,
      hasAdminConfiguredFee,
      estimatedGrandTotal,
    };
  }, [pricing, selectedPackage, platforms, durationDays, dailyBudgetNgn]);

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const remainingSlots = AD_MEDIA_LIMITS.maxFiles - uploadedMedia.length;
    if (remainingSlots <= 0) {
      addToast(`Maximum of ${AD_MEDIA_LIMITS.maxFiles} media files per booking reached.`, 'warning');
      return;
    }

    const toProcess = files.slice(0, remainingSlots);
    for (const file of toProcess) {
      const check = validateAdFileClient(file);
      const qId = `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (!check.ok) {
        setUploadQueue((prev) => [
          ...prev,
          { id: qId, fileName: file.name, progress: 0, error: check.error },
        ]);
        continue;
      }

      setUploadQueue((prev) => [...prev, { id: qId, fileName: file.name, progress: 5 }]);

      try {
        const result = await uploadAdMediaFile(file, {
          userId: user.id,
          onProgress: (pct) => {
            setUploadQueue((prev) =>
              prev.map((q) => (q.id === qId ? { ...q, progress: pct } : q))
            );
          },
        });
        setUploadedMedia((prev) => [
          ...prev,
          { ...result, localId: qId, caption: '' },
        ]);
        setUploadQueue((prev) => prev.filter((q) => q.id !== qId));
      } catch (err: any) {
        setUploadQueue((prev) =>
          prev.map((q) =>
            q.id === qId ? { ...q, error: err?.message || 'Upload failed.' } : q
          )
        );
      }
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!customerName.trim() || !email.trim().includes('@') || !phoneWhatsapp.trim() || !businessName.trim()) {
      setFormError('Please provide your name, a valid email address, WhatsApp/phone number, and business name.');
      return;
    }
    if (!itemName.trim() || !targetAudience.trim() || !targetLocation.trim()) {
      setFormError('Please describe what you are advertising, your target audience, and your target location.');
      return;
    }
    if (uploadQueue.some((q) => !q.error)) {
      setFormError('Please wait for your media files to finish uploading before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const resp = await fetch('/api/ads/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: isAuthenticated ? user.id : undefined,
          customerName: customerName.trim(),
          email: email.trim(),
          phoneWhatsapp: phoneWhatsapp.trim(),
          businessName: businessName.trim(),
          promotionType,
          megaProductId: promotionType === 'mega_store_product' ? megaProductId : undefined,
          megaProductTitle:
            promotionType === 'mega_store_product'
              ? products.find((p) => p.id === megaProductId)?.title
              : undefined,
          targetUrl: targetUrl.trim(),
          itemName: itemName.trim(),
          packageId: selectedPackageId || undefined,
          platforms,
          objective,
          targetAudience: targetAudience.trim(),
          targetLocation: targetLocation.trim(),
          preferredDurationDays: Number(durationDays),
          preferredDailyBudgetNgn: Number(dailyBudgetNgn),
          description: description.trim(),
          captionText: captionText.trim(),
          extraInstructions: extraInstructions.trim(),
          media: uploadedMedia.map((m) => ({
            mediaKind: m.mediaKind,
            fileName: m.fileName,
            mimeType: m.mimeType,
            sizeBytes: m.sizeBytes,
            storageProvider: m.storageProvider,
            storagePath: m.storagePath,
            publicUrl: m.publicUrl,
            caption: m.caption,
          })),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        setFormError(data.error || 'Could not submit booking. Please check your details and try again.');
        return;
      }

      setSubmittedBooking(data.booking);
      addToast(`Booking ${data.booking.bookingReference} submitted for review.`, 'success');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setFormError('Network error submitting your booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSubmittedBooking(null);
    setUploadedMedia([]);
    setUploadQueue([]);
    setItemName('');
    setTargetUrl('');
    setDescription('');
    setCaptionText('');
    setExtraInstructions('');
    setFormError('');
  };

  const activePlatformKeys: AdPlatform[] = ['facebook', 'instagram', 'tiktok', 'whatsapp'];

  return (
    <div className="bg-[#F8FAFC] text-[#17202B] min-h-screen">
      {/* SUBMISSION RECEIPT */}
      {submittedBooking && (
        <section className="max-w-4xl mx-auto px-4 pt-10 pb-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-7 h-7 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-500">
                  Booking Received · {submittedBooking.bookingReference}
                </p>
                <h2 className="text-xl sm:text-2xl font-heading font-bold text-[#142B4A]">
                  Your ad submission is now in admin review
                </h2>
                <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
                  No campaign has launched yet. Our Ads Admin will review your uploaded media, prepare
                  an itemized quotation separating management fee from ad spend, and send it to{' '}
                  <strong className="text-[#142B4A]">{submittedBooking.email}</strong> for your approval
                  before any payment is requested.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
              <div>
                <span className="text-slate-500 block">Business / Item</span>
                <span className="font-semibold text-[#142B4A]">
                  {submittedBooking.businessName} · {submittedBooking.itemName}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Platforms</span>
                <span className="font-semibold text-[#142B4A]">
                  {submittedBooking.platforms.map((p) => AD_PLATFORM_META[p]?.shortLabel || p).join(', ')}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Preferred Ad Spend</span>
                <span className="font-semibold text-[#142B4A] tabular-nums">
                  ₦{submittedBooking.preferredDailyBudgetNgn.toLocaleString()}/day · {submittedBooking.preferredDurationDays} days
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={`/account?tab=ads&ref=${encodeURIComponent(submittedBooking.bookingReference)}`}
                className="px-5 py-2.5 rounded-lg bg-[#142B4A] text-white text-xs font-bold hover:opacity-95 whitespace-nowrap"
              >
                Track in My Advertisements
              </Link>
              <button
                type="button"
                onClick={resetForm}
                className="px-5 py-2.5 rounded-lg border border-slate-300 text-[#142B4A] text-xs font-semibold hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                Book Another Campaign
              </button>
            </div>
          </div>
        </section>
      )}

      {/* 1. HERO SECTION */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold text-[#C2590A] tracking-wide">
              Mega Store Advertising Agency · Managed Campaigns
            </p>
            <h1 className="font-heading font-extrabold text-[clamp(2.15rem,4vw,3.5rem)] leading-[1.08] tracking-tight text-[#142B4A] [text-wrap:balance]">
              Advertise your products where buyers already scroll
            </h1>
            <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-xl">
              Submit your product photos, videos, and target audience. Our team reviews your creative,
              sends a clear quotation separating our management fee from your actual ad spend, and
              launches every approved campaign directly on authorized Facebook, Instagram, TikTok, and
              WhatsApp ad accounts.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={scrollToBooking}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#F47B20] hover:bg-[#dc6a14] text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>Book an Ad Campaign</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/account?tab=ads"
                className="text-sm font-semibold text-[#142B4A] hover:underline whitespace-nowrap"
              >
                View My Advertisements
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-4 border-t border-slate-100 text-xs text-slate-600">
              {activePlatformKeys.map((platform) => (
                <span key={platform} className="inline-flex items-center gap-2 font-semibold whitespace-nowrap">
                  <PlatformIcon platform={platform} className="w-4 h-4" />
                  <span>{AD_PLATFORM_META[platform].shortLabel}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="w-full h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src={HERO_IMG}
                alt="Mega Store creative team directing social media product advertising shoots"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Full-width transparent rate strip directly beneath hero */}
        <div className="border-t border-slate-100 bg-[#F8FAFC]">
          <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <span className="text-xs text-slate-500 block">Platforms managed</span>
              <span className="text-lg font-heading font-bold text-[#142B4A] tabular-nums">
                4 Major Channels
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Billing structure</span>
              <span className="text-lg font-heading font-bold text-[#142B4A]">
                Fee &amp; Spend Separate
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Minimum duration</span>
              <span className="text-lg font-heading font-bold text-[#142B4A] tabular-nums">
                {pricing ? `${pricing.minCampaignDays} Days` : 'Admin-set'}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Campaign execution</span>
              <span className="text-lg font-heading font-bold text-[#142B4A]">
                Manually Managed
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. SUPPORTED PLATFORMS (LIVE ADMIN-SET FEES) */}
      <section className="max-w-7xl mx-auto px-4 py-14 space-y-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold text-slate-500">01. Managed Platforms &amp; Live Daily Fees</p>
          <h2 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-[#142B4A]">
            Platform management fees updated directly by admin
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            {pricing?.pricingNote ||
              'Management fees are separate from your actual social media ad spend. Every rate below updates live whenever the administrator adjusts pricing.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          {(['facebook', 'instagram', 'tiktok', 'whatsapp', 'multi_platform'] as AdPlatform[]).map(
            (platform) => {
              const meta = AD_PLATFORM_META[platform];
              const fee = pricing?.platformDailyFees?.[platform] ?? 0;
              return (
                <div
                  key={platform}
                  className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5">
                      <PlatformIcon platform={platform} className="w-5 h-5 shrink-0" />
                      <h3 className="text-sm font-bold text-[#142B4A]">{meta.label}</h3>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{meta.description}</p>
                  </div>
                  <div className="pt-3 border-t border-slate-100">
                    <span className="text-[11px] text-slate-500 block">Daily management fee</span>
                    <span className="text-base font-bold text-[#142B4A] tabular-nums">
                      {loadingCatalog ? 'Loading...' : fee > 0 ? `${formatNgnFee(fee)} / day` : 'Quoted on review'}
                    </span>
                  </div>
                </div>
              );
            }
          )}
        </div>
      </section>

      {/* 3. CAPABILITIES & VISUAL SHOWCASE */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-14 space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-slate-500">02. How Mega Store Manages Your Ads</p>
            <h2 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-[#142B4A]">
              Real human review, clear pricing, honest execution
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <article className="border border-slate-200 rounded-xl overflow-hidden bg-[#F8FAFC] flex flex-col">
              <div className="aspect-[4/3] bg-slate-200 overflow-hidden">
                <img
                  src={PLATFORM_IMG}
                  alt="Curating social media graphics and ad storyboards"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 space-y-2">
                <h3 className="text-base font-bold text-[#142B4A]">Creative &amp; Copy Review</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Upload photos, banners, or vertical videos. We check clarity, framing, and captions
                  before sending a final quote — requesting stronger assets if needed.
                </p>
              </div>
            </article>

            <article className="border border-slate-200 rounded-xl overflow-hidden bg-[#F8FAFC] flex flex-col">
              <div className="aspect-[4/3] bg-slate-200 overflow-hidden">
                <img
                  src={VIDEO_IMG}
                  alt="Video reel production for social media advertising"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 space-y-2">
                <h3 className="text-base font-bold text-[#142B4A]">Authorized Manual Launch</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  After you approve the quotation and payment is verified, we manually build and launch
                  your campaign inside our authorized ad accounts with live status tracking.
                </p>
              </div>
            </article>

            <article className="border border-slate-200 rounded-xl overflow-hidden bg-[#F8FAFC] flex flex-col">
              <div className="aspect-[4/3] bg-slate-200 overflow-hidden">
                <img
                  src={GROWTH_IMG}
                  alt="Strategist and business owner reviewing real campaign results"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 space-y-2">
                <h3 className="text-base font-bold text-[#142B4A]">Verified Performance Reports</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Every completed campaign receives actual metrics — impressions, reach, clicks,
                  messages, leads, and spend — labeled clearly as manual entry or platform import.
                </p>
              </div>
            </article>
          </div>

          {/* 5-step execution flow */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-6 border-t border-slate-100">
            {[
              { step: '01', title: 'Submit Brief & Media', desc: 'Choose your product, platform, audience, budget, and upload creatives.' },
              { step: '02', title: 'Admin Review', desc: 'We inspect your submission and polish captions or request updated media.' },
              { step: '03', title: 'Itemized Quotation', desc: 'Receive separate pricing for management fee, ad spend, and duration.' },
              { step: '04', title: 'Approve & Pay', desc: 'Confirm the quote and complete server-verified payment.' },
              { step: '05', title: 'Manual Launch & Report', desc: 'We launch your ad, update progress, and upload real results.' },
            ].map((item) => (
              <div key={item.step} className="space-y-1.5">
                <span className="text-xs font-mono font-semibold text-[#C2590A] tabular-nums">
                  {item.step}
                </span>
                <h4 className="text-sm font-bold text-[#142B4A]">{item.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. ADVERTISING PACKAGES (LIVE ADMIN-CONTROLLED) */}
      <section className="max-w-7xl mx-auto px-4 py-14 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-slate-500">03. Campaign Packages</p>
            <h2 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-[#142B4A]">
              Choose a starting package or customize your booking
            </h2>
          </div>
          {pricing?.discountEnabled && pricing.discountPercent > 0 && (
            <p className="text-xs font-semibold text-emerald-700">
              {pricing.discountLabel || 'Active discount'} · {pricing.discountPercent}% off management fees
            </p>
          )}
        </div>

        {loadingCatalog ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : packages.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600">
            No preset packages are currently active. Submit a custom campaign booking below and our
            team will prepare a tailored quotation.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className={`bg-white rounded-xl p-6 flex flex-col justify-between gap-6 ${
                  pkg.isFeatured
                    ? 'border-2 border-[#142B4A]'
                    : 'border border-slate-200'
                }`}
              >
                <div className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-500">
                      {pkg.isFeatured ? 'Most Selected · ' : ''}
                      {pkg.tagline}
                    </p>
                    <h3 className="text-lg font-heading font-bold text-[#142B4A]">{pkg.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{pkg.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    {pkg.platforms
                      .filter((p) => p !== 'multi_platform')
                      .slice(0, 4)
                      .map((p) => (
                        <span key={p} className="inline-flex items-center gap-1 font-medium">
                          <PlatformIcon platform={p} className="w-3.5 h-3.5" />
                          <span>{AD_PLATFORM_META[p]?.shortLabel || p}</span>
                        </span>
                      ))}
                  </div>

                  <div className="py-3 border-y border-slate-100 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Daily management fee</span>
                      <span className="font-bold text-[#142B4A] tabular-nums">
                        {pkg.dailyManagementFeeNgn > 0
                          ? `₦${pkg.dailyManagementFeeNgn.toLocaleString()}/day`
                          : 'Quoted on review'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Suggested ad spend</span>
                      <span className="font-semibold text-slate-700 tabular-nums">
                        {pkg.suggestedDailyAdSpendNgn > 0
                          ? `₦${pkg.suggestedDailyAdSpendNgn.toLocaleString()}/day`
                          : 'Flexible'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">Minimum duration</span>
                      <span className="font-semibold text-slate-700 tabular-nums">
                        {pkg.minDurationDays} days
                      </span>
                    </div>
                    {pkg.serviceChargeNgn > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">One-time setup charge</span>
                        <span className="font-semibold text-slate-700 tabular-nums">
                          ₦{pkg.serviceChargeNgn.toLocaleString()}
                        </span>
                      </div>
                    )}
                    {pkg.discountPercent > 0 && (
                      <div className="flex items-center justify-between gap-2 text-emerald-700">
                        <span>Package discount</span>
                        <span className="font-bold tabular-nums">{pkg.discountPercent}% off</span>
                      </div>
                    )}
                  </div>

                  <ul className="space-y-2 text-xs text-slate-700">
                    {pkg.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => applyPackage(pkg)}
                  className={`w-full py-2.5 px-4 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    pkg.isFeatured
                      ? 'bg-[#142B4A] hover:bg-[#1b3a63] text-white'
                      : 'border border-[#142B4A] text-[#142B4A] hover:bg-slate-50'
                  }`}
                >
                  Select Package
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. REAL VERIFIED CAMPAIGN RESULTS (NEVER FABRICATED) */}
      <section className="bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-12 space-y-6">
          <div className="max-w-2xl space-y-1.5">
            <p className="text-xs font-semibold text-slate-500">04. Published Campaign Results</p>
            <h2 className="text-2xl font-heading font-bold tracking-tight text-[#142B4A]">
              Real metrics only — zero simulated numbers
            </h2>
          </div>

          {showcasedReports.length === 0 ? (
            <div className="border border-slate-200 rounded-xl p-6 sm:p-8 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <h3 className="text-sm font-bold text-[#142B4A]">
                  Verified campaign highlights appear here once completed
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  We never publish estimated or placeholder performance numbers. Every result displayed
                  in this showcase comes directly from an admin-approved campaign report after a real
                  advertisement has finished running.
                </p>
              </div>
              <button
                type="button"
                onClick={scrollToBooking}
                className="px-4 py-2.5 rounded-lg bg-[#142B4A] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Start Your First Campaign
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {showcasedReports.map((rep) => (
                <div key={rep.id} className="border border-slate-200 rounded-xl p-5 bg-[#F8FAFC] space-y-4">
                  <div>
                    <p className="text-[11px] text-slate-500">
                      {rep.businessName} ·{' '}
                      {rep.dataSource === 'platform_import' ? 'Platform Import' : 'Manual Entry'} ·{' '}
                      {rep.durationDays} days
                    </p>
                    <h3 className="text-sm font-bold text-[#142B4A] mt-0.5">{rep.title}</h3>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs border-y border-slate-200 py-3">
                    <div>
                      <span className="text-slate-500 block">Impressions</span>
                      <span className="font-bold text-[#142B4A] tabular-nums">
                        {rep.impressions.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Reach</span>
                      <span className="font-bold text-[#142B4A] tabular-nums">
                        {rep.reach.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Clicks</span>
                      <span className="font-bold text-[#142B4A] tabular-nums">
                        {rep.clicks.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Messages</span>
                      <span className="font-bold text-[#142B4A] tabular-nums">
                        {rep.messagesReceived.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Leads</span>
                      <span className="font-bold text-[#142B4A] tabular-nums">
                        {rep.leadsGenerated.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Ad Spend</span>
                      <span className="font-bold text-[#142B4A] tabular-nums">
                        ₦{rep.amountSpentNgn.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  {rep.summaryNote && (
                    <p className="text-xs text-slate-600 leading-relaxed">{rep.summaryNote}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. CUSTOMER BOOKING & MEDIA UPLOAD FORM */}
      <section ref={bookingSectionRef} id="book-campaign" className="max-w-7xl mx-auto px-4 py-14">
        <div className="max-w-2xl space-y-2 mb-8">
          <p className="text-xs font-semibold text-slate-500">05. Book an Ad Campaign</p>
          <h2 className="text-2xl sm:text-3xl font-heading font-bold tracking-tight text-[#142B4A]">
            Submit your campaign brief &amp; advertising media
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Submitting this form sends your materials directly to our Ads Campaign Manager dashboard.
            You will not be charged until you review and approve our final quotation.
          </p>
        </div>

        <form onSubmit={handleSubmitBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Form Columns */}
          <div className="lg:col-span-8 space-y-8 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
            {/* A. Advertiser Details */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-[#142B4A]">1. Advertiser &amp; Business Details</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">
                    Customer / Contact Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">Business / Brand Name *</label>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Royal Gadget Hub"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@business.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">
                    WhatsApp / Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phoneWhatsapp}
                    onChange={(e) => setPhoneWhatsapp(e.target.value)}
                    placeholder="e.g. +234 801 234 5678"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* B. What Are You Advertising? */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-[#142B4A]">2. What Are You Advertising?</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {(Object.keys(AD_PROMOTION_TYPE_LABELS) as AdPromotionType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setPromotionType(type)}
                    className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      promotionType === type
                        ? 'border-[#142B4A] bg-[#142B4A]/5 text-[#142B4A] font-bold'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {AD_PROMOTION_TYPE_LABELS[type]}
                  </button>
                ))}
              </div>

              {promotionType === 'mega_store_product' && (
                <div className="text-xs">
                  <label className="font-semibold text-slate-700 block mb-1.5">
                    Select a Listed Mega Store Product
                  </label>
                  <select
                    value={megaProductId}
                    onChange={(e) => handleMegaProductSelect(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white focus:border-[#142B4A] focus:outline-none"
                  >
                    <option value="">Choose a product from Mega Store...</option>
                    {products.slice(0, 100).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} — ₦{Number(p.discount_price || p.price).toLocaleString()}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">
                    Product or Service Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="e.g. Samsung 55-inch Smart TV"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">
                    Product, Website, WhatsApp or Social Link
                  </label>
                  <input
                    type="text"
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://... or https://wa.me/234..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* C. Platform, Targeting & Budget */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-[#142B4A]">3. Platforms, Audience &amp; Budget</h3>
              </div>

              <div className="space-y-2 text-xs">
                <span className="font-semibold text-slate-700 block">
                  Select Advertising Platform(s) *
                </span>
                <div className="flex flex-wrap gap-2">
                  {(['facebook', 'instagram', 'tiktok', 'whatsapp', 'multi_platform'] as AdPlatform[]).map(
                    (platform) => {
                      const active = platforms.includes(platform);
                      return (
                        <button
                          key={platform}
                          type="button"
                          onClick={() => togglePlatform(platform)}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                            active
                              ? 'border-[#142B4A] bg-[#142B4A] text-white'
                              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <PlatformIcon platform={platform} className="w-3.5 h-3.5" />
                          <span>{AD_PLATFORM_META[platform].shortLabel}</span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">Campaign Objective *</label>
                  <select
                    value={objective}
                    onChange={(e) => setObjective(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 bg-white focus:border-[#142B4A] focus:outline-none"
                  >
                    {AD_OBJECTIVES.map((obj) => (
                      <option key={obj} value={obj}>
                        {obj}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">Target Location *</label>
                  <input
                    type="text"
                    required
                    value={targetLocation}
                    onChange={(e) => setTargetLocation(e.target.value)}
                    placeholder="e.g. Lagos, Abuja, Nationwide"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="font-semibold text-slate-700 block mb-1.5">Target Audience *</label>
                  <input
                    type="text"
                    required
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="e.g. Men & women ages 22–45 interested in electronics, home appliances, online shopping"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">
                    Preferred Duration (Days) *
                  </label>
                  <input
                    type="number"
                    min={pricing?.minCampaignDays || 1}
                    max={pricing?.maxCampaignDays || 90}
                    required
                    value={durationDays}
                    onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 tabular-nums focus:border-[#142B4A] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1.5">
                    Preferred Daily Ad Spend (₦) *
                  </label>
                  <input
                    type="number"
                    min={500}
                    step={500}
                    required
                    value={dailyBudgetNgn}
                    onChange={(e) => setDailyBudgetNgn(Math.max(0, Number(e.target.value)))}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 tabular-nums focus:border-[#142B4A] focus:outline-none"
                  />
                  {pricing && pricing.dailyBudgetOptions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {pricing.dailyBudgetOptions.map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setDailyBudgetNgn(opt)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold tabular-nums border cursor-pointer ${
                            dailyBudgetNgn === opt
                              ? 'border-[#142B4A] bg-[#142B4A] text-white'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          ₦{opt.toLocaleString()}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* D. Video & Image Upload */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#142B4A]">
                  4. Upload Promotional Videos, Photos &amp; Graphics
                </h3>
                <span className="text-[11px] text-slate-500 tabular-nums">
                  {uploadedMedia.length}/{AD_MEDIA_LIMITS.maxFiles} files
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  handleFilesSelected(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-[#F47B20] bg-orange-50/40'
                    : 'border-slate-300 bg-[#F8FAFC] hover:border-[#142B4A]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                  onChange={(e) => {
                    if (e.target.files) handleFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <Upload className="w-6 h-6 text-[#142B4A] mx-auto mb-2" />
                <p className="text-xs font-bold text-[#142B4A]">
                  Drag &amp; drop files here, or click to browse
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Images: JPG, PNG, WEBP, GIF (max 10 MB each) · Videos: MP4, WEBM, MOV (max 50 MB each)
                </p>
              </div>

              {/* Active upload progress queue */}
              {uploadQueue.length > 0 && (
                <div className="space-y-2">
                  {uploadQueue.map((q) => (
                    <div key={q.id} className="border border-slate-200 rounded-lg p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#142B4A] truncate">{q.fileName}</span>
                        {q.error ? (
                          <button
                            type="button"
                            onClick={() => setUploadQueue((prev) => prev.filter((item) => item.id !== q.id))}
                            className="text-rose-600 font-semibold whitespace-nowrap cursor-pointer"
                          >
                            Dismiss
                          </button>
                        ) : (
                          <span className="text-slate-500 tabular-nums">{q.progress}%</span>
                        )}
                      </div>
                      {q.error ? (
                        <p className="text-rose-600 flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{q.error}</span>
                        </p>
                      ) : (
                        <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#F47B20] transition-all"
                            style={{ width: `${q.progress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Uploaded Media Previews */}
              {uploadedMedia.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {uploadedMedia.map((media) => (
                    <div
                      key={media.localId}
                      className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col"
                    >
                      <div className="aspect-video bg-slate-900 relative flex items-center justify-center overflow-hidden">
                        {media.mediaKind === 'video' ? (
                          <video
                            src={media.publicUrl}
                            controls
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <img
                            src={media.publicUrl}
                            alt={media.fileName}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                      <div className="p-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#142B4A] truncate inline-flex items-center gap-1.5">
                            {media.mediaKind === 'video' ? (
                              <Film className="w-3.5 h-3.5 text-[#F47B20] shrink-0" />
                            ) : media.mediaKind === 'banner' ? (
                              <Layers className="w-3.5 h-3.5 text-[#142B4A] shrink-0" />
                            ) : (
                              <ImageIcon className="w-3.5 h-3.5 text-[#142B4A] shrink-0" />
                            )}
                            <span className="truncate">{media.fileName}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setUploadedMedia((prev) =>
                                prev.filter((item) => item.localId !== media.localId)
                              )
                            }
                            className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                            aria-label={`Remove ${media.fileName}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {media.mediaKind.toUpperCase()} · {formatBytes(media.sizeBytes)} ·{' '}
                          {media.storageProvider === 'supabase' ? 'Supabase Storage' : 'Mega Store Storage'}
                        </p>
                        {media.mediaKind !== 'video' && (
                          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={media.mediaKind === 'banner'}
                              onChange={(e) =>
                                setUploadedMedia((prev) =>
                                  prev.map((m) =>
                                    m.localId === media.localId
                                      ? { ...m, mediaKind: e.target.checked ? 'banner' : 'image' }
                                      : m
                                  )
                                )
                              }
                            />
                            <span>Mark as promotional banner / graphic</span>
                          </label>
                        )}
                        <input
                          type="text"
                          value={media.caption}
                          onChange={(e) =>
                            setUploadedMedia((prev) =>
                              prev.map((m) =>
                                m.localId === media.localId ? { ...m, caption: e.target.value } : m
                              )
                            )
                          }
                          placeholder="Optional caption for this asset..."
                          className="w-full px-2.5 py-1.5 rounded border border-slate-200 text-[11px] focus:border-[#142B4A] focus:outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* E. Description & Captions */}
            <div className="space-y-4 text-xs">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-sm font-bold text-[#142B4A]">5. Advertising Copy &amp; Instructions</h3>
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">
                  Advertising Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your offer, key selling points, price, or delivery promise..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">
                  Suggested Advertising Caption
                </label>
                <textarea
                  rows={2}
                  value={captionText}
                  onChange={(e) => setCaptionText(e.target.value)}
                  placeholder="Caption you'd like shown on Facebook, Instagram, or TikTok..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1.5">
                  Additional Instructions
                </label>
                <textarea
                  rows={2}
                  value={extraInstructions}
                  onChange={(e) => setExtraInstructions(e.target.value)}
                  placeholder="Preferred start date, call-to-action button, cities to exclude, etc."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:border-[#142B4A] focus:outline-none"
                />
              </div>
            </div>

            {formError && (
              <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-8 py-3.5 rounded-lg bg-[#F47B20] hover:bg-[#dc6a14] text-white text-sm font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting Booking...' : 'Submit Ad Campaign Booking'}
            </button>
          </div>

          {/* Right Sticky Cost Separation Summary */}
          <aside className="lg:col-span-4 lg:sticky lg:top-28 bg-white border border-slate-200 rounded-2xl p-6 space-y-5 text-xs">
            <div>
              <h3 className="text-sm font-bold text-[#142B4A]">Estimated Campaign Breakdown</h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Management fee and actual ad spend are itemized separately. Final price is confirmed
                by admin before payment.
              </p>
            </div>

            <div className="space-y-2.5 py-4 border-y border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Selected package</span>
                <span className="font-semibold text-[#142B4A] truncate max-w-[170px]">
                  {selectedPackage ? selectedPackage.name : 'Custom Booking'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Campaign duration</span>
                <span className="font-semibold text-[#142B4A] tabular-nums">
                  {estimateBreakdown.safeDays} days
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Daily ad spend</span>
                <span className="font-semibold text-[#142B4A] tabular-nums">
                  ₦{estimateBreakdown.safeDailySpend.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="text-slate-700 font-semibold">Total ad spend (estimate)</span>
                <span className="font-bold text-[#142B4A] tabular-nums">
                  ₦{estimateBreakdown.estimatedAdSpend.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-700 font-semibold">Management fee</span>
                <span className="font-bold text-[#142B4A] tabular-nums">
                  {estimateBreakdown.totalMgmtFee > 0
                    ? `₦${estimateBreakdown.totalMgmtFee.toLocaleString()}`
                    : 'Confirmed in quote'}
                </span>
              </div>
              {estimateBreakdown.serviceCharge > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-500">Service / setup charge</span>
                  <span className="font-semibold text-[#142B4A] tabular-nums">
                    ₦{estimateBreakdown.serviceCharge.toLocaleString()}
                  </span>
                </div>
              )}
              {estimateBreakdown.discountAmount > 0 && (
                <div className="flex items-center justify-between gap-2 text-emerald-700">
                  <span>Discount ({estimateBreakdown.discountPercent}%)</span>
                  <span className="font-bold tabular-nums">
                    −₦{estimateBreakdown.discountAmount.toLocaleString()}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold text-[#142B4A]">
                {estimateBreakdown.hasAdminConfiguredFee ? 'Estimated Total' : 'Estimated Ad Spend'}
              </span>
              <span className="text-xl font-heading font-extrabold text-[#142B4A] tabular-nums">
                ₦{estimateBreakdown.estimatedGrandTotal.toLocaleString()}
              </span>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              No payment is taken on submission. Once our team reviews your creative and sends your
              official quotation, you can approve and pay from{' '}
              <Link to="/account?tab=ads" className="text-[#142B4A] font-semibold underline">
                My Advertisements
              </Link>
              .
            </p>
          </aside>
        </form>
      </section>
    </div>
  );
}
