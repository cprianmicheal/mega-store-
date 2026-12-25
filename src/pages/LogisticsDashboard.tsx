import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Truck,
  Package,
  CheckCircle2,
  Clock,
  Users,
  Plus,
  Trash2,
  ShieldCheck,
  AlertTriangle,
  Star,
  MapPin,
  X,
  Banknote,
} from 'lucide-react';
import { useStore } from '../store';
import {
  NIGERIA_STATE_NAMES,
  getLGAsForState,
  SHIPMENT_TRACKING_STATUSES,
  VEHICLE_TYPES,
} from '../data/nigeriaLocations';
import { LogisticsBooking, LogisticsCoverage } from '../types';

export default function LogisticsDashboard() {
  const {
    user,
    logisticsProviders,
    dispatchRiders,
    logisticsBookings,
    logisticsReviews,
    updateLogisticsProvider,
    addDispatchRider,
    updateDispatchRider,
    deleteDispatchRider,
    respondToLogisticsBooking,
    assignRiderToBooking,
    updateLogisticsShipmentStatus,
    confirmPodSettlement,
    replyToLogisticsReview,
    addToast,
  } = useStore();

  // Select active provider owned by current user (or allow previewing first verified fleet for admin/testing)
  const ownedProvider = useMemo(
    () =>
      logisticsProviders.find((p) => p.owner_id === user.id) ||
      (user.role === 'admin' ? logisticsProviders[0] : undefined),
    [logisticsProviders, user.id, user.role]
  );

  const [activeTab, setActiveTab] = useState<'bookings' | 'riders' | 'pricing' | 'profile' | 'reviews'>('bookings');
  const [statusFilter, setStatusFilter] = useState('all');

  // Quote & Status Modals
  const [quoteTarget, setQuoteTarget] = useState<LogisticsBooking | null>(null);
  const [quoteAmount, setQuoteAmount] = useState('4500');
  const [quoteNote, setQuoteNote] = useState('');

  const [updateTarget, setUpdateTarget] = useState<LogisticsBooking | null>(null);
  const [nextStatus, setNextStatus] = useState<string>('In Transit');
  const [eventLocation, setEventLocation] = useState('');
  const [eventNote, setEventNote] = useState('');
  const [podOtpInput, setPodOtpInput] = useState('');
  const [podPhotoUrl, setPodPhotoUrl] = useState('');
  const [podSignature, setPodSignature] = useState('');
  const [podDeliveredTo, setPodDeliveredTo] = useState('');
  const [podMethod, setPodMethod] = useState<'Cash' | 'POS' | 'Verified Transfer'>('Cash');

  // Add Rider Form
  const [riderName, setRiderName] = useState('');
  const [riderPhone, setRiderPhone] = useState('');
  const [riderVehicle, setRiderVehicle] = useState<string>(VEHICLE_TYPES[0]);
  const [riderPlate, setRiderPlate] = useState('');
  const [riderState, setRiderState] = useState(ownedProvider?.state || 'Lagos');
  const [riderLga, setRiderLga] = useState(ownedProvider?.lga || '');

  // Pricing & Coverage Editor State
  const [withinCityRate, setWithinCityRate] = useState(String(ownedProvider?.pricing.within_city_price || ''));
  const [withinStateRate, setWithinStateRate] = useState(String(ownedProvider?.pricing.within_state_price || ''));
  const [sameDayFee, setSameDayFee] = useState(String(ownedProvider?.pricing.same_day_fee || ''));
  const [expressFee, setExpressFee] = useState(String(ownedProvider?.pricing.express_fee || ''));
  const [interDest, setInterDest] = useState('FCT Abuja');
  const [interPrice, setInterPrice] = useState('5500');
  const [interEta, setInterEta] = useState('24-48 hours');

  const [covScope, setCovScope] = useState<LogisticsCoverage['coverage_scope']>('within_state');
  const [covOriginState, setCovOriginState] = useState(ownedProvider?.state || 'Lagos');
  const [covDestState, setCovDestState] = useState('FCT Abuja');
  const [covEta, setCovEta] = useState('Same day');

  // Reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  if (!ownedProvider) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <Truck className="w-12 h-12 text-[#F47B20] mx-auto" />
        <h1 className="font-heading text-2xl font-extrabold text-[#142B4A]">
          Logistics Partner Dashboard
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto">
          Your account is not yet linked to a registered Logistics Provider or Dispatch Rider profile. Register for free to start accepting delivery bookings nationwide.
        </p>
        <div className="flex justify-center gap-3">
          <Link
            to="/logistics/register"
            className="px-5 py-3 rounded-xl bg-[#F47B20] text-white text-xs font-bold"
          >
            Register as Logistics Partner (Free)
          </Link>
          <Link
            to="/logistics"
            className="px-5 py-3 rounded-xl border border-slate-200 text-[#142B4A] text-xs font-bold"
          >
            Browse Directory
          </Link>
        </div>
      </div>
    );
  }

  const providerBookings = useMemo(
    () => logisticsBookings.filter((b) => b.provider_id === ownedProvider.id),
    [logisticsBookings, ownedProvider.id]
  );
  const providerRiders = useMemo(
    () => dispatchRiders.filter((r) => r.provider_id === ownedProvider.id),
    [dispatchRiders, ownedProvider.id]
  );
  const providerReviews = useMemo(
    () => logisticsReviews.filter((r) => r.provider_id === ownedProvider.id),
    [logisticsReviews, ownedProvider.id]
  );

  const filteredBookings = providerBookings.filter((b) => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'pending') return b.booking_status === 'requested' || b.booking_status === 'quoted';
    if (statusFilter === 'active') return b.booking_status === 'accepted' || b.booking_status === 'confirmed';
    if (statusFilter === 'completed') return b.shipment_status === 'Delivered' || b.booking_status === 'completed';
    if (statusFilter === 'pod') return b.is_pod;
    return true;
  });

  const totalRevenue = providerBookings
    .filter((b) => b.booking_status === 'completed' || b.booking_status === 'confirmed')
    .reduce((sum, b) => sum + (b.confirmed_fee_ngn || b.quoted_fee_ngn || 0), 0);

  const activeCount = providerBookings.filter(
    (b) => (b.booking_status === 'confirmed' || b.booking_status === 'accepted') && b.shipment_status !== 'Delivered'
  ).length;

  const deliveredCount = providerBookings.filter((b) => b.shipment_status === 'Delivered').length;
  const podPendingAmount = providerBookings
    .filter((b) => b.is_pod && b.pod_collection_status === 'pending')
    .reduce((s, b) => s + b.pod_amount_to_collect, 0);

  const handleSavePricing = (e: React.FormEvent) => {
    e.preventDefault();
    updateLogisticsProvider(ownedProvider.id, {
      pricing: {
        ...ownedProvider.pricing,
        within_city_price: Number(withinCityRate) > 0 ? Number(withinCityRate) : undefined,
        within_state_price: Number(withinStateRate) > 0 ? Number(withinStateRate) : undefined,
        same_day_fee: Number(sameDayFee) > 0 ? Number(sameDayFee) : undefined,
        express_fee: Number(expressFee) > 0 ? Number(expressFee) : undefined,
      },
    });
    addToast('Logistics pricing rates updated.', 'success');
  };

  const handleAddInterstate = () => {
    const priceNum = Number(interPrice);
    if (!interDest || Number.isNaN(priceNum) || priceNum <= 0) return;
    updateLogisticsProvider(ownedProvider.id, {
      pricing: {
        ...ownedProvider.pricing,
        interstate_routes: [
          ...ownedProvider.pricing.interstate_routes,
          {
            id: `ir-${Date.now()}`,
            origin_state: ownedProvider.state,
            destination_state: interDest,
            price_ngn: priceNum,
            estimated_eta: interEta || '24-48 hours',
          },
        ],
      },
    });
    addToast(`Added ${ownedProvider.state} to ${interDest} corridor rate.`, 'success');
  };

  const handleAddCoverage = () => {
    updateLogisticsProvider(ownedProvider.id, {
      service_coverage: [
        ...ownedProvider.service_coverage,
        {
          id: `cov-${Date.now()}`,
          coverage_scope: covScope,
          origin_state: covOriginState,
          destination_state: covScope === 'interstate' ? covDestState : undefined,
          estimated_eta: covEta || '1-3 business days',
          is_active: true,
        },
      ],
    });
    addToast('Coverage area added.', 'success');
  };

  const handleAddRider = (e: React.FormEvent) => {
    e.preventDefault();
    if (!riderName.trim() || !riderPhone.trim() || !riderPlate.trim()) {
      addToast('Enter rider name, phone, and vehicle plate number.', 'error');
      return;
    }
    addDispatchRider({
      provider_id: ownedProvider.id,
      full_name: riderName.trim(),
      phone: riderPhone.trim(),
      vehicle_type: riderVehicle,
      plate_number: riderPlate.trim().toUpperCase(),
      state: riderState,
      lga: riderLga,
      is_available: true,
      is_verified: ownedProvider.is_verified,
    });
    setRiderName('');
    setRiderPhone('');
    setRiderPlate('');
  };

  const handleSubmitStatusUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateTarget) return;
    const res = updateLogisticsShipmentStatus(
      updateTarget.id,
      nextStatus,
      eventLocation.trim() || `${ownedProvider.lga}, ${ownedProvider.state}`,
      eventNote.trim() || `Shipment marked ${nextStatus}`,
      nextStatus === 'Delivered'
        ? {
            otpInput: podOtpInput.trim() || undefined,
            photoUrl: podPhotoUrl.trim() || undefined,
            signature: podSignature.trim() || undefined,
            deliveredToName: podDeliveredTo.trim() || updateTarget.recipient_name,
            podCollectedMethod: updateTarget.is_pod ? podMethod : undefined,
          }
        : undefined
    );
    if (res.success) {
      setUpdateTarget(null);
      setPodOtpInput('');
      setEventNote('');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Partner Header */}
      <div className="bg-[#142B4A] rounded-2xl p-5 sm:p-7 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#F47B20]">
              Logistics Partner Dashboard
            </span>
            <span
              className={`px-2.5 py-0.5 rounded text-[11px] font-bold uppercase ${
                ownedProvider.verification_status === 'verified'
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : ownedProvider.verification_status === 'suspended' ||
                    ownedProvider.verification_status === 'rejected'
                  ? 'bg-rose-500/20 text-rose-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}
            >
              {ownedProvider.verification_status}
            </span>
          </div>
          <h1 className="font-heading text-2xl font-extrabold">{ownedProvider.company_name}</h1>
          <div className="text-xs text-slate-300 flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#F47B20]" />
              {ownedProvider.lga ? `${ownedProvider.lga}, ` : ''}
              {ownedProvider.state}
            </span>
            <Link to={`/logistics/${ownedProvider.slug}`} className="underline text-[#F47B20] font-bold">
              Public Profile: /logistics/{ownedProvider.slug}
            </Link>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            to="/track"
            className="px-4 py-2 rounded-xl bg-white/10 text-white text-xs font-bold border border-white/20"
          >
            Shipment Tracker
          </Link>
        </div>
      </div>

      {/* Verification Gate Notice */}
      {ownedProvider.verification_status !== 'verified' && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <strong>Verification Status: {ownedProvider.verification_status.toUpperCase()}</strong>
            <p className="mt-0.5">
              Your profile and verification documents are pending Super Admin approval before appearing in public search across all 36 states. Ensure your documents and coverage routes are complete.
            </p>
          </div>
        </div>
      )}

      {/* KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Total Bookings</div>
          <div className="font-heading text-2xl font-extrabold text-[#142B4A] mt-1 tabular-nums">
            {providerBookings.length}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Active Shipments</div>
          <div className="font-heading text-2xl font-extrabold text-[#F47B20] mt-1 tabular-nums">
            {activeCount}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Delivered</div>
          <div className="font-heading text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {deliveredCount}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Logistics Fees</div>
          <div className="font-heading text-2xl font-extrabold text-[#142B4A] mt-1 tabular-nums">
            ₦{totalRevenue.toLocaleString()}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 col-span-2 lg:col-span-1">
          <div className="text-[11px] font-bold text-slate-500 uppercase">POD Pending Collect</div>
          <div className="font-heading text-2xl font-extrabold text-[#142B4A] mt-1 tabular-nums">
            ₦{podPendingAmount.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 text-xs">
        {[
          { id: 'bookings', label: `Bookings & Shipments (${providerBookings.length})` },
          { id: 'riders', label: `Dispatch Riders (${providerRiders.length})` },
          { id: 'pricing', label: 'Pricing & Coverage' },
          { id: 'profile', label: 'Profile & Capabilities' },
          { id: 'reviews', label: `Reviews (${providerReviews.length})` },
        ].map((tab) => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`px-4 py-2 rounded-xl font-bold min-h-[40px] ${
              activeTab === tab.id
                ? 'bg-[#142B4A] text-white'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: BOOKINGS & SHIPMENTS */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 text-xs">
            {[
              { id: 'all', label: 'All Bookings' },
              { id: 'pending', label: 'New / Quoted' },
              { id: 'active', label: 'Active Transit' },
              { id: 'completed', label: 'Delivered' },
              { id: 'pod', label: 'Pay on Delivery (POD)' },
            ].map((f) => (
              <button
                type="button"
                key={f.id}
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg font-bold ${
                  statusFilter === f.id
                    ? 'bg-[#F47B20] text-white'
                    : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredBookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              No delivery bookings in this view yet.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredBookings.map((bk) => (
                <div key={bk.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-extrabold text-sm text-[#142B4A]">
                          {bk.booking_reference}
                        </span>
                        <span className="font-mono text-slate-500">({bk.tracking_number})</span>
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-[#142B4A] font-bold uppercase text-[10px]">
                          {bk.booking_status}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-orange-50 text-[#F47B20] font-bold text-[10px]">
                          {bk.shipment_status}
                        </span>
                      </div>
                      <div className="text-slate-600 mt-1">
                        <strong>{bk.package_type}</strong> — {bk.package_description} ({bk.weight_bracket} • {bk.urgency})
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="font-extrabold text-[#142B4A] text-sm tabular-nums">
                        {bk.confirmed_fee_ngn
                          ? `₦${bk.confirmed_fee_ngn.toLocaleString()}`
                          : bk.quoted_fee_ngn
                          ? `Quoted: ₦${bk.quoted_fee_ngn.toLocaleString()}`
                          : 'Quote Needed'}
                      </div>
                      {bk.is_pod && (
                        <div className="text-[11px] font-bold text-emerald-700 mt-0.5 tabular-nums">
                          POD Collect: ₦{bk.pod_amount_to_collect.toLocaleString()} ({bk.pod_collection_status})
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 rounded-xl p-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">Pickup</div>
                      <div className="font-bold text-[#142B4A]">
                        {bk.pickup_lga ? `${bk.pickup_lga}, ` : ''}
                        {bk.pickup_state}
                      </div>
                      <div className="text-slate-600">{bk.pickup_address}</div>
                      <div className="text-slate-500">
                        {bk.pickup_contact_name || bk.requester_name} • {bk.pickup_contact_phone || bk.requester_phone}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">Delivery Recipient</div>
                      <div className="font-bold text-[#142B4A]">
                        {bk.delivery_lga ? `${bk.delivery_lga}, ` : ''}
                        {bk.delivery_state}
                      </div>
                      <div className="text-slate-600">{bk.delivery_address}</div>
                      <div className="text-slate-500">
                        {bk.recipient_name} • {bk.recipient_phone}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-slate-400">Dispatch Rider</div>
                      <select
                        value={bk.assigned_rider_id || ''}
                        onChange={(e) => {
                          if (e.target.value) assignRiderToBooking(bk.id, e.target.value);
                        }}
                        className="w-full mt-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-semibold"
                      >
                        <option value="">Assign Fleet Rider...</option>
                        {providerRiders.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.full_name} ({r.plate_number})
                          </option>
                        ))}
                      </select>
                      {bk.assigned_rider_name && (
                        <div className="text-[11px] text-emerald-700 font-bold mt-1">
                          Assigned: {bk.assigned_rider_name}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {bk.booking_status === 'requested' && (
                      <>
                        <button
                          type="button"
                          onClick={() => respondToLogisticsBooking(bk.id, 'accept')}
                          className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-bold"
                        >
                          Accept Booking
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setQuoteTarget(bk);
                            setQuoteAmount(String(bk.confirmed_fee_ngn || 4500));
                          }}
                          className="px-3.5 py-2 rounded-lg bg-[#142B4A] text-white font-bold"
                        >
                          Send Custom Quote
                        </button>
                        <button
                          type="button"
                          onClick={() => respondToLogisticsBooking(bk.id, 'reject')}
                          className="px-3.5 py-2 rounded-lg bg-rose-50 text-rose-700 font-bold"
                        >
                          Decline
                        </button>
                      </>
                    )}

                    {(bk.booking_status === 'accepted' || bk.booking_status === 'confirmed') && (
                      <button
                        type="button"
                        onClick={() => {
                          setUpdateTarget(bk);
                          setNextStatus(bk.shipment_status);
                          setEventLocation(`${bk.delivery_lga || bk.delivery_state}`);
                        }}
                        className="px-4 py-2 rounded-lg bg-[#F47B20] text-white font-bold inline-flex items-center gap-1.5"
                      >
                        <Package className="w-3.5 h-3.5" />
                        <span>Update Status / Record POD</span>
                      </button>
                    )}

                    {bk.is_pod && bk.pod_collection_status === 'collected' && (
                      <button
                        type="button"
                        onClick={() => confirmPodSettlement(bk.id, 'settled')}
                        className="px-3.5 py-2 rounded-lg bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
                      >
                        <Banknote className="w-3.5 h-3.5" />
                        <span>Mark POD Remitted to Seller</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DISPATCH RIDERS FLEET */}
      {activeTab === 'riders' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          <form onSubmit={handleAddRider} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit">
            <h2 className="font-heading text-sm font-extrabold text-[#142B4A]">Add Dispatch Rider</h2>
            <input
              type="text"
              required
              value={riderName}
              onChange={(e) => setRiderName(e.target.value)}
              placeholder="Rider Full Name *"
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
            <input
              type="tel"
              required
              value={riderPhone}
              onChange={(e) => setRiderPhone(e.target.value)}
              placeholder="Rider Phone *"
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
            <select
              value={riderVehicle}
              onChange={(e) => setRiderVehicle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              {VEHICLE_TYPES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={riderPlate}
              onChange={(e) => setRiderPlate(e.target.value)}
              placeholder="Vehicle Plate Number *"
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={riderState}
                onChange={(e) => {
                  setRiderState(e.target.value);
                  setRiderLga(getLGAsForState(e.target.value)[0] || '');
                }}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
              >
                {NIGERIA_STATE_NAMES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                value={riderLga}
                onChange={(e) => setRiderLga(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
              >
                {getLGAsForState(riderState).map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#142B4A] text-white font-bold">
              Add Rider to Fleet
            </button>
          </form>

          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {providerRiders.map((r) => (
              <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-bold text-sm text-[#142B4A]">{r.full_name}</div>
                    <div className="text-slate-500">{r.phone}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteDispatchRider(r.id)}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-slate-700">
                  {r.vehicle_type} • <span className="font-mono font-bold">{r.plate_number}</span>
                </div>
                <div className="text-slate-500">
                  {r.lga}, {r.state} • Active Jobs: {r.assigned_count}
                </div>
                <button
                  type="button"
                  onClick={() => updateDispatchRider(r.id, { is_available: !r.is_available })}
                  className={`px-3 py-1.5 rounded-lg font-bold ${
                    r.is_available ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {r.is_available ? 'Available for Dispatch' : 'Offline / Busy'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: PRICING & COVERAGE */}
      {activeTab === 'pricing' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <form onSubmit={handleSavePricing} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-heading text-sm font-extrabold text-[#142B4A]">Standard Rate Schedule</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Within City (₦)</label>
                <input
                  type="number"
                  value={withinCityRate}
                  onChange={(e) => setWithinCityRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Within State (₦)</label>
                <input
                  type="number"
                  value={withinStateRate}
                  onChange={(e) => setWithinStateRate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Same-Day Surcharge (₦)</label>
                <input
                  type="number"
                  value={sameDayFee}
                  onChange={(e) => setSameDayFee(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Express Surcharge (₦)</label>
                <input
                  type="number"
                  value={expressFee}
                  onChange={(e) => setExpressFee(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#142B4A] text-white font-bold">
              Save Rate Schedule
            </button>

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <div className="font-bold text-[#142B4A]">Add Fixed Interstate Corridor from {ownedProvider.state}</div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={interDest}
                  onChange={(e) => setInterDest(e.target.value)}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  {NIGERIA_STATE_NAMES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={interPrice}
                  onChange={(e) => setInterPrice(e.target.value)}
                  className="px-2.5 py-2 rounded-lg border border-slate-200"
                />
                <button
                  type="button"
                  onClick={handleAddInterstate}
                  className="px-3 py-2 rounded-lg bg-[#F47B20] text-white font-bold"
                >
                  Add Rate
                </button>
              </div>
              {ownedProvider.pricing.interstate_routes.map((ir) => (
                <div key={ir.id} className="flex justify-between p-2 rounded bg-slate-50">
                  <span>
                    {ir.origin_state} &harr; {ir.destination_state} ({ir.estimated_eta})
                  </span>
                  <strong className="tabular-nums">₦{ir.price_ngn.toLocaleString()}</strong>
                </div>
              ))}
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-heading text-sm font-extrabold text-[#142B4A]">Operating Coverage Areas</h2>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={covScope}
                onChange={(e) => setCovScope(e.target.value as LogisticsCoverage['coverage_scope'])}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value="within_city">Within City</option>
                <option value="within_state">Within State</option>
                <option value="interstate">Interstate</option>
                <option value="nationwide">Nationwide</option>
              </select>
              <select
                value={covOriginState}
                onChange={(e) => setCovOriginState(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
              >
                {NIGERIA_STATE_NAMES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {covScope === 'interstate' && (
                <select
                  value={covDestState}
                  onChange={(e) => setCovDestState(e.target.value)}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  {NIGERIA_STATE_NAMES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="text"
                value={covEta}
                onChange={(e) => setCovEta(e.target.value)}
                placeholder="ETA"
                className="px-2.5 py-2 rounded-lg border border-slate-200"
              />
            </div>
            <button
              type="button"
              onClick={handleAddCoverage}
              className="px-4 py-2 rounded-xl bg-[#142B4A] text-white font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Active Route Coverage</span>
            </button>
            <div className="space-y-2">
              {ownedProvider.service_coverage.map((c) => (
                <div key={c.id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="font-semibold text-[#142B4A]">
                    {c.coverage_scope === 'nationwide'
                      ? 'Nationwide (All 36 States + FCT)'
                      : c.coverage_scope === 'interstate'
                      ? `${c.origin_state} <-> ${c.destination_state}`
                      : `${c.origin_lga ? `${c.origin_lga}, ` : ''}${c.origin_state}`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateLogisticsProvider(ownedProvider.id, {
                        service_coverage: ownedProvider.service_coverage.filter((item) => item.id !== c.id),
                      })
                    }
                    className="text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PROFILE & CAPABILITIES */}
      {activeTab === 'profile' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs max-w-2xl">
          <h2 className="font-heading text-sm font-extrabold text-[#142B4A]">Dispatch Capabilities &amp; Documents</h2>
          <div className="space-y-2">
            <label className="flex items-center gap-2 font-bold text-[#142B4A] cursor-pointer">
              <input
                type="checkbox"
                checked={ownedProvider.supports_same_day}
                onChange={(e) => updateLogisticsProvider(ownedProvider.id, { supports_same_day: e.target.checked })}
              />
              <span>Same-Day Delivery Active</span>
            </label>
            <label className="flex items-center gap-2 font-bold text-[#142B4A] cursor-pointer">
              <input
                type="checkbox"
                checked={ownedProvider.supports_interstate}
                onChange={(e) => updateLogisticsProvider(ownedProvider.id, { supports_interstate: e.target.checked })}
              />
              <span>Interstate Freight &amp; Parcels Active</span>
            </label>
            <label className="flex items-center gap-2 font-bold text-emerald-700 cursor-pointer">
              <input
                type="checkbox"
                checked={ownedProvider.supports_pod}
                onChange={(e) => updateLogisticsProvider(ownedProvider.id, { supports_pod: e.target.checked })}
              />
              <span>Support Seller-Authorized Pay on Delivery (POD Cash/POS/Transfer)</span>
            </label>
          </div>
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="font-bold text-slate-600">Submitted Verification Documents ({ownedProvider.documents.length})</div>
            {ownedProvider.documents.map((d) => (
              <div key={d.id} className="flex justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <span>
                  {d.doc_type}: <strong>{d.doc_number}</strong>
                </span>
                <span className="uppercase font-bold text-[10px] text-[#142B4A]">{d.verification_status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: REVIEWS & REPLIES */}
      {activeTab === 'reviews' && (
        <div className="space-y-3 text-xs">
          {providerReviews.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
              No customer delivery reviews yet.
            </div>
          ) : (
            providerReviews.map((rev) => (
              <div key={rev.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <strong className="text-[#142B4A]">{rev.customer_name}</strong>
                  <span className="font-bold text-[#F47B20] inline-flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-[#F47B20]" />
                    {rev.overall_rating.toFixed(1)}
                  </span>
                </div>
                <p className="text-slate-700">{rev.comment}</p>
                {rev.provider_reply ? (
                  <div className="p-2.5 rounded-lg bg-slate-50 text-slate-600">
                    <strong>Your Reply:</strong> {rev.provider_reply}
                  </div>
                ) : (
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={replyDrafts[rev.id] || ''}
                      onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                      placeholder="Write a polite reply..."
                      className="flex-1 px-3 py-2 rounded-lg border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if ((replyDrafts[rev.id] || '').trim()) {
                          replyToLogisticsReview(rev.id, replyDrafts[rev.id].trim());
                        }
                      }}
                      className="px-4 py-2 rounded-lg bg-[#142B4A] text-white font-bold"
                    >
                      Reply
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Custom Quote Modal */}
      {quoteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-extrabold text-[#142B4A]">
                Send Quote for {quoteTarget.booking_reference}
              </h3>
              <button type="button" onClick={() => setQuoteTarget(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="number"
              value={quoteAmount}
              onChange={(e) => setQuoteAmount(e.target.value)}
              placeholder="Delivery Fee (NGN)"
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
            />
            <input
              type="text"
              value={quoteNote}
              onChange={(e) => setQuoteNote(e.target.value)}
              placeholder="Quote notes / pickup schedule..."
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
            />
            <button
              type="button"
              onClick={() => {
                respondToLogisticsBooking(quoteTarget.id, 'quote', Number(quoteAmount) || 0, quoteNote);
                setQuoteTarget(null);
              }}
              className="w-full py-2.5 rounded-xl bg-[#F47B20] text-white font-bold"
            >
              Send Quotation to Requester
            </button>
          </div>
        </div>
      )}

      {/* Update Status + POD Modal */}
      {updateTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitStatusUpdate} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-extrabold text-[#142B4A]">
                Update {updateTarget.tracking_number}
              </h3>
              <button type="button" onClick={() => setUpdateTarget(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="font-bold text-slate-600 block mb-1">Shipment Stage</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-bold"
              >
                {SHIPMENT_TRACKING_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              value={eventLocation}
              onChange={(e) => setEventLocation(e.target.value)}
              placeholder="Current Checkpoint / Hub Location *"
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
            <input
              type="text"
              value={eventNote}
              onChange={(e) => setEventNote(e.target.value)}
              placeholder="Status note for customer..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />

            {nextStatus === 'Delivered' && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                <div className="font-extrabold text-emerald-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Proof of Delivery Verification</span>
                </div>
                <input
                  type="text"
                  value={podOtpInput}
                  onChange={(e) => setPodOtpInput(e.target.value)}
                  placeholder={`Recipient 6-Digit Delivery OTP (${updateTarget.delivery_otp}) *`}
                  required
                  className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white font-mono"
                />
                <input
                  type="text"
                  value={podDeliveredTo}
                  onChange={(e) => setPodDeliveredTo(e.target.value)}
                  placeholder="Received By Name"
                  className="w-full px-3 py-2 rounded-lg border border-emerald-200 bg-white"
                />
                <input
                  type="text"
                  value={podSignature}
                  onChange={(e) => setPodSignature(e.target.value)}
                  placeholder="Recipient Signature / Initials"
                  className="w-full px-3 py-2 rounded-lg border border-emerald-200 bg-white"
                />
                <input
                  type="url"
                  value={podPhotoUrl}
                  onChange={(e) => setPodPhotoUrl(e.target.value)}
                  placeholder="POD Photo URL (Optional)"
                  className="w-full px-3 py-2 rounded-lg border border-emerald-200 bg-white"
                />
                {updateTarget.is_pod && (
                  <div>
                    <label className="font-bold text-emerald-900 block mb-1">
                      POD Payment Collected (₦{updateTarget.pod_amount_to_collect.toLocaleString()})
                    </label>
                    <select
                      value={podMethod}
                      onChange={(e) => setPodMethod(e.target.value as 'Cash' | 'POS' | 'Verified Transfer')}
                      className="w-full px-2.5 py-2 rounded-lg border border-emerald-300 bg-white font-bold"
                    >
                      <option value="Cash">Cash Collected</option>
                      <option value="POS">POS Terminal Payment</option>
                      <option value="Verified Transfer">Verified Bank Transfer</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#142B4A] text-white font-bold">
              Save Shipment Update
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
