import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  CheckCircle2,
  Store as StoreIcon,
  AlertCircle,
  ArrowRight,
  PackageCheck,
  Truck,
  Banknote,
  MessageSquare,
  Copy,
  Send,
  KeyRound,
} from 'lucide-react';
import {
  useStore,
  doesProviderCoverRoute,
  calculateLogisticsPrice,
} from '../store';
import { formatCurrency } from '../lib/utils';
import { Order } from '../types';
import { NIGERIA_STATE_NAMES, getLGAsForState } from '../data/nigeriaLocations';
import { PolicyAcceptanceGate } from '../components/PolicyAcceptanceGate';

export default function Checkout() {
  const {
    cart,
    stores,
    user,
    isAuthenticated,
    currency,
    discountPercentage,
    promoCode,
    logisticsProviders,
    createOrder,
    createLogisticsBooking,
    ensureOrderConversation,
    sendConversationMessage,
    hasAcceptedRequiredPolicies,
    addToast,
  } = useStore();

  const [isGuest, setIsGuest] = useState(!isAuthenticated);
  const [fullName, setFullName] = useState(isAuthenticated ? user.full_name : '');
  const [email, setEmail] = useState(isAuthenticated ? user.email || '' : '');
  const [phone, setPhone] = useState(isAuthenticated ? user.phone || '' : '');
  const [street, setStreet] = useState(isAuthenticated ? user.delivery_address || '' : '');
  const [stateRegion, setStateRegion] = useState('Lagos');
  const [city, setCity] = useState('Ikeja');
  const [notes, setNotes] = useState('');
  const [allowPublicNotification, setAllowPublicNotification] = useState(
    user.allow_public_order_notifications !== false
  );

  // Logistics Delivery Selection
  const [deliveryMode, setDeliveryMode] = useState<'seller' | 'logistics_provider'>('seller');
  const [selectedProviderId, setSelectedProviderId] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [linkedTracking, setLinkedTracking] = useState<string>('');
  const [ownerMsgDraft, setOwnerMsgDraft] = useState('');
  const [ownerMsgSent, setOwnerMsgSent] = useState(false);

  const availableLgas = useMemo(() => getLGAsForState(stateRegion), [stateRegion]);

  // Primary pickup state derived from first physical seller store
  const primaryStore = useMemo(() => {
    const firstPhysical = cart.find((i) => !i.product.is_digital);
    if (!firstPhysical) return stores[0];
    return stores.find((s) => s.id === firstPhysical.product.store_id) || stores[0];
  }, [cart, stores]);

  const pickupStateEstimate = useMemo(() => {
    const loc = (primaryStore?.location || 'Lagos').toLowerCase();
    const matched = NIGERIA_STATE_NAMES.find((s) => loc.includes(s.toLowerCase()));
    return matched || 'Lagos';
  }, [primaryStore]);

  const hasPhysicalItems = useMemo(() => cart.some((i) => !i.product.is_digital), [cart]);

  // Verified logistics providers strictly matching route
  const routeProviders = useMemo(() => {
    return logisticsProviders.filter(
      (p) =>
        p.is_verified &&
        p.status === 'active' &&
        doesProviderCoverRoute(p, pickupStateEstimate, '', stateRegion, city)
    );
  }, [logisticsProviders, pickupStateEstimate, stateRegion, city]);

  const selectedProvider = useMemo(
    () => routeProviders.find((p) => p.id === selectedProviderId) || routeProviders[0],
    [routeProviders, selectedProviderId]
  );

  const selectedProviderQuote = useMemo(() => {
    if (!selectedProvider) return null;
    return calculateLogisticsPrice(selectedProvider, pickupStateEstimate, '', stateRegion, city);
  }, [selectedProvider, pickupStateEstimate, stateRegion, city]);

  const sellerGroups = useMemo(() => {
    const map = new Map<string, { storeId: string; storeName: string; deliveryFee: number; subtotal: number; count: number }>();
    for (const item of cart) {
      const storeId = item.product.store_id || 'st-1';
      const st = stores.find((s) => s.id === storeId);
      const lineTotal = (item.product.discount_price || item.product.price) * item.quantity;
      const df = item.product.is_digital ? 0 : st?.delivery_fee ?? item.product.delivery_fee ?? 1500;
      if (!map.has(storeId)) {
        map.set(storeId, { storeId, storeName: st?.name || 'Verified Seller', deliveryFee: df, subtotal: 0, count: 0 });
      }
      const entry = map.get(storeId)!;
      entry.subtotal += lineTotal;
      entry.count += item.quantity;
    }
    return Array.from(map.values());
  }, [cart, stores]);

  const subtotal = sellerGroups.reduce((s, g) => s + g.subtotal, 0);
  const sellerDefaultShipping = sellerGroups.reduce((s, g) => s + g.deliveryFee, 0);

  const shippingTotal = useMemo(() => {
    if (!hasPhysicalItems) return 0;
    if (deliveryMode === 'logistics_provider' && selectedProviderQuote) {
      return selectedProviderQuote.pricingMode === 'fixed' && selectedProviderQuote.amountNgn
        ? selectedProviderQuote.amountNgn
        : sellerDefaultShipping;
    }
    return sellerDefaultShipping;
  }, [hasPhysicalItems, deliveryMode, selectedProviderQuote, sellerDefaultShipping]);

  const discountAmount = Math.round((subtotal * discountPercentage) / 100);
  const totalAmount = Math.max(0, subtotal - discountAmount + shippingTotal);

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!fullName.trim() || !phone.trim() || !street.trim()) {
      setFormError('Please fill in your full name, phone number, and street delivery address.');
      return;
    }

    const requiredCheckoutPolicies: Array<'general_terms' | 'privacy_policy' | 'buyer_policy' | 'refund_policy'> = [
      'general_terms',
      'privacy_policy',
      'buyer_policy',
      'refund_policy',
    ];
    if (!hasAcceptedRequiredPolicies(requiredCheckoutPolicies)) {
      setFormError('Please review and accept the required Mega Store policies before placing your order.');
      return;
    }

    setIsSubmitting(true);
    try {
      const resolvedEmail = email.trim() || user.email || `guest-${phone.replace(/[^\d]/g, '').slice(-8) || Date.now()}@megastore.com`;
      let createdBookingId: string | undefined;
      let trackingCode = '';

      if (hasPhysicalItems && deliveryMode === 'logistics_provider' && selectedProvider) {
        const booking = createLogisticsBooking({
          providerId: selectedProvider.id,
          requesterRole: 'customer',
          requesterName: fullName.trim(),
          requesterPhone: phone.trim(),
          requesterEmail: resolvedEmail,
          pickupState: pickupStateEstimate,
          pickupLga: '',
          pickupAddress: primaryStore?.location || 'Verified Merchant Store Hub',
          pickupContactName: primaryStore?.name || 'Seller Dispatch',
          pickupContactPhone: primaryStore?.contact_phone || phone.trim(),
          deliveryState: stateRegion,
          deliveryLga: city,
          deliveryAddress: street.trim(),
          recipientName: fullName.trim(),
          recipientPhone: phone.trim(),
          packageType: 'Parcel & Documents',
          packageDescription: cart.map((c) => `${c.product.title} x${c.quantity}`).join(', '),
          weightBracket: 'Medium (5kg - 15kg)',
          urgency: 'Standard',
          preferredPickupDate: new Date().toISOString().slice(0, 10),
          notes: notes.trim() || undefined,
          isPod: true,
          podAuthorizedBySeller: true,
          podAmountToCollect: totalAmount,
          podCollectionMethod: 'Cash',
        });
        createdBookingId = booking.id;
        trackingCode = booking.tracking_number;
        setLinkedTracking(trackingCode);
      }

      const order = createOrder({
        customer_id: isGuest ? undefined : user.id,
        customer_name: fullName.trim(),
        customer_phone: phone.trim(),
        customer_email: resolvedEmail,
        is_guest: isGuest,
        items: cart,
        status: 'pending_payment',
        subtotal,
        total_amount: totalAmount,
        delivery_fee: shippingTotal,
        discount_amount: discountAmount,
        coupon_code: promoCode || undefined,
        shipping_address: {
          street: street.trim(),
          city: city.trim(),
          lga: city.trim(),
          state: stateRegion.trim(),
          instructions: notes.trim(),
        },
        delivery_instructions: notes.trim(),
        payment_method: 'pay_on_delivery',
        payment_reference: `MGS-COD-${Date.now().toString().slice(-6)}`,
        payment_status: 'pending',
        delivery_mode: deliveryMode === 'logistics_provider' ? 'logistics_provider' : 'seller',
        logistics_booking_id: createdBookingId,
        logistics_provider_id: deliveryMode === 'logistics_provider' ? selectedProvider?.id : undefined,
        is_pod: true,
        pod_amount_to_collect: totalAmount,
        pod_collection_status: 'pending',
        tracking_number: trackingCode || undefined,
        courier_name: deliveryMode === 'logistics_provider' ? selectedProvider?.company_name : undefined,
        allow_public_notification: allowPublicNotification,
        customer_city_state: `${city.trim()}, ${stateRegion.trim()}`,
      });

      setCompletedOrder(order);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendDirectOwnerMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completedOrder || !ownerMsgDraft.trim()) return;
    const conv = ensureOrderConversation(completedOrder);
    sendConversationMessage(
      conv.id,
      'customer',
      ownerMsgDraft.trim(),
      'custom',
      completedOrder.customer_name
    );
    setOwnerMsgDraft('');
    setOwnerMsgSent(true);
    addToast('Your message has been delivered to the Store Owner!', 'success', 'Message Sent');
  };

  if (completedOrder) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#16A36A] flex items-center justify-center shrink-0">
                <PackageCheck className="w-7 h-7" />
              </div>
              <div>
                <h1 className="font-heading text-xl sm:text-2xl font-extrabold text-[#17202B]">
                  Order Sent to Store Owner!
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  No online payment required. You pay <strong className="text-[#142B4A]">{formatCurrency(completedOrder.total_amount, currency)}</strong> only after receiving your order.
                </p>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-full bg-amber-100 text-amber-900 font-extrabold text-[11px] uppercase">
              Payment Status: UNPAID (Pay After Delivery)
            </span>
          </div>

          {/* Automatically Generated Codes Card */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#142B4A] text-white space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-orange-300">
              <KeyRound className="w-4 h-4" />
              <span>Your Automatic Order &amp; Account Update Codes</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/10 border border-white/15 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] text-slate-300 uppercase">Order Code</div>
                  <div className="font-mono font-extrabold text-sm">{completedOrder.order_number}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(completedOrder.order_number);
                    addToast('Order code copied!', 'success');
                  }}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25"
                  aria-label="Copy Order Code"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-white/10 border border-white/15 flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] text-slate-300 uppercase">Delivery Code</div>
                  <div className="font-mono font-extrabold text-sm text-[#F47B20]">
                    {completedOrder.delivery_code || completedOrder.order_number.slice(-6)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const code = completedOrder.delivery_code || completedOrder.order_number.slice(-6);
                    navigator.clipboard.writeText(code);
                    addToast('Delivery code copied!', 'success');
                  }}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25"
                  aria-label="Copy Delivery Code"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-white/10 border border-white/15">
                <div className="text-[10px] text-slate-300 uppercase">Tracking Number</div>
                <div className="font-mono font-extrabold text-sm truncate">
                  {completedOrder.tracking_number || 'Pending'}
                </div>
              </div>
            </div>
            <p className="text-[11px] text-slate-200">
              Use these codes in <strong>My Account &rarr; My Orders</strong> anytime to see live confirmation, dispatch, and delivery updates from the Store Owner.
            </p>
          </div>

          {linkedTracking && (
            <div className="p-4 rounded-xl bg-orange-50 border border-orange-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-extrabold text-[#142B4A]">Linked National Logistics Tracking</div>
                <div className="font-mono font-bold text-[#F47B20]">{linkedTracking}</div>
              </div>
              <Link
                to={`/track?tracking=${encodeURIComponent(linkedTracking)}`}
                className="px-4 py-2 rounded-lg bg-[#142B4A] text-white font-bold"
              >
                Track Shipment Live
              </Link>
            </div>
          )}

          {/* Direct Message to Owner Right After Order */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F3F5F8] border border-slate-200 space-y-3 text-xs">
            <div className="font-extrabold text-sm text-[#142B4A] flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#F47B20]" />
              <span>Send a Message to the Store Owner</span>
            </div>
            <form onSubmit={handleSendDirectOwnerMessage} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={ownerMsgDraft}
                onChange={(e) => setOwnerMsgDraft(e.target.value)}
                placeholder="Ask about delivery time, confirm landmark, or add notes for the owner..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#142B4A]"
              />
              <button
                type="submit"
                disabled={!ownerMsgDraft.trim()}
                className="px-4 py-2.5 rounded-xl bg-[#F47B20] disabled:opacity-50 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send to Owner</span>
              </button>
            </form>
            {ownerMsgSent && (
              <div className="text-emerald-700 font-bold">
                Message sent! Open your account inbox anytime to view replies from the owner.
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Order Items &amp; Seller Breakdown ({completedOrder.sub_orders?.length || 1})
            </h2>
            {(completedOrder.sub_orders || []).map((so) => (
              <div key={so.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-[#142B4A]">{so.store_name}</div>
                  <div className="text-slate-500">
                    {so.items.map((i) => `${i.product.title} ×${i.quantity}`).join(', ')}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono font-bold text-[#17202B]">{so.tracking_number}</div>
                  <div className="text-slate-500 tabular-nums">{formatCurrency(so.subtotal + so.delivery_fee, currency)}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              to={`/account?tab=messages&order=${encodeURIComponent(completedOrder.order_number)}`}
              className="px-5 py-2.5 rounded-xl bg-[#F47B20] text-white text-xs font-bold inline-flex items-center gap-2"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Open Message Owner Chat</span>
            </Link>
            <Link
              to={`/account?tab=orders&code=${encodeURIComponent(completedOrder.order_number)}`}
              className="px-5 py-2.5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-2"
            >
              <span>View &amp; Update in My Account</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/explore"
              className="px-5 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-[#17202B]"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-heading text-2xl font-bold text-[#17202B]">Your cart is empty</h1>
        <Link to="/explore" className="inline-block px-5 py-2.5 rounded-xl bg-[#142B4A] text-white text-xs font-bold">
          Browse Products
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-extrabold text-[#17202B]">
          Pay After Delivery Checkout
        </h1>
        <p className="text-xs text-slate-500">
          Zero online payment required. Place your order now and pay only after physically receiving your items.
        </p>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Delivery Contact & Address */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-base text-[#17202B]">1. Delivery &amp; Contact Details</h2>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isGuest}
                  onChange={(e) => setIsGuest(e.target.checked)}
                />
                <span>Guest Checkout</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
                  placeholder="Enter recipient full name"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Phone / WhatsApp *</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
                  placeholder="+234..."
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Email Address (Optional)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
                  placeholder="you@example.com"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Delivery State / FCT *</label>
                <select
                  value={stateRegion}
                  onChange={(e) => {
                    const st = e.target.value;
                    setStateRegion(st);
                    setCity(getLGAsForState(st)[0] || st);
                  }}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#142B4A]"
                >
                  {NIGERIA_STATE_NAMES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">City / LGA *</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#142B4A]"
                >
                  {availableLgas.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Delivery Street Address *</label>
                <input
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
                  placeholder="House number, street & landmark"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="font-bold text-slate-700 block mb-1">Delivery Instructions (Optional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Landmark, gate code, or preferred delivery time"
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
              />
            </div>
          </div>

          {/* 2. Delivery & National Logistics Choice */}
          {hasPhysicalItems && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
              <h2 className="font-heading font-bold text-base text-[#17202B] flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#F47B20]" />
                <span>2. Choose Delivery Option ({pickupStateEstimate} &rarr; {stateRegion})</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setDeliveryMode('seller')}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    deliveryMode === 'seller'
                      ? 'border-[#142B4A] bg-slate-50 ring-1 ring-[#142B4A]'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="font-bold text-[#142B4A]">Owner / Store Standard Delivery</div>
                  <div className="text-slate-500 mt-0.5 tabular-nums">
                    Delivery Fee: {formatCurrency(sellerDefaultShipping, currency)}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDeliveryMode('logistics_provider')}
                  className={`p-4 rounded-xl border text-left transition-all ${
                    deliveryMode === 'logistics_provider'
                      ? 'border-[#F47B20] bg-orange-50/40 ring-1 ring-[#F47B20]'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="font-bold text-[#142B4A]">Mega Store Logistics Partner</div>
                  <div className="text-slate-500 mt-0.5">
                    {routeProviders.length} verified fleet(s) cover {pickupStateEstimate} &rarr; {stateRegion}
                  </div>
                </button>
              </div>

              {deliveryMode === 'logistics_provider' && (
                <div className="space-y-2.5">
                  {routeProviders.length === 0 ? (
                    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                      No partner currently lists fixed coverage from {pickupStateEstimate} to {stateRegion}. Use Store Standard Delivery or{' '}
                      <Link to="/logistics" className="underline font-bold">
                        request a custom logistics quote
                      </Link>
                      .
                    </div>
                  ) : (
                    routeProviders.map((prov) => {
                      const q = calculateLogisticsPrice(prov, pickupStateEstimate, '', stateRegion, city);
                      const isChosen = (selectedProvider?.id || '') === prov.id;
                      return (
                        <label
                          key={prov.id}
                          className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer ${
                            isChosen ? 'border-[#142B4A] bg-slate-50' : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <input
                              type="radio"
                              name="logistics_provider"
                              checked={isChosen}
                              onChange={() => setSelectedProviderId(prov.id)}
                              className="mt-1"
                            />
                            <div>
                              <div className="font-bold text-[#142B4A]">{prov.company_name}</div>
                              <div className="text-[11px] text-slate-500">
                                ETA: {q.eta} • Rating {prov.rating.toFixed(1)}
                              </div>
                            </div>
                          </div>
                          <span className="font-extrabold text-[#F47B20] tabular-nums">{q.label}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. Strict Pay After Delivery Payment Terms */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading font-bold text-base text-[#17202B] flex items-center gap-2">
                <Banknote className="w-4 h-4 text-[#16A36A]" />
                <span>{hasPhysicalItems ? '3.' : '2.'} Payment Method: Pay After Delivery Only</span>
              </h2>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase">
                No Upfront Payment
              </span>
            </div>

            <div className="p-4 rounded-xl border-2 border-emerald-600 bg-emerald-50/70 text-xs space-y-1.5">
              <div className="font-extrabold text-emerald-950 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Cash on Delivery / Pay After Physical Receipt</span>
              </div>
              <p className="text-emerald-800 leading-relaxed">
                No card details, deposits, or online transfers are collected at checkout. Your order is sent immediately to the Store Owner to review, confirm, and arrange delivery. You only pay <strong>{formatCurrency(totalAmount, currency)}</strong> after receiving your item.
              </p>
              <div className="text-[11px] font-bold text-amber-800">
                Initial Order Payment Status: UNPAID (Owner confirms PAID once delivery payment is completed)
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allowPublicNotification}
                onChange={(e) => setAllowPublicNotification(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#142B4A]"
              />
              <span>
                Allow my <strong>first name, city/state, and ordered item</strong> to appear in live order alerts on Mega Store (no phone number, email, or street address is ever shown).
              </span>
            </label>

            <PolicyAcceptanceGate
              policyKeys={['general_terms', 'privacy_policy', 'buyer_policy', 'refund_policy']}
              userEmail={email.trim() || user.email}
              title="Order Terms & Buyer Protection Policies"
              compact
            />

            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}
          </div>
        </div>

        {/* Summary & Place Order Panel */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 sticky top-24">
            <h2 className="font-heading font-bold text-base text-[#17202B]">Order Summary</h2>
            <div className="space-y-2.5 text-xs">
              {sellerGroups.map((g, i) => (
                <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-[#142B4A] flex items-center gap-1.5">
                      <StoreIcon className="w-3.5 h-3.5 text-[#F47B20]" />
                      <span>{g.storeName}</span>
                    </div>
                    <div className="text-slate-500">{g.count} item(s)</div>
                  </div>
                  <span className="font-bold text-[#17202B] tabular-nums">
                    {formatCurrency(g.subtotal, currency)}
                  </span>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Product Subtotal</span>
                <span className="font-bold tabular-nums">{formatCurrency(subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>
                  {deliveryMode === 'logistics_provider' && selectedProvider
                    ? `Logistics Fee (${selectedProvider.company_name})`
                    : 'Delivery Fee'}
                </span>
                <span className="font-bold tabular-nums">{formatCurrency(shippingTotal, currency)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#16A36A] font-semibold">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatCurrency(discountAmount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>Due Online Now</span>
                <span className="tabular-nums">{formatCurrency(0, currency)}</span>
              </div>
              <div className="pt-2 border-t border-slate-100 flex justify-between text-lg font-extrabold text-[#142B4A]">
                <span>Payable After Delivery</span>
                <span className="tabular-nums">{formatCurrency(totalAmount, currency)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 rounded-xl bg-[#F47B20] hover:opacity-95 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm min-h-[46px] cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isSubmitting ? 'Placing Order...' : 'Place Order — Pay After Delivery'}
              </span>
            </button>

            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <ShieldCheck className="w-4 h-4 text-[#16A36A] shrink-0" />
              <span>Order is saved immediately and forwarded to the Store Owner for delivery coordination.</span>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
