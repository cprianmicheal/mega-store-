import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sliders,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../store';
import type {
  AdBookingBundle,
  AdCampaignStatus,
  AdPackage,
  AdPayment,
  AdPlatform,
  AdPricingSettings,
  AdCampaignReport,
} from '../../types';
import {
  AD_ALL_STATUSES,
  AD_PLATFORM_META,
  AD_STATUS_META,
  PlatformIcon,
  formatBytes,
} from '../ads/SocialPlatformIcons';

interface AdminAdsProps {
  authToken?: string | null;
  canEditPricing?: boolean;
}

type ManagerSubTab = 'bookings' | 'pricing' | 'packages' | 'payments' | 'reports';

export function AdminAdsCampaignManager({ authToken, canEditPricing = true }: AdminAdsProps) {
  const { adminToken, staffToken, addToast } = useStore();
  const effectiveToken = authToken || adminToken || staffToken || '';

  const [subTab, setSubTab] = useState<ManagerSubTab>('bookings');
  const [loading, setLoading] = useState(true);
  const [bookings, setBookings] = useState<AdBookingBundle[]>([]);
  const [pricing, setPricing] = useState<AdPricingSettings | null>(null);
  const [packages, setPackages] = useState<AdPackage[]>([]);
  const [payments, setPayments] = useState<AdPayment[]>([]);
  const [reports, setReports] = useState<AdCampaignReport[]>([]);

  // Bookings filter/search
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  // Selected booking edit forms
  const [captionDraft, setCaptionDraft] = useState('');
  const [adminNotesDraft, setAdminNotesDraft] = useState('');
  const [revisionNote, setRevisionNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');

  // Quote builder
  const [qDailyMgmtFee, setQDailyMgmtFee] = useState(0);
  const [qDailyAdBudget, setQDailyAdBudget] = useState(5000);
  const [qDurationDays, setQDurationDays] = useState(7);
  const [qExtraCharge, setQExtraCharge] = useState(0);
  const [qExtraNote, setQExtraNote] = useState('');
  const [qDiscount, setQDiscount] = useState(0);
  const [qDiscountNote, setQDiscountNote] = useState('');
  const [qAdminNote, setQAdminNote] = useState('');

  // Manual payment confirmation
  const [confirmPayRef, setConfirmPayRef] = useState('');
  const [confirmPayAmount, setConfirmPayAmount] = useState(0);

  // Manual campaign execution
  const [cStatus, setCStatus] = useState<'ready_to_launch' | 'campaign_running' | 'paused' | 'completed' | 'rejected'>('ready_to_launch');
  const [cAccountLabel, setCAccountLabel] = useState('');
  const [cExternalRef, setCExternalRef] = useState('');
  const [cStartDate, setCStartDate] = useState('');
  const [cEndDate, setCEndDate] = useState('');
  const [cActualDailyBudget, setCActualDailyBudget] = useState(0);
  const [cProgressNotes, setCProgressNotes] = useState('');

  // Report creator
  const [rTitle, setRTitle] = useState('');
  const [rSource, setRSource] = useState<'manual_entry' | 'platform_import'>('manual_entry');
  const [rImpressions, setRImpressions] = useState(0);
  const [rReach, setRReach] = useState(0);
  const [rClicks, setRClicks] = useState(0);
  const [rLinkVisits, setRLinkVisits] = useState(0);
  const [rMessages, setRMessages] = useState(0);
  const [rLeads, setRLeads] = useState(0);
  const [rSpent, setRSpent] = useState(0);
  const [rDuration, setRDuration] = useState(7);
  const [rSummary, setRSummary] = useState('');
  const [rPublicShowcase, setRPublicShowcase] = useState(false);

  // Pricing form
  const [budgetOptionsText, setBudgetOptionsText] = useState('3000, 5000, 10000, 20000, 50000');

  // Package creator form
  const [pkgName, setPkgName] = useState('');
  const [pkgTagline, setPkgTagline] = useState('');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgPlatforms, setPkgPlatforms] = useState<AdPlatform[]>(['facebook', 'instagram']);
  const [pkgDailyFee, setPkgDailyFee] = useState(0);
  const [pkgSuggestedSpend, setPkgSuggestedSpend] = useState(5000);
  const [pkgMinDays, setPkgMinDays] = useState(5);
  const [pkgServiceCharge, setPkgServiceCharge] = useState(0);
  const [pkgDiscount, setPkgDiscount] = useState(0);
  const [pkgFeaturesText, setPkgFeaturesText] = useState('');
  const [pkgFeatured, setPkgFeatured] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!effectiveToken) return;
    setLoading(true);
    try {
      const resp = await fetch('/api/admin/ads/overview', {
        headers: { Authorization: `Bearer ${effectiveToken}` },
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setBookings(data.bookings || []);
        setPricing(data.pricing);
        if (data.pricing?.dailyBudgetOptions) {
          setBudgetOptionsText(data.pricing.dailyBudgetOptions.join(', '));
        }
        setPackages(data.packages || []);
        setPayments(data.payments || []);
        setReports(data.reports || []);
      } else {
        addToast(data.error || 'Could not load Ads Campaign Manager.', 'error');
      }
    } catch {
      addToast('Network error loading advertising dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [effectiveToken, addToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const selectedBooking = useMemo(
    () => bookings.find((b) => b.id === selectedId) || null,
    [bookings, selectedId]
  );

  // Sync drawer draft inputs when selecting a booking
  useEffect(() => {
    if (!selectedBooking) return;
    setCaptionDraft(selectedBooking.captionText || '');
    setAdminNotesDraft(selectedBooking.adminNotes || '');
    setRevisionNote(selectedBooking.mediaRevisionNote || '');
    setRejectionReason(selectedBooking.rejectionReason || '');

    const suggestedDailyFee = pricing
      ? selectedBooking.platforms.includes('multi_platform') &&
        pricing.platformDailyFees.multi_platform > 0
        ? pricing.platformDailyFees.multi_platform
        : selectedBooking.platforms.reduce(
            (sum, p) => sum + Number(pricing.platformDailyFees[p] || 0),
            0
          )
      : 0;

    setQDailyMgmtFee(suggestedDailyFee);
    setQDailyAdBudget(selectedBooking.preferredDailyBudgetNgn || 5000);
    setQDurationDays(selectedBooking.preferredDurationDays || 7);
    setQExtraCharge(pricing?.defaultServiceChargeNgn || 0);
    setQDiscount(0);
    setConfirmPayAmount(selectedBooking.quotes[0]?.totalAmountNgn || 0);
    setConfirmPayRef('');

    setCStatus(selectedBooking.campaign?.status || 'ready_to_launch');
    setCAccountLabel(selectedBooking.campaign?.adAccountLabel || '');
    setCExternalRef(selectedBooking.campaign?.externalCampaignRef || '');
    setCStartDate(selectedBooking.campaign?.startDate || '');
    setCEndDate(selectedBooking.campaign?.endDate || '');
    setCActualDailyBudget(
      selectedBooking.campaign?.actualDailyBudgetNgn || selectedBooking.preferredDailyBudgetNgn || 0
    );
    setCProgressNotes(selectedBooking.campaign?.progressNotes || '');

    setRTitle(`Performance Report — ${selectedBooking.itemName}`);
    setRDuration(selectedBooking.preferredDurationDays || 7);
    setRSpent(selectedBooking.quotes[0]?.totalAdSpendNgn || selectedBooking.estimatedTotalBudgetNgn || 0);
  }, [selectedBooking, pricing]);

  const replaceBookingInState = (updated: AdBookingBundle) => {
    setBookings((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
  };

  const handleUpdateBooking = async (patch: Record<string, unknown>, successMsg: string) => {
    if (!selectedBooking) return;
    const resp = await fetch(`/api/admin/ads/bookings/${selectedBooking.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveToken}`,
      },
      body: JSON.stringify(patch),
    });
    const data = await resp.json();
    if (resp.ok && data.success) {
      replaceBookingInState(data.booking);
      addToast(successMsg, 'success');
    } else {
      addToast(data.error || 'Update failed.', 'error');
    }
  };

  const handleSendQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooking) return;
    const resp = await fetch(`/api/admin/ads/bookings/${selectedBooking.id}/quote`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveToken}`,
      },
      body: JSON.stringify({
        dailyManagementFeeNgn: Number(qDailyMgmtFee),
        dailyAdBudgetNgn: Number(qDailyAdBudget),
        durationDays: Number(qDurationDays),
        additionalChargesNgn: Number(qExtraCharge),
        additionalChargesNote: qExtraNote,
        discountAmountNgn: Number(qDiscount),
        discountNote: qDiscountNote,
        adminNote: qAdminNote,
      }),
    });
    const data = await resp.json();
    if (resp.ok && data.success) {
      replaceBookingInState(data.booking);
      addToast(`Quotation ${data.quote.quoteNumber} sent to customer.`, 'success');
    } else {
      addToast(data.error || 'Could not send quotation.', 'error');
    }
  };

  const handleConfirmPayment = async () => {
    if (!selectedBooking) return;
    const resp = await fetch(`/api/admin/ads/payments/${selectedBooking.id}/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveToken}`,
      },
      body: JSON.stringify({
        reference: confirmPayRef.trim() || undefined,
        amountNgn: Number(confirmPayAmount),
        quoteId: selectedBooking.quotes[0]?.id,
      }),
    });
    const data = await resp.json();
    if (resp.ok && data.success) {
      replaceBookingInState(data.booking);
      addToast('Payment confirmed. Campaign moved to Approved / Ready to Launch.', 'success');
      loadOverview();
    } else {
      addToast(data.error || 'Payment confirmation failed.', 'error');
    }
  };

  const handleSaveCampaignExecution = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooking) return;
    const resp = await fetch(`/api/admin/ads/bookings/${selectedBooking.id}/campaign`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveToken}`,
      },
      body: JSON.stringify({
        status: cStatus,
        adAccountLabel: cAccountLabel,
        externalCampaignRef: cExternalRef,
        startDate: cStartDate,
        endDate: cEndDate,
        actualDailyBudgetNgn: Number(cActualDailyBudget),
        progressNotes: cProgressNotes,
      }),
    });
    const data = await resp.json();
    if (resp.ok && data.success) {
      replaceBookingInState(data.booking);
      addToast('Campaign execution record saved & customer notified.', 'success');
    } else {
      addToast(data.error || 'Could not update campaign.', 'error');
    }
  };

  const handleUploadReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBooking) return;
    const resp = await fetch(`/api/admin/ads/bookings/${selectedBooking.id}/reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveToken}`,
      },
      body: JSON.stringify({
        title: rTitle.trim(),
        dataSource: rSource,
        impressions: Number(rImpressions),
        reach: Number(rReach),
        clicks: Number(rClicks),
        linkVisits: Number(rLinkVisits),
        messagesReceived: Number(rMessages),
        leadsGenerated: Number(rLeads),
        amountSpentNgn: Number(rSpent),
        durationDays: Number(rDuration),
        summaryNote: rSummary.trim(),
        isPublicShowcase: rPublicShowcase,
      }),
    });
    const data = await resp.json();
    if (resp.ok && data.success) {
      replaceBookingInState(data.booking);
      setReports((prev) => [data.report, ...prev]);
      addToast('Performance report uploaded & customer notified.', 'success');
    } else {
      addToast(data.error || 'Could not upload report.', 'error');
    }
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pricing) return;
    const dailyBudgetOptions = budgetOptionsText
      .split(',')
      .map((s) => Math.round(Number(s.trim())))
      .filter((n) => Number.isFinite(n) && n > 0);

    const resp = await fetch('/api/admin/ads/pricing', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveToken}`,
      },
      body: JSON.stringify({
        ...pricing,
        dailyBudgetOptions,
      }),
    });
    const data = await resp.json();
    if (resp.ok && data.success) {
      setPricing(data.pricing);
      addToast('Advertising pricing saved — live immediately on /advertise.', 'success');
    } else {
      addToast(data.error || 'Could not save pricing.', 'error');
    }
  };

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim()) return;
    const resp = await fetch('/api/admin/ads/packages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveToken}`,
      },
      body: JSON.stringify({
        name: pkgName.trim(),
        tagline: pkgTagline.trim(),
        description: pkgDesc.trim(),
        platforms: pkgPlatforms,
        dailyManagementFeeNgn: Number(pkgDailyFee),
        suggestedDailyAdSpendNgn: Number(pkgSuggestedSpend),
        minDurationDays: Number(pkgMinDays),
        serviceChargeNgn: Number(pkgServiceCharge),
        discountPercent: Number(pkgDiscount),
        features: pkgFeaturesText
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        isFeatured: pkgFeatured,
        isActive: true,
      }),
    });
    const data = await resp.json();
    if (resp.ok && data.success) {
      setPackages((prev) => [...prev, data.package]);
      setPkgName('');
      setPkgTagline('');
      setPkgDesc('');
      setPkgFeaturesText('');
      addToast('Package created and published to /advertise.', 'success');
    } else {
      addToast(data.error || 'Failed to create package.', 'error');
    }
  };

  const handleTogglePackage = async (pkg: AdPackage) => {
    const resp = await fetch(`/api/admin/ads/packages/${pkg.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${effectiveToken}`,
      },
      body: JSON.stringify({ isActive: !pkg.isActive }),
    });
    const data = await resp.json();
    if (resp.ok && data.success) {
      setPackages((prev) => prev.map((p) => (p.id === pkg.id ? data.package : p)));
      addToast(`${pkg.name} ${data.package.isActive ? 'activated' : 'deactivated'}.`, 'success');
    }
  };

  const handleDeletePackage = async (pkg: AdPackage) => {
    const resp = await fetch(`/api/admin/ads/packages/${pkg.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${effectiveToken}` },
    });
    if (resp.ok) {
      setPackages((prev) => prev.filter((p) => p.id !== pkg.id));
      addToast(`Deleted package "${pkg.name}".`, 'info');
    }
  };

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.bookingReference.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.businessName.toLowerCase().includes(q) ||
        b.itemName.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q)
      );
    });
  }, [bookings, statusFilter, searchQuery]);

  const quotePreviewTotal = Math.max(
    0,
    Number(qDailyMgmtFee) * Number(qDurationDays) +
      Number(qDailyAdBudget) * Number(qDurationDays) +
      Number(qExtraCharge) -
      Number(qDiscount)
  );

  const kpis = useMemo(() => {
    const totalRevenue = payments
      .filter((p) => p.status === 'verified')
      .reduce((sum, p) => sum + Number(p.amountNgn || 0), 0);
    return {
      totalBookings: bookings.length,
      newCount: bookings.filter((b) => b.status === 'new_booking' || b.status === 'under_review').length,
      runningCount: bookings.filter((b) => b.status === 'campaign_running').length,
      verifiedRevenue: totalRevenue,
    };
  }, [bookings, payments]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-heading font-extrabold text-[#142B4A]">
            Ads Campaign Manager
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Review submitted advertising creatives, control pricing &amp; packages, send itemized quotations, verify payments, manually launch campaigns, and publish real performance reports.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#142B4A] hover:bg-slate-50 inline-flex items-center gap-1.5 self-start cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Data</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-500 block">Total bookings</span>
          <span className="text-2xl font-extrabold text-[#142B4A] tabular-nums">
            {kpis.totalBookings}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-500 block">Pending review</span>
          <span className="text-2xl font-extrabold text-[#C2590A] tabular-nums">
            {kpis.newCount}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-500 block">Running campaigns</span>
          <span className="text-2xl font-extrabold text-emerald-700 tabular-nums">
            {kpis.runningCount}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-xs text-slate-500 block">Verified ad revenue</span>
          <span className="text-2xl font-extrabold text-[#142B4A] tabular-nums">
            ₦{kpis.verifiedRevenue.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl w-fit">
        {(
          [
            { id: 'bookings', label: `Campaign Bookings (${bookings.length})` },
            { id: 'pricing', label: 'Pricing Management', adminOnly: true },
            { id: 'packages', label: `Packages (${packages.length})`, adminOnly: true },
            { id: 'payments', label: `Payments (${payments.length})` },
            { id: 'reports', label: `Reports (${reports.length})` },
          ] as Array<{ id: ManagerSubTab; label: string; adminOnly?: boolean }>
        )
          .filter((t) => !t.adminOnly || canEditPricing)
          .map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                subTab === tab.id
                  ? 'bg-white text-[#142B4A] shadow-xs font-bold'
                  : 'text-slate-600 hover:text-[#142B4A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
      </div>

      {/* SUB-TAB 1: CAMPAIGN BOOKINGS */}
      {subTab === 'bookings' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center border border-slate-300 rounded-lg px-3 py-2 bg-white flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search customer, business, ref, or product..."
                className="w-full text-xs focus:outline-none"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold bg-white"
            >
              <option value="all">All Statuses</option>
              {AD_ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {AD_STATUS_META[st].label}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-xs text-slate-500">
              Loading bookings...
            </div>
          ) : filteredBookings.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-xs text-slate-500 text-center">
              No advertising bookings match this filter yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              {/* Bookings List */}
              <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                {filteredBookings.map((b) => {
                  const active = selectedBooking?.id === b.id;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedId(b.id)}
                      className={`w-full text-left p-4 space-y-1.5 transition-colors cursor-pointer ${
                        active ? 'bg-[#142B4A]/5' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-semibold text-[#142B4A]">
                          {b.bookingReference}
                        </span>
                        <span className={`font-bold ${AD_STATUS_META[b.status]?.textClass || ''}`}>
                          {AD_STATUS_META[b.status]?.label || b.status}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#142B4A] truncate">{b.businessName}</div>
                      <div className="text-xs text-slate-600 truncate">{b.itemName}</div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 pt-1">
                        <span>{b.customerName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          ₦{b.preferredDailyBudgetNgn.toLocaleString()}/d × {b.preferredDurationDays}d
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{b.paymentStatus.replace('_', ' ')}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Detail / Control Workspace */}
              <div className="xl:col-span-7">
                {!selectedBooking ? (
                  <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
                    Select any booking on the left to review creatives, price the campaign, confirm payment, launch manually, or upload a report.
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Summary & Review Card */}
                    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                        <div>
                          <p className="font-mono text-[11px] text-slate-500">
                            {selectedBooking.bookingReference} · {new Date(selectedBooking.createdAt).toLocaleString()}
                          </p>
                          <h3 className="text-base font-bold text-[#142B4A]">
                            {selectedBooking.businessName} — {selectedBooking.itemName}
                          </h3>
                          <p className="text-slate-600 mt-0.5">
                            {selectedBooking.customerName} · {selectedBooking.email} · {selectedBooking.phoneWhatsapp}
                          </p>
                        </div>
                        <select
                          value={selectedBooking.status}
                          onChange={(e) =>
                            handleUpdateBooking(
                              { status: e.target.value as AdCampaignStatus },
                              'Campaign status updated & customer notified.'
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-[#142B4A]"
                        >
                          {AD_ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {AD_STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <span className="text-slate-500 block">Platforms</span>
                          <div className="flex flex-wrap gap-2 mt-0.5">
                            {selectedBooking.platforms.map((p) => (
                              <span key={p} className="inline-flex items-center gap-1 font-semibold text-[#142B4A]">
                                <PlatformIcon platform={p} className="w-3.5 h-3.5" />
                                {AD_PLATFORM_META[p]?.shortLabel || p}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Objective</span>
                          <span className="font-semibold text-[#142B4A]">{selectedBooking.objective}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Target Audience</span>
                          <span className="text-slate-700">{selectedBooking.targetAudience}</span>
                        </div>
                        <div>
                          <span className="text-slate-500 block">Location</span>
                          <span className="font-semibold text-[#142B4A]">{selectedBooking.targetLocation}</span>
                        </div>
                        {selectedBooking.targetUrl && (
                          <div className="sm:col-span-2">
                            <span className="text-slate-500 block">Submitted Destination Link</span>
                            <a
                              href={selectedBooking.targetUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#142B4A] font-semibold hover:underline inline-flex items-center gap-1 break-all"
                            >
                              {selectedBooking.targetUrl}
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          </div>
                        )}
                      </div>

                      {/* Media Gallery Preview */}
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        <span className="font-bold text-[#142B4A] block">
                          Submitted Media ({selectedBooking.media.length})
                        </span>
                        {selectedBooking.media.length === 0 ? (
                          <p className="text-slate-500">No media files attached.</p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {selectedBooking.media.map((m) => (
                              <div key={m.id} className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                                <div className="aspect-video bg-slate-900 flex items-center justify-center">
                                  {m.mediaKind === 'video' ? (
                                    <video src={m.publicUrl} controls className="w-full h-full object-contain" />
                                  ) : (
                                    <img
                                      src={m.publicUrl}
                                      alt={m.fileName}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  )}
                                </div>
                                <div className="p-2 text-[11px] text-slate-600 flex items-center justify-between gap-2">
                                  <span className="truncate font-semibold text-[#142B4A]">{m.fileName}</span>
                                  <span className="shrink-0 tabular-nums">{formatBytes(m.sizeBytes)}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Edit Caption & Admin Notes */}
                      <div className="space-y-3 pt-2 border-t border-slate-100">
                        <div>
                          <label className="font-semibold text-slate-700 block mb-1">
                            Advertising Caption (Editable by Admin)
                          </label>
                          <textarea
                            rows={2}
                            value={captionDraft}
                            onChange={(e) => setCaptionDraft(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-slate-700 block mb-1">
                            Internal Admin Notes
                          </label>
                          <textarea
                            rows={2}
                            value={adminNotesDraft}
                            onChange={(e) => setAdminNotesDraft(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateBooking(
                              { captionText: captionDraft, adminNotes: adminNotesDraft },
                              'Caption and admin notes saved.'
                            )
                          }
                          className="px-4 py-2 rounded-lg bg-[#142B4A] text-white font-bold cursor-pointer"
                        >
                          Save Review Notes
                        </button>
                      </div>

                      {/* Request Revised Media / Reject */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                        <div className="space-y-2">
                          <label className="font-semibold text-slate-700 block">
                            Request Better Images / Video
                          </label>
                          <input
                            type="text"
                            value={revisionNote}
                            onChange={(e) => setRevisionNote(e.target.value)}
                            placeholder="Explain what needs improvement..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-300"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateBooking(
                                { mediaRevisionRequested: true, mediaRevisionNote: revisionNote },
                                'Media revision requested & customer notified.'
                              )
                            }
                            className="px-3 py-1.5 rounded-lg border border-amber-400 text-amber-800 font-semibold hover:bg-amber-50 cursor-pointer"
                          >
                            Send Media Request
                          </button>
                        </div>
                        <div className="space-y-2">
                          <label className="font-semibold text-slate-700 block">Reject Submission</label>
                          <input
                            type="text"
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            placeholder="Reason for rejection..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-300"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateBooking(
                                { status: 'rejected', rejectionReason },
                                'Submission rejected & customer notified.'
                              )
                            }
                            className="px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 font-semibold hover:bg-rose-50 cursor-pointer"
                          >
                            Reject Booking
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Quotation Builder (Super Admin) */}
                    {canEditPricing && (
                      <form
                        onSubmit={handleSendQuote}
                        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                          <h4 className="font-bold text-sm text-[#142B4A]">
                            Itemized Quotation Builder
                          </h4>
                          <span className="font-extrabold text-base text-[#142B4A] tabular-nums">
                            Total: ₦{quotePreviewTotal.toLocaleString()}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">
                              Daily Mgmt Fee (₦)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={qDailyMgmtFee}
                              onChange={(e) => setQDailyMgmtFee(Number(e.target.value))}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">
                              Daily Ad Budget (₦)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={qDailyAdBudget}
                              onChange={(e) => setQDailyAdBudget(Number(e.target.value))}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">
                              Campaign Days
                            </label>
                            <input
                              type="number"
                              min={1}
                              value={qDurationDays}
                              onChange={(e) => setQDurationDays(Number(e.target.value))}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">
                              Extra Service Charge (₦)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={qExtraCharge}
                              onChange={(e) => setQExtraCharge(Number(e.target.value))}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">
                              Discount (₦)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={qDiscount}
                              onChange={(e) => setQDiscount(Number(e.target.value))}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="font-semibold text-slate-700 block mb-1">
                              Extra Charge Label
                            </label>
                            <input
                              type="text"
                              value={qExtraNote}
                              onChange={(e) => setQExtraNote(e.target.value)}
                              placeholder="e.g. Graphic resize"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300"
                            />
                          </div>
                        </div>
                        <input
                          type="text"
                          value={qAdminNote}
                          onChange={(e) => setQAdminNote(e.target.value)}
                          placeholder="Message to customer with this quotation..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-300"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                          <span className="tabular-nums">
                            Mgmt: ₦{(qDailyMgmtFee * qDurationDays).toLocaleString()} · Ad Spend: ₦
                            {(qDailyAdBudget * qDurationDays).toLocaleString()}
                          </span>
                          <button
                            type="submit"
                            className="px-4 py-2 rounded-lg bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold text-xs cursor-pointer"
                          >
                            Send Quotation to Customer
                          </button>
                        </div>

                        {/* Admin Manual Payment Confirmation */}
                        <div className="pt-4 border-t border-slate-100 space-y-2">
                          <h5 className="font-bold text-[#142B4A] flex items-center gap-1.5">
                            <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Confirm Verified Payment (Bank Transfer / Settlement)</span>
                          </h5>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={confirmPayRef}
                              onChange={(e) => setConfirmPayRef(e.target.value)}
                              placeholder="Transfer reference"
                              className="px-3 py-2 rounded-lg border border-slate-300 font-mono"
                            />
                            <input
                              type="number"
                              min={0}
                              value={confirmPayAmount}
                              onChange={(e) => setConfirmPayAmount(Number(e.target.value))}
                              placeholder="Amount NGN"
                              className="px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={handleConfirmPayment}
                              className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                            >
                              Mark Payment Verified
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {/* Manual Campaign Launch & Execution */}
                    <form
                      onSubmit={handleSaveCampaignExecution}
                      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs"
                    >
                      <h4 className="font-bold text-sm text-[#142B4A] border-b border-slate-100 pb-2">
                        Manual Campaign Launch &amp; Progress Control
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="font-semibold text-slate-700 block mb-1">Execution Status</label>
                          <select
                            value={cStatus}
                            onChange={(e) => setCStatus(e.target.value as any)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                          >
                            <option value="ready_to_launch">Ready to Launch</option>
                            <option value="campaign_running">Campaign Running</option>
                            <option value="paused">Paused</option>
                            <option value="completed">Completed</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        </div>
                        <div>
                          <label className="font-semibold text-slate-700 block mb-1">Ad Account Used</label>
                          <input
                            type="text"
                            value={cAccountLabel}
                            onChange={(e) => setCAccountLabel(e.target.value)}
                            placeholder="e.g. Mega Store Meta Business #1"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-slate-700 block mb-1">Platform Campaign ID / Ref</label>
                          <input
                            type="text"
                            value={cExternalRef}
                            onChange={(e) => setCExternalRef(e.target.value)}
                            placeholder="e.g. FB-CAMP-99382"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-slate-700 block mb-1">Actual Daily Budget (₦)</label>
                          <input
                            type="number"
                            min={0}
                            value={cActualDailyBudget}
                            onChange={(e) => setCActualDailyBudget(Number(e.target.value))}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-slate-700 block mb-1">Start Date</label>
                          <input
                            type="date"
                            value={cStartDate}
                            onChange={(e) => setCStartDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-slate-700 block mb-1">End Date</label>
                          <input
                            type="date"
                            value={cEndDate}
                            onChange={(e) => setCEndDate(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300"
                          />
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={cProgressNotes}
                        onChange={(e) => setCProgressNotes(e.target.value)}
                        placeholder="Progress update shared with customer..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-[#142B4A] text-white font-bold cursor-pointer"
                      >
                        Update Campaign Execution
                      </button>
                    </form>

                    {/* Real Performance Report Upload */}
                    <form
                      onSubmit={handleUploadReport}
                      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <h4 className="font-bold text-sm text-[#142B4A] flex items-center gap-1.5">
                          <BarChart3 className="w-4 h-4 text-[#F47B20]" />
                          <span>Upload Real Campaign Performance Report</span>
                        </h4>
                        <select
                          value={rSource}
                          onChange={(e) => setRSource(e.target.value as any)}
                          className="px-2.5 py-1 rounded border border-slate-300 bg-white font-semibold"
                        >
                          <option value="manual_entry">Manual Entry</option>
                          <option value="platform_import">Platform Import</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        required
                        value={rTitle}
                        onChange={(e) => setRTitle(e.target.value)}
                        placeholder="Report title"
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
                      />
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="text-slate-600 block mb-1">Impressions</label>
                          <input type="number" min={0} value={rImpressions} onChange={(e) => setRImpressions(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
                        </div>
                        <div>
                          <label className="text-slate-600 block mb-1">Reach</label>
                          <input type="number" min={0} value={rReach} onChange={(e) => setRReach(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
                        </div>
                        <div>
                          <label className="text-slate-600 block mb-1">Clicks</label>
                          <input type="number" min={0} value={rClicks} onChange={(e) => setRClicks(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
                        </div>
                        <div>
                          <label className="text-slate-600 block mb-1">Link Visits</label>
                          <input type="number" min={0} value={rLinkVisits} onChange={(e) => setRLinkVisits(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
                        </div>
                        <div>
                          <label className="text-slate-600 block mb-1">Messages</label>
                          <input type="number" min={0} value={rMessages} onChange={(e) => setRMessages(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
                        </div>
                        <div>
                          <label className="text-slate-600 block mb-1">Leads</label>
                          <input type="number" min={0} value={rLeads} onChange={(e) => setRLeads(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
                        </div>
                        <div>
                          <label className="text-slate-600 block mb-1">Amount Spent (₦)</label>
                          <input type="number" min={0} value={rSpent} onChange={(e) => setRSpent(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
                        </div>
                        <div>
                          <label className="text-slate-600 block mb-1">Duration (Days)</label>
                          <input type="number" min={0} value={rDuration} onChange={(e) => setRDuration(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
                        </div>
                      </div>
                      <textarea
                        rows={2}
                        value={rSummary}
                        onChange={(e) => setRSummary(e.target.value)}
                        placeholder="Real insights & summary notes..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-300"
                      />
                      <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rPublicShowcase}
                          onChange={(e) => setRPublicShowcase(e.target.checked)}
                        />
                        <span>Publish as verified real campaign highlight on /advertise</span>
                      </label>
                      <div>
                        <button
                          type="submit"
                          className="px-4 py-2 rounded-lg bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold cursor-pointer"
                        >
                          Upload Report to Customer Dashboard
                        </button>
                      </div>
                    </form>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: PRICING MANAGEMENT */}
      {subTab === 'pricing' && canEditPricing && pricing && (
        <form
          onSubmit={handleSavePricing}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 text-xs max-w-4xl"
        >
          <div>
            <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#F47B20]" />
              <span>Admin Advertising Pricing Controls</span>
            </h3>
            <p className="text-slate-500 mt-1">
              Set your daily management fees per platform (separate from actual ad spend). Changes reflect immediately on /advertise.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(['facebook', 'instagram', 'tiktok', 'whatsapp', 'multi_platform'] as AdPlatform[]).map((p) => (
              <div key={p}>
                <label className="font-semibold text-slate-700 flex items-center gap-1.5 mb-1.5">
                  <PlatformIcon platform={p} className="w-4 h-4" />
                  <span>{AD_PLATFORM_META[p].label} (₦/day)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={pricing.platformDailyFees[p] ?? 0}
                  onChange={(e) =>
                    setPricing({
                      ...pricing,
                      platformDailyFees: {
                        ...pricing.platformDailyFees,
                        [p]: Math.max(0, Number(e.target.value)),
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums font-semibold"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
            <div>
              <label className="font-semibold text-slate-700 block mb-1.5">Min Campaign Days</label>
              <input
                type="number"
                min={1}
                value={pricing.minCampaignDays}
                onChange={(e) => setPricing({ ...pricing, minCampaignDays: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1.5">Max Campaign Days</label>
              <input
                type="number"
                min={1}
                value={pricing.maxCampaignDays}
                onChange={(e) => setPricing({ ...pricing, maxCampaignDays: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1.5">
                Default Service Charge (₦)
              </label>
              <input
                type="number"
                min={0}
                value={pricing.defaultServiceChargeNgn}
                onChange={(e) =>
                  setPricing({ ...pricing, defaultServiceChargeNgn: Number(e.target.value) })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1.5">
              Daily Ad Budget Preset Buttons (comma-separated ₦ values)
            </label>
            <input
              type="text"
              value={budgetOptionsText}
              onChange={(e) => setBudgetOptionsText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 items-end">
            <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer pb-2">
              <input
                type="checkbox"
                checked={pricing.discountEnabled}
                onChange={(e) => setPricing({ ...pricing, discountEnabled: e.target.checked })}
              />
              <span>Enable Management Fee Discount</span>
            </label>
            <div>
              <label className="font-semibold text-slate-700 block mb-1.5">Discount (%)</label>
              <input
                type="number"
                min={0}
                max={90}
                value={pricing.discountPercent}
                onChange={(e) => setPricing({ ...pricing, discountPercent: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700 block mb-1.5">Discount Label</label>
              <input
                type="text"
                value={pricing.discountLabel}
                onChange={(e) => setPricing({ ...pricing, discountLabel: e.target.value })}
                placeholder="e.g. Seasonal Promo"
                className="w-full px-3 py-2 rounded-lg border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1.5">Customer Pricing Note</label>
            <textarea
              rows={2}
              value={pricing.pricingNote}
              onChange={(e) => setPricing({ ...pricing, pricingNote: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#142B4A] hover:bg-[#1b3a63] text-white font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Save Live Pricing</span>
          </button>
        </form>
      )}

      {/* SUB-TAB 3: PACKAGES BUILDER */}
      {subTab === 'packages' && canEditPricing && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-xs">
          <form
            onSubmit={handleCreatePackage}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-[#142B4A] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#F47B20]" />
              <span>Create Advertising Package</span>
            </h3>
            <input
              type="text"
              required
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              placeholder="Package Name *"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-semibold"
            />
            <input
              type="text"
              value={pkgTagline}
              onChange={(e) => setPkgTagline(e.target.value)}
              placeholder="Target audience tagline"
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
            <textarea
              rows={2}
              value={pkgDesc}
              onChange={(e) => setPkgDesc(e.target.value)}
              placeholder="Package description..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
            <div className="flex flex-wrap gap-1.5">
              {(['facebook', 'instagram', 'tiktok', 'whatsapp', 'multi_platform'] as AdPlatform[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() =>
                    setPkgPlatforms((prev) =>
                      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
                    )
                  }
                  className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                    pkgPlatforms.includes(p)
                      ? 'bg-[#142B4A] text-white border-[#142B4A]'
                      : 'border-slate-300 text-slate-600'
                  }`}
                >
                  {AD_PLATFORM_META[p].shortLabel}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-slate-600 block mb-1">Daily Mgmt Fee (₦)</label>
                <input type="number" min={0} value={pkgDailyFee} onChange={(e) => setPkgDailyFee(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
              </div>
              <div>
                <label className="text-slate-600 block mb-1">Suggested Spend (₦/d)</label>
                <input type="number" min={0} value={pkgSuggestedSpend} onChange={(e) => setPkgSuggestedSpend(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
              </div>
              <div>
                <label className="text-slate-600 block mb-1">Min Days</label>
                <input type="number" min={1} value={pkgMinDays} onChange={(e) => setPkgMinDays(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
              </div>
              <div>
                <label className="text-slate-600 block mb-1">Service Charge (₦)</label>
                <input type="number" min={0} value={pkgServiceCharge} onChange={(e) => setPkgServiceCharge(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded border border-slate-300 tabular-nums" />
              </div>
            </div>
            <input
              type="number"
              min={0}
              max={90}
              value={pkgDiscount}
              onChange={(e) => setPkgDiscount(Number(e.target.value))}
              placeholder="Discount %"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 tabular-nums"
            />
            <textarea
              rows={3}
              value={pkgFeaturesText}
              onChange={(e) => setPkgFeaturesText(e.target.value)}
              placeholder="One included deliverable per line..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300"
            />
            <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={pkgFeatured}
                onChange={(e) => setPkgFeatured(e.target.checked)}
              />
              <span>Highlight as featured package</span>
            </label>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold cursor-pointer"
            >
              Publish Package
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="font-bold text-sm text-[#142B4A]">
                    {pkg.name}{' '}
                    <span className="text-[11px] font-semibold text-slate-500">
                      · {pkg.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-slate-600">{pkg.tagline}</p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    Mgmt fee: ₦{pkg.dailyManagementFeeNgn.toLocaleString()}/day · Suggested spend: ₦
                    {pkg.suggestedDailyAdSpendNgn.toLocaleString()}/day · Min {pkg.minDurationDays} days
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePackage(pkg)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold text-[#142B4A] hover:bg-slate-50 cursor-pointer"
                  >
                    {pkg.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePackage(pkg)}
                    className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    aria-label={`Delete ${pkg.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 4: PAYMENTS */}
      {subTab === 'payments' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-xs overflow-x-auto">
          {payments.length === 0 ? (
            <p className="text-slate-500">No advertising payments recorded yet.</p>
          ) : (
            <table className="w-full text-left min-w-[600px]">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Reference</th>
                  <th className="py-2 pr-3 font-semibold">Gateway</th>
                  <th className="py-2 pr-3 font-semibold">Amount</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 pr-3 font-semibold">Verified By</th>
                  <th className="py-2 font-semibold">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((pay) => (
                  <tr key={pay.id}>
                    <td className="py-2.5 pr-3 font-mono text-[#142B4A]">{pay.reference}</td>
                    <td className="py-2.5 pr-3 capitalize">{pay.gateway.replace(/_/g, ' ')}</td>
                    <td className="py-2.5 pr-3 font-bold tabular-nums">
                      ₦{pay.amountNgn.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 capitalize font-semibold">
                      <span className={pay.status === 'verified' ? 'text-emerald-700 inline-flex items-center gap-1' : 'text-amber-700'}>
                        {pay.status === 'verified' && <CheckCircle2 className="w-3 h-3" />}
                        {pay.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{pay.verifiedBy || '—'}</td>
                    <td className="py-2.5 text-slate-500 tabular-nums">
                      {new Date(pay.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* SUB-TAB 5: REPORTS */}
      {subTab === 'reports' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-xs overflow-x-auto">
          {reports.length === 0 ? (
            <p className="text-slate-500">
              No performance reports uploaded yet. Open a booking under Campaign Bookings to enter real metrics or upload a report.
            </p>
          ) : (
            <table className="w-full text-left min-w-[720px]">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Report Title</th>
                  <th className="py-2 pr-3 font-semibold">Source</th>
                  <th className="py-2 pr-3 font-semibold">Impressions</th>
                  <th className="py-2 pr-3 font-semibold">Reach</th>
                  <th className="py-2 pr-3 font-semibold">Clicks</th>
                  <th className="py-2 pr-3 font-semibold">Messages</th>
                  <th className="py-2 pr-3 font-semibold">Leads</th>
                  <th className="py-2 pr-3 font-semibold">Spend</th>
                  <th className="py-2 font-semibold">Showcase</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.map((rep) => (
                  <tr key={rep.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#142B4A]">{rep.title}</td>
                    <td className="py-2.5 pr-3">
                      {rep.dataSource === 'platform_import' ? 'Platform Import' : 'Manual Entry'}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{rep.impressions.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{rep.reach.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{rep.clicks.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{rep.messagesReceived.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{rep.leadsGenerated.toLocaleString()}</td>
                    <td className="py-2.5 pr-3 font-semibold tabular-nums">
                      ₦{rep.amountSpentNgn.toLocaleString()}
                    </td>
                    <td className="py-2.5">{rep.isPublicShowcase ? 'Published' : 'Private'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
