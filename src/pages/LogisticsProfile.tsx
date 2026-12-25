import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Truck,
  MapPin,
  Clock,
  Star,
  CheckCircle2,
  ShieldCheck,
  ArrowLeft,
  Globe,
  X,
} from 'lucide-react';
import { useStore, calculateLogisticsPrice } from '../store';
import {
  NIGERIA_STATE_NAMES,
  getLGAsForState,
  PACKAGE_TYPES,
  PACKAGE_WEIGHT_BRACKETS,
} from '../data/nigeriaLocations';
import { LogisticsBooking } from '../types';

export default function LogisticsProfile() {
  const { slug } = useParams<{ slug: string }>();
  const {
    logisticsProviders,
    logisticsReviews,
    user,
    isAuthenticated,
    createLogisticsBooking,
    addToast,
  } = useStore();

  const provider = useMemo(
    () => logisticsProviders.find((p) => p.slug === slug),
    [logisticsProviders, slug]
  );

  const reviews = useMemo(
    () => (provider ? logisticsReviews.filter((r) => r.provider_id === provider.id) : []),
    [logisticsReviews, provider]
  );

  const [showBookModal, setShowBookModal] = useState(false);
  const [pickupState, setPickupState] = useState(provider?.state || 'Lagos');
  const [pickupLga, setPickupLga] = useState(provider?.lga || '');
  const [pickupAddress, setPickupAddress] = useState('');
  const [deliveryState, setDeliveryState] = useState(provider?.state || 'Lagos');
  const [deliveryLga, setDeliveryLga] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [senderName, setSenderName] = useState(isAuthenticated ? user.full_name : '');
  const [senderPhone, setSenderPhone] = useState(isAuthenticated ? user.phone || '' : '');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [packageType, setPackageType] = useState<string>(PACKAGE_TYPES[0]);
  const [weightBracket, setWeightBracket] = useState<string>(PACKAGE_WEIGHT_BRACKETS[0]);
  const [urgency, setUrgency] = useState<LogisticsBooking['urgency']>('Standard');
  const [packageDesc, setPackageDesc] = useState('');
  const [submittedBooking, setSubmittedBooking] = useState<LogisticsBooking | null>(null);

  if (!provider) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center space-y-4">
        <Truck className="w-12 h-12 text-slate-300 mx-auto" />
        <h1 className="font-heading text-2xl font-extrabold text-[#142B4A]">
          Logistics Partner Not Found
        </h1>
        <Link to="/logistics" className="inline-flex items-center gap-2 text-xs font-bold text-[#F47B20]">
          <ArrowLeft className="w-4 h-4" />
          <span>Return to National Logistics Directory</span>
        </Link>
      </div>
    );
  }

  const estimate = calculateLogisticsPrice(
    provider,
    pickupState,
    pickupLga,
    deliveryState,
    deliveryLga,
    urgency,
    weightBracket
  );

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickupAddress.trim() || !deliveryAddress.trim() || !senderName.trim() || !recipientName.trim() || !packageDesc.trim()) {
      addToast('Please fill in pickup, delivery, recipient, and package descriptions.', 'error');
      return;
    }
    const bk = createLogisticsBooking({
      providerId: provider.id,
      requesterRole: user.role === 'seller' ? 'seller' : 'customer',
      requesterName: senderName.trim(),
      requesterPhone: senderPhone.trim(),
      requesterEmail: user.email,
      pickupState,
      pickupLga,
      pickupAddress: pickupAddress.trim(),
      deliveryState,
      deliveryLga,
      deliveryAddress: deliveryAddress.trim(),
      recipientName: recipientName.trim(),
      recipientPhone: recipientPhone.trim(),
      packageType,
      packageDescription: packageDesc.trim(),
      weightBracket,
      urgency,
      preferredPickupDate: new Date().toISOString().slice(0, 10),
    });
    setSubmittedBooking(bk);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      <Link to="/logistics" className="inline-flex items-center gap-1.5 text-xs font-bold text-[#142B4A] hover:text-[#F47B20]">
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Logistics Marketplace</span>
      </Link>

      {/* Profile Header */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {provider.cover_url && (
          <img src={provider.cover_url} alt={provider.company_name} className="w-full h-40 sm:h-48 object-cover bg-slate-100" />
        )}
        <div className="p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <img
              src={provider.logo_url || provider.profile_photo_url || 'https://ui-avatars.com/api/?name=LGS&background=142B4A&color=fff'}
              alt={provider.company_name}
              className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
            />
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-xl sm:text-2xl font-extrabold text-[#142B4A]">
                  {provider.company_name}
                </h1>
                {provider.is_verified && (
                  <span className="px-2.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified Partner
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#F47B20]" />
                  {provider.lga ? `${provider.lga}, ` : ''}
                  {provider.state}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#142B4A]" />
                  {provider.working_hours}
                </span>
                <span className="inline-flex items-center gap-1 font-bold text-[#142B4A]">
                  <Star className="w-3.5 h-3.5 fill-[#F47B20] text-[#F47B20]" />
                  {provider.rating.toFixed(1)} ({provider.reviews_count} reviews)
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">{provider.description}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSubmittedBooking(null);
              setShowBookModal(true);
            }}
            className="px-6 py-3 rounded-xl bg-[#F47B20] hover:bg-[#dd6c18] text-white text-xs sm:text-sm font-extrabold min-h-[46px] shrink-0"
          >
            Book Delivery / Request Quote
          </button>
        </div>
      </div>

      {/* Coverage, Fleet & Pricing Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Categories, Vehicles & Badges */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
          <h2 className="font-heading text-sm font-extrabold text-[#142B4A]">Capabilities &amp; Fleet</h2>
          <div className="space-y-2">
            <div className="font-bold text-slate-500 uppercase text-[10px]">Capabilities</div>
            <div className="flex flex-wrap gap-1.5">
              {provider.supports_same_day && (
                <span className="px-2.5 py-1 rounded bg-orange-50 text-[#F47B20] font-bold">Same-Day</span>
              )}
              {provider.supports_interstate && (
                <span className="px-2.5 py-1 rounded bg-slate-100 text-[#142B4A] font-bold">Interstate</span>
              )}
              {provider.supports_pod && (
                <span className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 font-bold">Pay on Delivery (POD)</span>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-slate-500 uppercase text-[10px]">Fleet Types</div>
            <div className="flex flex-wrap gap-1.5">
              {provider.vehicle_types.map((v) => (
                <span key={v} className="px-2.5 py-1 rounded bg-[#F3F5F8] text-[#142B4A] font-semibold">
                  {v}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-bold text-slate-500 uppercase text-[10px]">Categories</div>
            <div className="flex flex-wrap gap-1.5">
              {provider.categories.map((c) => (
                <span key={c} className="px-2 py-0.5 rounded border border-slate-200 text-slate-600">
                  {c}
                </span>
              ))}
            </div>
          </div>

          {provider.website_url && (
            <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 text-[#142B4A] font-semibold">
              <Globe className="w-3.5 h-3.5 text-[#F47B20]" />
              <span>{provider.website_url}</span>
            </div>
          )}
        </div>

        {/* Center: Active Coverage Corridors */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
          <h2 className="font-heading text-sm font-extrabold text-[#142B4A]">
            Verified Coverage Routes ({provider.service_coverage.length})
          </h2>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {provider.service_coverage.map((cov) => (
              <div key={cov.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-[#142B4A]">
                    {cov.coverage_scope === 'nationwide'
                      ? 'Nationwide (All 36 States + FCT Abuja)'
                      : cov.coverage_scope === 'interstate'
                      ? `${cov.origin_state} <-> ${cov.destination_state}`
                      : cov.origin_lga
                      ? `${cov.origin_lga}, ${cov.origin_state}`
                      : `${cov.origin_state} State`}
                  </div>
                  <div className="text-[11px] text-slate-500 uppercase">{cov.coverage_scope.replace('_', ' ')}</div>
                </div>
                <span className="text-[11px] font-bold text-[#F47B20] shrink-0">{cov.estimated_eta}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Transparent Pricing Table */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
          <h2 className="font-heading text-sm font-extrabold text-[#142B4A]">Published Rate Schedule</h2>
          <div className="space-y-2">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Within City / LGA</span>
              <strong className="text-[#142B4A] tabular-nums">
                {provider.pricing.within_city_price ? `₦${provider.pricing.within_city_price.toLocaleString()}` : 'Quote Required'}
              </strong>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Within State</span>
              <strong className="text-[#142B4A] tabular-nums">
                {provider.pricing.within_state_price ? `₦${provider.pricing.within_state_price.toLocaleString()}` : 'Quote Required'}
              </strong>
            </div>
            {typeof provider.pricing.same_day_fee === 'number' && provider.pricing.same_day_fee > 0 && (
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Same-Day Surcharge</span>
                <strong className="text-[#142B4A] tabular-nums">+₦{provider.pricing.same_day_fee.toLocaleString()}</strong>
              </div>
            )}
            {typeof provider.pricing.express_fee === 'number' && provider.pricing.express_fee > 0 && (
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Express Surcharge</span>
                <strong className="text-[#142B4A] tabular-nums">+₦{provider.pricing.express_fee.toLocaleString()}</strong>
              </div>
            )}
          </div>

          {provider.pricing.interstate_routes.length > 0 && (
            <div className="pt-2 space-y-1.5">
              <div className="font-bold text-slate-500 uppercase text-[10px]">Fixed Interstate Corridors</div>
              {provider.pricing.interstate_routes.map((ir) => (
                <div key={ir.id} className="flex justify-between text-xs py-1">
                  <span className="text-slate-700">
                    {ir.origin_state} &harr; {ir.destination_state}
                  </span>
                  <strong className="text-[#142B4A] tabular-nums">₦{ir.price_ngn.toLocaleString()}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Reviews */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <h2 className="font-heading text-base font-extrabold text-[#142B4A]">
          Verified Customer Delivery Reviews ({reviews.length})
        </h2>
        {reviews.length === 0 ? (
          <div className="text-xs text-slate-500 py-4">No delivery reviews submitted for this partner yet.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {reviews.map((rev) => (
              <div key={rev.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <strong className="text-[#142B4A]">{rev.customer_name}</strong>
                  <span className="inline-flex items-center gap-1 font-bold text-[#F47B20]">
                    <Star className="w-3.5 h-3.5 fill-[#F47B20]" />
                    {rev.overall_rating.toFixed(1)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 flex gap-3">
                  <span>Speed: {rev.speed_rating}/5</span>
                  <span>Communication: {rev.communication_rating}/5</span>
                  <span>Handling: {rev.handling_rating}/5</span>
                </div>
                <p className="text-slate-700">{rev.comment}</p>
                {rev.provider_reply && (
                  <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-600">
                    <strong className="text-[#142B4A]">Partner Reply:</strong> {rev.provider_reply}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Direct Booking Modal */}
      {showBookModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-heading text-base font-extrabold text-[#142B4A]">
                  Book {provider.company_name}
                </h3>
                <div className="text-xs text-slate-500">
                  Estimate: <strong className="text-[#F47B20]">{estimate.label}</strong> • ETA: {estimate.eta}
                </div>
              </div>
              <button type="button" onClick={() => setShowBookModal(false)} className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            {submittedBooking ? (
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
                  <div className="font-extrabold text-emerald-800 text-sm flex items-center gap-1.5">
                    <ShieldCheck className="w-5 h-5" />
                    <span>Booking Request Created</span>
                  </div>
                  <div>
                    Tracking Number: <strong className="font-mono">{submittedBooking.tracking_number}</strong>
                  </div>
                  <div>
                    Delivery OTP: <strong className="font-mono">{submittedBooking.delivery_otp}</strong>
                  </div>
                </div>
                <Link
                  to={`/track?tracking=${encodeURIComponent(submittedBooking.tracking_number)}`}
                  className="w-full py-3 rounded-xl bg-[#142B4A] text-white font-bold inline-flex items-center justify-center"
                >
                  Open Live Shipment Tracker
                </Link>
              </div>
            ) : (
              <form onSubmit={handleBook} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={pickupState}
                    onChange={(e) => {
                      setPickupState(e.target.value);
                      setPickupLga('');
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {NIGERIA_STATE_NAMES.map((s) => (
                      <option key={s} value={s}>
                        Pickup: {s}
                      </option>
                    ))}
                  </select>
                  <select
                    value={pickupLga}
                    onChange={(e) => setPickupLga(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="">Pickup LGA</option>
                    {getLGAsForState(pickupState).map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="Pickup Street Address *"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={deliveryState}
                    onChange={(e) => {
                      setDeliveryState(e.target.value);
                      setDeliveryLga('');
                    }}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {NIGERIA_STATE_NAMES.map((s) => (
                      <option key={s} value={s}>
                        Drop-off: {s}
                      </option>
                    ))}
                  </select>
                  <select
                    value={deliveryLga}
                    onChange={(e) => setDeliveryLga(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="">Drop-off LGA</option>
                    {getLGAsForState(deliveryState).map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Delivery Street Address *"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    placeholder="Sender Name *"
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    type="tel"
                    required
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    placeholder="Sender Phone *"
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Recipient Name *"
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    type="tel"
                    required
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    placeholder="Recipient Phone *"
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={packageType}
                    onChange={(e) => setPackageType(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {PACKAGE_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                  <select
                    value={weightBracket}
                    onChange={(e) => setWeightBracket(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {PACKAGE_WEIGHT_BRACKETS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as LogisticsBooking['urgency'])}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="Standard">Standard</option>
                    <option value="Express">Express</option>
                    <option value="Same-Day">Same-Day</option>
                    <option value="Scheduled">Scheduled</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={packageDesc}
                  onChange={(e) => setPackageDesc(e.target.value)}
                  placeholder="Package description *"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
                <button type="submit" className="w-full py-3 rounded-xl bg-[#F47B20] text-white font-extrabold min-h-[44px]">
                  {estimate.pricingMode === 'fixed' ? `Confirm Booking (${estimate.label})` : 'Send Quote Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
