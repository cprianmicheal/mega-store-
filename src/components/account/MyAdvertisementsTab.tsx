import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  RefreshCw,
  Search,
  Upload,
} from 'lucide-react';
import { useStore } from '../../store';
import type { AdBookingBundle, AdCampaignReport, AdQuote } from '../../types';
import {
  AD_PLATFORM_META,
  AD_STATUS_META,
  CampaignProgressStepper,
  PlatformIcon,
  formatBytes,
} from '../ads/SocialPlatformIcons';
import { uploadAdMediaFile } from '../../lib/adMediaUpload';

export function MyAdvertisementsTab() {
  const { user, isAuthenticated, addToast } = useStore();
  const [searchParams] = useSearchParams();
  const initialRef = searchParams.get('ref') || '';

  const [bookings, setBookings] = useState<AdBookingBundle[]>([]);
  const [loading, setLoading] = useState(true);
  const [lookupInput, setLookupInput] = useState(initialRef);
  const [activeRef, setActiveRef] = useState(initialRef);
  const [selectedId, setSelectedId] = useState<string>('');
  const [quoteNote, setQuoteNote] = useState('');
  const [busyAction, setBusyAction] = useState<string>('');
  const [paymentRefInput, setPaymentRefInput] = useState('');
  const [selectedGateway, setSelectedGateway] = useState<'paystack' | 'monnify'>('paystack');
  const [paymentFeedback, setPaymentFeedback] = useState('');
  const [uploadingRevision, setUploadingRevision] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (isAuthenticated && user.id) params.set('customerId', user.id);
      if (isAuthenticated && user.email) params.set('email', user.email);
      if (activeRef.trim()) params.set('reference', activeRef.trim());

      if (!params.toString()) {
        setBookings([]);
        setLoading(false);
        return;
      }

      const resp = await fetch(`/api/ads/my-bookings?${params.toString()}`);
      const data = await resp.json();
      if (resp.ok && data.success) {
        const list: AdBookingBundle[] = data.bookings || [];
        setBookings(list);
        if (list.length > 0 && !list.some((b) => b.id === selectedId)) {
          setSelectedId(list[0].id);
        }
      }
    } catch {
      // Non-fatal
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, user.id, user.email, activeRef, selectedId]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const activeBooking = bookings.find((b) => b.id === selectedId) || bookings[0] || null;

  const handleQuoteDecision = async (booking: AdBookingBundle, quote: AdQuote, decision: 'approve' | 'reject') => {
    setBusyAction(`${quote.id}-${decision}`);
    try {
      const resp = await fetch(`/api/ads/bookings/${booking.id}/quote-decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quoteId: quote.id,
          decision,
          customerNote: quoteNote.trim(),
          email: booking.email,
          customerId: isAuthenticated ? user.id : booking.customerId,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setBookings((prev) => prev.map((b) => (b.id === booking.id ? data.booking : b)));
        setQuoteNote('');
        addToast(
          decision === 'approve'
            ? 'Quotation approved. You can now proceed to secure payment.'
            : 'Quotation declined. Our Ads team has been notified.',
          'success'
        );
      } else {
        addToast(data.error || 'Could not update quotation status.', 'error');
      }
    } catch {
      addToast('Network error submitting decision.', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const handleInitializePayment = async (booking: AdBookingBundle, quote: AdQuote) => {
    setBusyAction('init-payment');
    setPaymentFeedback('');
    try {
      const resp = await fetch('/api/ads/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId: booking.id,
          quoteId: quote.id,
          provider: selectedGateway,
          email: booking.email,
          customerId: isAuthenticated ? user.id : booking.customerId,
          callbackUrl: `${window.location.origin}/account?tab=ads&ref=${encodeURIComponent(booking.bookingReference)}`,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        setPaymentFeedback(data.error || 'Could not initialize payment.');
        return;
      }
      setPaymentRefInput(data.reference);
      if (data.authorizationUrl) {
        window.location.assign(data.authorizationUrl);
        return;
      }
      setPaymentFeedback(
        `Payment reference ${data.reference} initialized for ₦${Number(data.amountNgn).toLocaleString()}. Complete checkout via ${selectedGateway.toUpperCase()} and click Verify Payment below.`
      );
      loadBookings();
    } catch {
      setPaymentFeedback('Network error initializing payment.');
    } finally {
      setBusyAction('');
    }
  };

  const handleVerifyPayment = async () => {
    if (!paymentRefInput.trim()) return;
    setBusyAction('verify-payment');
    setPaymentFeedback('');
    try {
      const resp = await fetch('/api/ads/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference: paymentRefInput.trim(),
          provider: selectedGateway,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast('Payment verified! Your campaign is approved and ready to launch.', 'success');
        setPaymentFeedback('');
        if (data.booking) {
          setBookings((prev) => prev.map((b) => (b.id === data.booking.id ? data.booking : b)));
        } else {
          loadBookings();
        }
      } else {
        setPaymentFeedback(data.error || 'Payment could not be verified yet.');
      }
    } catch {
      setPaymentFeedback('Network error verifying payment.');
    } finally {
      setBusyAction('');
    }
  };

  const handleUploadRevisionMedia = async (booking: AdBookingBundle, files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingRevision(true);
    try {
      const uploaded = [];
      for (const file of Array.from(files).slice(0, 6)) {
        const res = await uploadAdMediaFile(file, { userId: user.id });
        uploaded.push(res);
      }
      const resp = await fetch(`/api/ads/bookings/${booking.id}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: booking.email,
          customerId: isAuthenticated ? user.id : booking.customerId,
          media: uploaded,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setBookings((prev) => prev.map((b) => (b.id === booking.id ? data.booking : b)));
        addToast('Updated media uploaded and sent back for review.', 'success');
      } else {
        addToast(data.error || 'Failed to save revised media.', 'error');
      }
    } catch (err: any) {
      addToast(err?.message || 'Upload failed.', 'error');
    } finally {
      setUploadingRevision(false);
    }
  };

  const handleDownloadReportCsv = (booking: AdBookingBundle, report: AdCampaignReport) => {
    const rows = [
      ['Metric', 'Value'],
      ['Booking Reference', booking.bookingReference],
      ['Business', booking.businessName],
      ['Campaign Item', booking.itemName],
      ['Report Title', report.title],
      ['Data Source', report.dataSource === 'platform_import' ? 'Platform Import' : 'Manual Entry'],
      ['Duration (Days)', String(report.durationDays)],
      ['Impressions', String(report.impressions)],
      ['Reach', String(report.reach)],
      ['Clicks', String(report.clicks)],
      ['Link Visits', String(report.linkVisits)],
      ['Messages Received', String(report.messagesReceived)],
      ['Leads Generated', String(report.leadsGenerated)],
      ['Amount Spent (NGN)', String(report.amountSpentNgn)],
      ['Summary', report.summaryNote || ''],
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${booking.bookingReference}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-heading font-bold text-[#142B4A]">My Advertisements</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Track submitted campaigns, approve itemized quotations, pay approved invoices, and download performance reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setActiveRef(lookupInput.trim());
            }}
            className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white"
          >
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Booking ref (MGA-...)"
              className="px-3 py-2 text-xs focus:outline-none w-40"
            />
            <button
              type="submit"
              className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-[#142B4A] cursor-pointer"
              aria-label="Lookup booking reference"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </form>

          <button
            type="button"
            onClick={loadBookings}
            className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-[#142B4A] hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <Link
            to="/advertise#book-campaign"
            className="px-4 py-2 rounded-lg bg-[#F47B20] hover:bg-[#dc6a14] text-white text-xs font-bold whitespace-nowrap"
          >
            Book New Campaign
          </Link>
        </div>
      </div>

      {/* Empty / Loading States */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-xs text-slate-500">
          Loading your advertising campaigns...
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
          <h3 className="text-base font-bold text-[#142B4A]">No advertising campaigns yet</h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            Book a managed social media campaign across Facebook, Instagram, TikTok, or WhatsApp, or
            search above with your booking reference (e.g. MGA-2026-XXXXXX).
          </p>
          <Link
            to="/advertise"
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#142B4A] text-white text-xs font-bold"
          >
            Explore Advertising Packages
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Booking Selector Column */}
          <div className="lg:col-span-4 space-y-2.5">
            {bookings.map((b) => {
              const stMeta = AD_STATUS_META[b.status];
              const isSelected = activeBooking?.id === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedId(b.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer space-y-2 ${
                    isSelected
                      ? 'bg-white border-[#142B4A] ring-1 ring-[#142B4A]/20'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="font-mono font-semibold text-[#142B4A]">{b.bookingReference}</span>
                    <span className={`font-bold ${stMeta?.textClass || 'text-slate-600'}`}>
                      {stMeta?.label || b.status}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#142B4A] truncate">{b.itemName}</div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span>{b.businessName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {b.preferredDurationDays}d
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{b.paymentStatus.replace('_', ' ')}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Campaign Detail Column */}
          {activeBooking && (
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#142B4A]">
                        {activeBooking.bookingReference}
                      </span>{' '}
                      · Submitted {new Date(activeBooking.createdAt).toLocaleDateString()} · Payment:{' '}
                      <strong className="capitalize">
                        {activeBooking.paymentStatus.replace('_', ' ')}
                      </strong>
                    </p>
                    <h3 className="text-lg font-heading font-bold text-[#142B4A]">
                      {activeBooking.itemName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 pt-1">
                      {activeBooking.platforms.map((p) => (
                        <span key={p} className="inline-flex items-center gap-1.5 font-medium">
                          <PlatformIcon platform={p} className="w-3.5 h-3.5" />
                          <span>{AD_PLATFORM_META[p]?.shortLabel || p}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold whitespace-nowrap ${
                      AD_STATUS_META[activeBooking.status]?.textClass || 'text-slate-700'
                    }`}
                  >
                    {AD_STATUS_META[activeBooking.status]?.label || activeBooking.status}
                  </span>
                </div>

                <CampaignProgressStepper status={activeBooking.status} />

                {/* Revision Request Prompt */}
                {activeBooking.mediaRevisionRequested && (
                  <div className="border border-amber-300 bg-amber-50/70 rounded-xl p-4 space-y-3 text-xs">
                    <div className="flex items-start gap-2 text-amber-900">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Updated media requested by admin</p>
                        <p className="mt-0.5 text-amber-800">
                          {activeBooking.mediaRevisionNote ||
                            'Please upload clearer promotional images or video so we can finalize your campaign.'}
                        </p>
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#142B4A] text-white font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingRevision ? 'Uploading...' : 'Upload Revised Media'}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*,video/mp4,video/webm,video/quicktime"
                        disabled={uploadingRevision}
                        onChange={(e) => handleUploadRevisionMedia(activeBooking, e.target.files)}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}

                {/* Campaign Schedule Details */}
                {activeBooking.campaign && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border-y border-slate-100 py-3">
                    <div>
                      <span className="text-slate-500 block">Start date</span>
                      <span className="font-semibold text-[#142B4A]">
                        {activeBooking.campaign.startDate || 'Pending launch'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">End date</span>
                      <span className="font-semibold text-[#142B4A]">
                        {activeBooking.campaign.endDate || 'TBD'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Active daily spend</span>
                      <span className="font-semibold text-[#142B4A] tabular-nums">
                        ₦{activeBooking.campaign.actualDailyBudgetNgn.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Campaign ref</span>
                      <span className="font-mono font-semibold text-[#142B4A]">
                        {activeBooking.campaign.externalCampaignRef || 'Pending'}
                      </span>
                    </div>
                    {activeBooking.campaign.progressNotes && (
                      <div className="col-span-2 sm:col-span-4 text-slate-600 pt-1">
                        <span className="font-semibold text-[#142B4A]">Admin update: </span>
                        {activeBooking.campaign.progressNotes}
                      </div>
                    )}
                  </div>
                )}

                {/* Rejection Note */}
                {activeBooking.status === 'rejected' && activeBooking.rejectionReason && (
                  <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
                    <strong>Rejection reason:</strong> {activeBooking.rejectionReason}
                  </div>
                )}

                {/* Target Summary */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-slate-500 block">Objective</span>
                    <span className="font-semibold text-[#142B4A]">{activeBooking.objective}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Target location</span>
                    <span className="font-semibold text-[#142B4A]">{activeBooking.targetLocation}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-slate-500 block">Target audience</span>
                    <span className="text-slate-700">{activeBooking.targetAudience}</span>
                  </div>
                  {activeBooking.targetUrl && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-500 block">Destination link</span>
                      <a
                        href={activeBooking.targetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#142B4A] font-semibold hover:underline inline-flex items-center gap-1 break-all"
                      >
                        <span>{activeBooking.targetUrl}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>
                  )}
                </div>
              </div>

              {/* Quotations & Invoices */}
              {activeBooking.quotes.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                  <h4 className="text-sm font-bold text-[#142B4A]">Quotations &amp; Invoices</h4>
                  {activeBooking.quotes.map((quote) => (
                    <div key={quote.id} className="border border-slate-200 rounded-xl p-4 space-y-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                          <span className="font-mono font-bold text-[#142B4A]">{quote.quoteNumber}</span>
                          <span className="text-slate-500 ml-2">
                            Version {quote.version} · Status:{' '}
                            <strong className="capitalize text-[#142B4A]">{quote.status}</strong>
                          </span>
                        </div>
                        <span className="text-base font-extrabold text-[#142B4A] tabular-nums">
                          ₦{quote.totalAmountNgn.toLocaleString()}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Daily management fee</span>
                          <span className="font-semibold tabular-nums">
                            ₦{quote.dailyManagementFeeNgn.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Daily ad budget</span>
                          <span className="font-semibold tabular-nums">
                            ₦{quote.dailyAdBudgetNgn.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Campaign duration</span>
                          <span className="font-semibold tabular-nums">{quote.durationDays} days</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Total management fee</span>
                          <span className="font-bold text-[#142B4A] tabular-nums">
                            ₦{quote.totalManagementFeeNgn.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500">Total ad spend</span>
                          <span className="font-bold text-[#142B4A] tabular-nums">
                            ₦{quote.totalAdSpendNgn.toLocaleString()}
                          </span>
                        </div>
                        {quote.additionalChargesNgn > 0 && (
                          <div className="flex justify-between gap-2">
                            <span className="text-slate-500">
                              Additional charge {quote.additionalChargesNote ? `(${quote.additionalChargesNote})` : ''}
                            </span>
                            <span className="font-semibold tabular-nums">
                              ₦{quote.additionalChargesNgn.toLocaleString()}
                            </span>
                          </div>
                        )}
                        {quote.discountAmountNgn > 0 && (
                          <div className="flex justify-between gap-2 text-emerald-700">
                            <span>Discount {quote.discountNote ? `(${quote.discountNote})` : ''}</span>
                            <span className="font-bold tabular-nums">
                              −₦{quote.discountAmountNgn.toLocaleString()}
                            </span>
                          </div>
                        )}
                      </div>

                      {quote.adminNote && (
                        <p className="text-slate-600 bg-[#F8FAFC] p-2.5 rounded-lg border border-slate-100">
                          <strong className="text-[#142B4A]">Admin note:</strong> {quote.adminNote}
                        </p>
                      )}

                      {quote.status === 'sent' && (
                        <div className="space-y-3 pt-2 border-t border-slate-100">
                          <input
                            type="text"
                            value={quoteNote}
                            onChange={(e) => setQuoteNote(e.target.value)}
                            placeholder="Optional note before approving or declining..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:border-[#142B4A] focus:outline-none"
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={Boolean(busyAction)}
                              onClick={() => handleQuoteDecision(activeBooking, quote, 'approve')}
                              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                            >
                              Approve Quotation
                            </button>
                            <button
                              type="button"
                              disabled={Boolean(busyAction)}
                              onClick={() => handleQuoteDecision(activeBooking, quote, 'reject')}
                              className="px-4 py-2 rounded-lg border border-rose-300 text-rose-700 font-semibold hover:bg-rose-50 cursor-pointer"
                            >
                              Decline Quotation
                            </button>
                          </div>
                        </div>
                      )}

                      {quote.status === 'approved' && activeBooking.paymentStatus !== 'paid' && (
                        <div className="space-y-3 pt-3 border-t border-slate-100 bg-[#F8FAFC] p-4 rounded-lg">
                          <div className="flex items-center gap-2 font-bold text-[#142B4A]">
                            <CreditCard className="w-4 h-4 text-[#F47B20]" />
                            <span>Pay Approved Invoice (₦{quote.totalAmountNgn.toLocaleString()})</span>
                          </div>
                          <p className="text-[11px] text-slate-600">
                            Payments are verified securely on our backend via Paystack or Monnify. Payment screenshots are not accepted as automatic proof.
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={selectedGateway}
                              onChange={(e) => setSelectedGateway(e.target.value as 'paystack' | 'monnify')}
                              className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                            >
                              <option value="paystack">Paystack</option>
                              <option value="monnify">Monnify</option>
                            </select>
                            <button
                              type="button"
                              disabled={Boolean(busyAction)}
                              onClick={() => handleInitializePayment(activeBooking, quote)}
                              className="px-4 py-2 rounded-lg bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold cursor-pointer"
                            >
                              {busyAction === 'init-payment' ? 'Preparing...' : 'Initialize Secure Payment'}
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={paymentRefInput}
                              onChange={(e) => setPaymentRefInput(e.target.value)}
                              placeholder="Payment reference (MGS-AD-...)"
                              className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs bg-white"
                            />
                            <button
                              type="button"
                              disabled={Boolean(busyAction) || !paymentRefInput.trim()}
                              onClick={handleVerifyPayment}
                              className="px-4 py-2 rounded-lg bg-[#142B4A] text-white font-bold disabled:opacity-50 cursor-pointer"
                            >
                              {busyAction === 'verify-payment' ? 'Verifying...' : 'Verify Payment'}
                            </button>
                          </div>
                          {paymentFeedback && (
                            <p className="text-[11px] text-slate-700 font-medium">{paymentFeedback}</p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Uploaded Media */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h4 className="text-sm font-bold text-[#142B4A]">
                  Submitted Media ({activeBooking.media.length})
                </h4>
                {activeBooking.media.length === 0 ? (
                  <p className="text-xs text-slate-500">No media files attached to this booking.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {activeBooking.media.map((m) => (
                      <div key={m.id} className="border border-slate-200 rounded-xl overflow-hidden bg-[#F8FAFC]">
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
                        <div className="p-3 text-xs space-y-0.5">
                          <div className="font-semibold text-[#142B4A] truncate">
                            {m.fileName} {m.isRevision ? '· Revision' : ''}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {m.mediaKind} · {formatBytes(m.sizeBytes)}
                          </div>
                          {m.caption && <p className="text-[11px] text-slate-600 pt-1">{m.caption}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Performance Reports */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h4 className="text-sm font-bold text-[#142B4A]">
                  Campaign Performance Reports ({activeBooking.reports.length})
                </h4>
                {activeBooking.reports.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No performance report uploaded yet. Real results appear here after your campaign runs.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {activeBooking.reports.map((rep) => (
                      <div key={rep.id} className="border border-slate-200 rounded-xl p-4 space-y-3 text-xs">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h5 className="font-bold text-[#142B4A]">{rep.title}</h5>
                            <p className="text-[11px] text-slate-500">
                              Source: {rep.dataSource === 'platform_import' ? 'Platform Import' : 'Manual Entry'} ·{' '}
                              {rep.durationDays} days · Uploaded {new Date(rep.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDownloadReportCsv(activeBooking, rep)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 font-semibold text-[#142B4A] hover:bg-slate-50 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download CSV</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-100">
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
                            <span className="text-slate-500 block">Link Visits</span>
                            <span className="font-bold text-[#142B4A] tabular-nums">
                              {rep.linkVisits.toLocaleString()}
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
                            <span className="text-slate-500 block">Amount Spent</span>
                            <span className="font-bold text-[#142B4A] tabular-nums">
                              ₦{rep.amountSpentNgn.toLocaleString()}
                            </span>
                          </div>
                        </div>

                        {rep.summaryNote && (
                          <p className="text-slate-600 leading-relaxed">{rep.summaryNote}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Payment History */}
              {activeBooking.payments.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 text-xs">
                  <h4 className="text-sm font-bold text-[#142B4A]">Payment History</h4>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="border-b border-slate-200 text-slate-500">
                        <tr>
                          <th className="py-2 pr-3 font-semibold">Reference</th>
                          <th className="py-2 pr-3 font-semibold">Gateway</th>
                          <th className="py-2 pr-3 font-semibold">Amount</th>
                          <th className="py-2 pr-3 font-semibold">Status</th>
                          <th className="py-2 font-semibold">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeBooking.payments.map((pay) => (
                          <tr key={pay.id}>
                            <td className="py-2.5 pr-3 font-mono text-[#142B4A]">{pay.reference}</td>
                            <td className="py-2.5 pr-3 capitalize">{pay.gateway.replace(/_/g, ' ')}</td>
                            <td className="py-2.5 pr-3 font-semibold tabular-nums">
                              ₦{pay.amountNgn.toLocaleString()}
                            </td>
                            <td className="py-2.5 pr-3 capitalize font-semibold">
                              <span
                                className={
                                  pay.status === 'verified'
                                    ? 'text-emerald-700 inline-flex items-center gap-1'
                                    : pay.status === 'failed'
                                    ? 'text-rose-700'
                                    : 'text-amber-700'
                                }
                              >
                                {pay.status === 'verified' && <CheckCircle2 className="w-3 h-3" />}
                                {pay.status}
                              </span>
                            </td>
                            <td className="py-2.5 text-slate-500 tabular-nums">
                              {new Date(pay.createdAt).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Updates / Notifications */}
              {activeBooking.notifications.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3 text-xs">
                  <h4 className="text-sm font-bold text-[#142B4A]">Campaign Updates</h4>
                  <div className="divide-y divide-slate-100">
                    {activeBooking.notifications.map((n) => (
                      <div key={n.id} className="py-2.5 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#142B4A]">{n.title}</span>
                          <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                            {new Date(n.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-600">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
