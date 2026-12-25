import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Truck,
  CheckCircle2,
  MapPin,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Package,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../store';
import { SHIPMENT_TRACKING_STATUSES } from '../data/nigeriaLocations';

interface SanitizedTrackingView {
  trackingNumber: string;
  bookingReference: string;
  providerName: string;
  status: string;
  pickupState: string;
  pickupLga: string;
  deliveryState: string;
  deliveryLga: string;
  riderFirstName?: string;
  podConfirmed: boolean;
  podPhotoUrl?: string;
  podDeliveredAt?: string;
  events: Array<{ id: string; status: string; location: string; note: string; timestamp: string }>;
  updatedAt: string;
}

export default function TrackShipment() {
  const { logisticsBookings } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('tracking') || '';

  const [inputCode, setInputCode] = useState(initialQuery || 'MGS-TRK-882410');
  const [result, setResult] = useState<SanitizedTrackingView | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(false);

  const performLookup = async (codeRaw: string) => {
    const clean = codeRaw.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setNotFound(false);

    // 1. Check local client state first (converting to strictly sanitized public view — no phone/street/email)
    const localMatch = logisticsBookings.find(
      (b) =>
        b.tracking_number.toUpperCase() === clean ||
        b.booking_reference.toUpperCase() === clean
    );

    if (localMatch) {
      const firstName = localMatch.assigned_rider_name
        ? localMatch.assigned_rider_name.split(' ')[0]
        : undefined;
      setResult({
        trackingNumber: localMatch.tracking_number,
        bookingReference: localMatch.booking_reference,
        providerName: localMatch.provider_name,
        status: localMatch.shipment_status,
        pickupState: localMatch.pickup_state,
        pickupLga: localMatch.pickup_lga,
        deliveryState: localMatch.delivery_state,
        deliveryLga: localMatch.delivery_lga,
        riderFirstName: firstName,
        podConfirmed: Boolean(
          localMatch.proof_of_delivery?.otp_verified || localMatch.proof_of_delivery?.photo_url
        ),
        podPhotoUrl: localMatch.proof_of_delivery?.photo_url,
        podDeliveredAt: localMatch.proof_of_delivery?.delivered_at,
        events: localMatch.tracking_events,
        updatedAt: localMatch.updated_at,
      });
      setLoading(false);
      return;
    }

    // 2. Fallback to sanitized Express server tracking endpoint
    try {
      const resp = await fetch(`/api/logistics/track/${encodeURIComponent(clean)}`);
      const data = await resp.json();
      if (resp.ok && data?.success && data?.tracking) {
        setResult(data.tracking);
      } else {
        setResult(null);
        setNotFound(true);
      }
    } catch {
      setResult(null);
      setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    performLookup(initialQuery || 'MGS-TRK-882410');
  }, [initialQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputCode.trim()) return;
    setSearchParams({ tracking: inputCode.trim().toUpperCase() });
    performLookup(inputCode);
  };

  const activeStepIndex = result
    ? SHIPMENT_TRACKING_STATUSES.findIndex((s) => s === result.status)
    : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-[#142B4A] rounded-2xl p-6 sm:p-8 text-white space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F47B20]">
          <Truck className="w-4 h-4" />
          <span>National Shipment Tracker</span>
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">
          Track Any Mega Store Parcel or Dispatch Booking
        </h1>
        <p className="text-xs sm:text-sm text-slate-200">
          Enter your tracking number (e.g. <span className="font-mono font-bold text-white">MGS-TRK-882410</span>) or booking reference (<span className="font-mono font-bold text-white">LGS-BK-100421</span>). Personal street addresses and phone numbers are masked for privacy.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={inputCode}
              onChange={(e) => setInputCode(e.target.value)}
              placeholder="Enter tracking number MGS-TRK-..."
              className="w-full pl-10 pr-4 py-3 rounded-xl bg-white text-[#142B4A] text-xs sm:text-sm font-mono font-bold focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 rounded-xl bg-[#F47B20] hover:bg-[#dc6c16] text-white text-xs sm:text-sm font-bold min-h-[44px] shrink-0"
          >
            {loading ? 'Searching...' : 'Track Shipment'}
          </button>
        </form>
      </div>

      {notFound && (
        <div className="bg-white rounded-2xl border border-rose-200 p-6 text-center space-y-2">
          <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
          <h2 className="font-heading font-bold text-base text-[#142B4A]">Tracking Code Not Found</h2>
          <p className="text-xs text-slate-500">
            Verify the tracking number or sign in to{' '}
            <Link to="/account?tab=logistics" className="text-[#F47B20] font-bold underline">
              My Logistics Bookings
            </Link>{' '}
            to view all your active dispatches.
          </p>
        </div>
      )}

      {result && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-6">
          {/* Header summary */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="text-[11px] font-bold text-slate-400 uppercase">Tracking Number</div>
              <div className="font-mono text-lg font-extrabold text-[#142B4A]">{result.trackingNumber}</div>
              <div className="text-xs text-slate-500">
                Ref: <span className="font-mono">{result.bookingReference}</span> • Carrier:{' '}
                <strong className="text-[#142B4A]">{result.providerName}</strong>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  result.status === 'Delivered'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : result.status === 'Delivery Failed' || result.status === 'Returned'
                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                    : 'bg-orange-50 text-[#F47B20] border border-orange-200'
                }`}
              >
                {result.status}
              </span>
              {result.podConfirmed && (
                <span className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>POD Verified</span>
                </span>
              )}
            </div>
          </div>

          {/* Route Corridor Summary (Privacy Masked - State & LGA only) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F3F5F8] space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#142B4A]" />
                <span>Origin Corridor</span>
              </div>
              <div className="font-bold text-[#142B4A]">
                {result.pickupLga ? `${result.pickupLga}, ` : ''}
                {result.pickupState}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F3F5F8] space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
                <Package className="w-3.5 h-3.5 text-[#F47B20]" />
                <span>Destination Corridor</span>
              </div>
              <div className="font-bold text-[#142B4A]">
                {result.deliveryLga ? `${result.deliveryLga}, ` : ''}
                {result.deliveryState}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F3F5F8] space-y-1">
              <div className="text-[10px] font-bold uppercase text-slate-500 flex items-center gap-1">
                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Assigned Rider</span>
              </div>
              <div className="font-bold text-[#142B4A]">
                {result.riderFirstName ? `${result.riderFirstName} (Verified Rider)` : 'Pending Hub Assignment'}
              </div>
            </div>
          </div>

          {/* 9-Stage Main Progress Bar */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase text-slate-500">Live Shipment Stage</div>
            <div className="grid grid-cols-3 sm:grid-cols-9 gap-1.5">
              {SHIPMENT_TRACKING_STATUSES.slice(0, 9).map((step, idx) => {
                const isDone = activeStepIndex >= idx && activeStepIndex !== -1;
                const isCurrent = result.status === step;
                return (
                  <div
                    key={step}
                    className={`p-2 rounded-lg border text-center text-[10px] font-bold leading-tight ${
                      isCurrent
                        ? 'bg-[#F47B20] border-[#F47B20] text-white'
                        : isDone
                        ? 'bg-[#142B4A] border-[#142B4A] text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-400'
                    }`}
                  >
                    {step}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Proof of Delivery Display */}
          {result.podConfirmed && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Proof of Delivery Verified</span>
                </div>
                <div className="text-xs text-emerald-700">
                  Handover verified via OTP / Recipient Confirmation{' '}
                  {result.podDeliveredAt ? `on ${new Date(result.podDeliveredAt).toLocaleString()}` : ''}.
                </div>
              </div>
              {result.podPhotoUrl && (
                <img
                  src={result.podPhotoUrl}
                  alt="Proof of Delivery"
                  className="w-24 h-20 object-cover rounded-lg border border-emerald-300"
                />
              )}
            </div>
          )}

          {/* Chronological Timeline Events */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Tracking History</h3>
            <div className="space-y-3">
              {result.events.map((ev, index) => (
                <div key={ev.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-3 h-3 rounded-full mt-1 ${
                        index === 0 ? 'bg-[#F47B20]' : 'bg-[#142B4A]'
                      }`}
                    />
                    {index < result.events.length - 1 && <div className="w-0.5 flex-1 bg-slate-200 my-1" />}
                  </div>
                  <div className="pb-3 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#142B4A]">{ev.status}</span>
                      <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {new Date(ev.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-slate-600">{ev.location}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{ev.note}</div>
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
