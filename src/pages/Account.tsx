import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  User,
  Package,
  Heart,
  LogOut,
  Truck,
  CheckCircle2,
  Store as StoreIcon,
  Shield,
  Save,
  Star,
  Flag,
  X,
  MessageSquare,
  Send,
  Check,
  CheckCheck,
  Search,
  MapPin,
  Copy,
  Clock,
  Megaphone,
} from 'lucide-react';
import { useStore } from '../store';
import { formatCurrency } from '../lib/utils';
import { LogisticsBooking, Order } from '../types';
import { MyAdvertisementsTab } from '../components/account/MyAdvertisementsTab';

type AccountTab = 'orders' | 'messages' | 'logistics' | 'ads' | 'reviews' | 'profile' | 'wishlist';

export default function Account() {
  const {
    user,
    isAuthenticated,
    orders,
    wishlist,
    currency,
    logisticsBookings,
    logisticsReviews,
    reviews,
    conversations,
    conversationMessages,
    sendConversationMessage,
    markConversationRead,
    ensureOrderConversation,
    lookupOrderByCode,
    updateUserProfile,
    loginUser,
    logoutUser,
    logoutOtherDevices,
    resendSupabaseVerification,
    confirmLogisticsBooking,
    addLogisticsReview,
    reportLogisticsProvider,
    markAllNotificationsRead,
    addToast,
  } = useStore();

  const [searchParams, setSearchParams] = useSearchParams();
  const paramTab = searchParams.get('tab') as AccountTab | null;
  const paramOrder = searchParams.get('order') || '';
  const paramCode = searchParams.get('code') || '';

  const [activeTab, setActiveTab] = useState<AccountTab>(
    paramTab && ['orders', 'messages', 'logistics', 'ads', 'reviews', 'profile', 'wishlist'].includes(paramTab)
      ? paramTab
      : 'orders'
  );

  useEffect(() => {
    if (paramTab && ['orders', 'messages', 'logistics', 'ads', 'reviews', 'profile', 'wishlist'].includes(paramTab)) {
      setActiveTab(paramTab);
    }
  }, [paramTab]);

  useEffect(() => {
    markAllNotificationsRead();
  }, [markAllNotificationsRead]);

  const [selectedConversationId, setSelectedConversationId] = useState<string>('');
  const [replyText, setReplyText] = useState('');
  const [codeLookupInput, setCodeLookupInput] = useState(paramCode);
  const [lookedUpOrder, setLookedUpOrder] = useState<Order | null>(null);
  const [lookingUpCode, setLookingUpCode] = useState(false);
  const [codeLookupError, setCodeLookupError] = useState('');

  useEffect(() => {
    if (!paramCode) return;
    let cancelled = false;
    setCodeLookupInput(paramCode);
    setLookingUpCode(true);
    setCodeLookupError('');
    lookupOrderByCode(paramCode).then((found) => {
      if (cancelled) return;
      setLookingUpCode(false);
      if (found) {
        setLookedUpOrder(found);
      } else {
        setCodeLookupError(`No order found matching code "${paramCode}".`);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [paramCode, lookupOrderByCode]);

  const handleCodeLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeLookupInput.trim();
    if (!cleaned) return;
    setLookingUpCode(true);
    setCodeLookupError('');
    const found = await lookupOrderByCode(cleaned);
    setLookingUpCode(false);
    if (found) {
      setLookedUpOrder(found);
      setSearchParams({ tab: 'orders', code: found.order_number });
      addToast(`Loaded live updates for ${found.order_number}.`, 'success');
    } else {
      setLookedUpOrder(null);
      setCodeLookupError(`No order matched "${cleaned}". Check your Order Code, 6-digit Delivery Code, or Tracking Number.`);
    }
  };

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [fullName, setFullName] = useState(user.full_name || '');
  const [email, setEmail] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [deliveryAddress, setDeliveryAddress] = useState(user.delivery_address || '');
  const [allowPublicAlerts, setAllowPublicAlerts] = useState(
    user.allow_public_order_notifications !== false
  );

  // Review Logistics Provider Modal
  const [reviewBooking, setReviewBooking] = useState<LogisticsBooking | null>(null);
  const [revSpeed, setRevSpeed] = useState(5);
  const [revComm, setRevComm] = useState(5);
  const [revHandling, setRevHandling] = useState(5);
  const [revComment, setRevComment] = useState('');

  // Report Provider Modal
  const [reportBooking, setReportBooking] = useState<LogisticsBooking | null>(null);
  const [repReason, setRepReason] = useState('Delayed Delivery');
  const [repDetails, setRepDetails] = useState('');

  const myOrders = React.useMemo(() => {
    const base = isAuthenticated
      ? orders.filter(
          (o) =>
            o.customer_email === user.email ||
            o.customer_id === user.id ||
            (lookedUpOrder && o.id === lookedUpOrder.id) ||
            (paramCode &&
              (o.order_number.toLowerCase() === paramCode.toLowerCase() ||
                (o.delivery_code || '').toLowerCase() === paramCode.toLowerCase() ||
                (o.tracking_number || '').toLowerCase() === paramCode.toLowerCase()))
        )
      : orders;

    if (lookedUpOrder && !base.some((o) => o.id === lookedUpOrder.id)) {
      return [lookedUpOrder, ...base];
    }
    return base;
  }, [orders, isAuthenticated, user.email, user.id, lookedUpOrder, paramCode]);

  const myConversations = React.useMemo(() => {
    return conversations
      .filter((c) => {
        if (paramOrder && c.order_number?.toLowerCase() === paramOrder.toLowerCase()) {
          return true;
        }
        if (lookedUpOrder && (c.order_id === lookedUpOrder.id || c.order_number === lookedUpOrder.order_number)) {
          return true;
        }
        if (!isAuthenticated) {
          return myOrders.some((o) => o.order_number === c.order_number || o.id === c.order_id);
        }
        return (
          c.customer_id === user.id ||
          (user.email && c.customer_email?.toLowerCase() === user.email.toLowerCase()) ||
          myOrders.some((o) => o.order_number === c.order_number || o.id === c.order_id)
        );
      })
      .sort((a, b) => new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime());
  }, [conversations, isAuthenticated, user.id, user.email, myOrders, paramOrder, lookedUpOrder]);

  useEffect(() => {
    if (!paramOrder) return;
    const matched = conversations.find((c) => c.order_number?.toLowerCase() === paramOrder.toLowerCase());
    if (matched) {
      setSelectedConversationId(matched.id);
    } else {
      const matchedOrder = orders.find((o) => o.order_number.toLowerCase() === paramOrder.toLowerCase());
      if (matchedOrder) {
        const ensured = ensureOrderConversation(matchedOrder);
        setSelectedConversationId(ensured.id);
      }
    }
  }, [paramOrder, conversations, orders, ensureOrderConversation]);

  const unreadCustomerCount = myConversations.reduce((sum, c) => sum + (c.unread_customer_count || 0), 0);

  const activeConversation = React.useMemo(
    () => myConversations.find((c) => c.id === selectedConversationId) || myConversations[0] || null,
    [myConversations, selectedConversationId]
  );

  const activeThreadMessages = React.useMemo(() => {
    if (!activeConversation) return [];
    return conversationMessages
      .filter((m) => m.conversation_id === activeConversation.id)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [conversationMessages, activeConversation]);

  useEffect(() => {
    if (activeTab === 'messages' && activeConversation && activeConversation.unread_customer_count > 0) {
      markConversationRead(activeConversation.id, 'customer');
    }
  }, [activeTab, activeConversation, markConversationRead]);

  const myLogisticsBookings = isAuthenticated
    ? logisticsBookings.filter(
        (b) =>
          b.customer_id === user.id ||
          (user.email && b.requester_email?.toLowerCase() === user.email.toLowerCase()) ||
          b.requester_name.toLowerCase() === user.full_name.toLowerCase()
      )
    : logisticsBookings;

  const selectTab = (t: AccountTab) => {
    setActiveTab(t);
    setSearchParams({ tab: t });
  };

  const handleOpenOrderChat = (order: typeof orders[number]) => {
    const conv = ensureOrderConversation(order);
    setSelectedConversationId(conv.id);
    selectTab('messages');
  };

  const handleSendCustomerReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConversation || !replyText.trim()) return;
    sendConversationMessage(
      activeConversation.id,
      'customer',
      replyText.trim(),
      'custom',
      user.full_name || activeConversation.customer_name || 'Customer'
    );
    setReplyText('');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateUserProfile({
      full_name: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      delivery_address: deliveryAddress.trim(),
      allow_public_order_notifications: allowPublicAlerts,
    });
    addToast('Customer profile and privacy preferences updated.', 'success');
  };

  const handleSubmitLogisticsReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewBooking) return;
    const overall = Number(((revSpeed + revComm + revHandling) / 3).toFixed(1));
    addLogisticsReview({
      provider_id: reviewBooking.provider_id,
      booking_id: reviewBooking.id,
      customer_name: user.full_name || reviewBooking.requester_name,
      overall_rating: overall,
      speed_rating: revSpeed,
      communication_rating: revComm,
      handling_rating: revHandling,
      comment: revComment.trim() || 'Reliable and timely dispatch service.',
    });
    setReviewBooking(null);
    setRevComment('');
  };

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportBooking) return;
    reportLogisticsProvider({
      provider_id: reportBooking.provider_id,
      provider_name: reportBooking.provider_name,
      booking_id: reportBooking.id,
      reporter_name: user.full_name || reportBooking.requester_name,
      reason: repReason,
      details: repDetails.trim() || 'Issue reported from customer logistics panel.',
    });
    setReportBooking(null);
    setRepDetails('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#142B4A] text-white font-extrabold text-xl flex items-center justify-center">
            {(user.full_name || 'G').charAt(0).toUpperCase()}
          </div>
          <div>
            <h1 className="font-heading text-xl font-extrabold text-[#17202B]">
              {isAuthenticated ? user.full_name : 'Customer Account & Order Tracker'}
            </h1>
            <p className="text-xs text-slate-500">
              {isAuthenticated
                ? `${user.email || user.phone} • Role: ${user.role.replace('_', ' ')}`
                : 'Sign in for personalized order tracking or inspect active shipments below.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {user.role === 'logistics_provider' ? (
            <Link
              to="/logistics/dashboard"
              className="px-3.5 py-2 rounded-lg bg-[#F47B20] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Logistics Partner Dashboard</span>
            </Link>
          ) : (
            <Link
              to="/sell"
              className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#142B4A] inline-flex items-center gap-1.5"
            >
              <StoreIcon className="w-3.5 h-3.5 text-[#F47B20]" />
              <span>Seller Dashboard</span>
            </Link>
          )}
          {isAuthenticated && (
            <button
              type="button"
              onClick={logoutUser}
              className="px-3.5 py-2 rounded-lg bg-rose-50 text-rose-700 text-xs font-bold inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>

      {!isAuthenticated && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (loginIdentifier.trim()) loginUser(loginIdentifier.trim(), 'customer');
          }}
          className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row items-center gap-3"
        >
          <input
            type="text"
            value={loginIdentifier}
            onChange={(e) => setLoginIdentifier(e.target.value)}
            placeholder="Enter your email or phone number to sign in free..."
            className="flex-1 w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#142B4A]"
          />
          <button
            type="submit"
            className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#142B4A] text-white text-xs font-bold"
          >
            Free Customer Sign In
          </button>
          <Link
            to="/register"
            className="w-full sm:w-auto text-center px-5 py-2.5 rounded-lg bg-[#F47B20] text-white text-xs font-bold whitespace-nowrap"
          >
            Create Account
          </Link>
        </form>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'orders', label: `My Orders (${myOrders.length})`, icon: Package, badge: 0 },
          { id: 'messages', label: `My Messages (${myConversations.length})`, icon: MessageSquare, badge: unreadCustomerCount },
          { id: 'logistics', label: `My Logistics (${myLogisticsBookings.length})`, icon: Truck, badge: 0 },
          { id: 'ads', label: 'My Advertisements', icon: Megaphone, badge: 0 },
          { id: 'reviews', label: `My Reviews (${logisticsReviews.length + reviews.length})`, icon: Star, badge: 0 },
          { id: 'profile', label: 'Profile & Settings', icon: User, badge: 0 },
          { id: 'wishlist', label: `Wishlist (${wishlist.length})`, icon: Heart, badge: 0 },
        ].map((t) => (
          <button
            type="button"
            key={t.id}
            onClick={() => selectTab(t.id as AccountTab)}
            className={`px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors ${
              activeTab === t.id
                ? 'bg-[#142B4A] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            <span>{t.label}</span>
            {t.badge > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#F47B20] text-white text-[10px] font-extrabold tabular-nums">
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {/* Code Lookup Bar (Order Code / 6-Digit Delivery Code / Tracking Number) */}
          <form
            onSubmit={handleCodeLookupSubmit}
            className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 text-xs"
          >
            <div className="flex-1">
              <label className="font-extrabold text-[#142B4A] block mb-1">
                Check Order &amp; Live Updates Using Your Order Code or 6-Digit Delivery Code
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={codeLookupInput}
                  onChange={(e) => setCodeLookupInput(e.target.value)}
                  placeholder="Enter Order Code (e.g. MS-123456), Delivery Code, or Tracking #"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-xs focus:outline-none focus:border-[#142B4A]"
                />
              </div>
              {codeLookupError && (
                <p className="text-rose-600 font-semibold mt-1.5">{codeLookupError}</p>
              )}
            </div>
            <button
              type="submit"
              disabled={lookingUpCode}
              className="sm:mt-5 px-5 py-2.5 rounded-xl bg-[#142B4A] hover:bg-[#0f223b] disabled:opacity-60 text-white font-extrabold cursor-pointer shrink-0"
            >
              {lookingUpCode ? 'Checking...' : 'Check Order Updates'}
            </button>
          </form>

          {myOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              No orders found yet. Place an order or enter your Order Code / 6-digit Delivery Code above.
            </div>
          ) : (
            myOrders.map((order) => {
              const isHighlighted =
                lookedUpOrder?.id === order.id ||
                (paramCode &&
                  (order.order_number.toLowerCase() === paramCode.toLowerCase() ||
                    (order.delivery_code || '').toLowerCase() === paramCode.toLowerCase()));
              const primaryTracking =
                order.tracking_number || order.sub_orders?.[0]?.tracking_number || 'Pending';
              const addressParts =
                typeof order.shipping_address === 'string'
                  ? order.shipping_address
                  : [
                      order.shipping_address?.street,
                      order.shipping_address?.city,
                      order.shipping_address?.state,
                    ]
                      .filter(Boolean)
                      .join(', ');
              const deliveryNote =
                order.delivery_instructions ||
                (typeof order.shipping_address === 'object' && order.shipping_address !== null
                  ? order.shipping_address.instructions
                  : undefined);

              return (
                <div
                  key={order.id}
                  className={`bg-white rounded-2xl border p-5 space-y-4 ${
                    isHighlighted ? 'border-[#F47B20] ring-2 ring-[#F47B20]/20' : 'border-slate-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-extrabold text-sm text-[#142B4A]">
                        {order.order_number}
                      </span>
                      {order.delivery_code && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(order.delivery_code || '');
                            addToast('Delivery code copied.', 'success');
                          }}
                          className="px-2 py-0.5 rounded bg-orange-50 border border-orange-200 text-[#F47B20] font-mono font-extrabold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          title="Copy 6-digit Delivery Code"
                        >
                          <span>Delivery Code: {order.delivery_code}</span>
                          <Copy className="w-3 h-3" />
                        </button>
                      )}
                      <span className="text-slate-400">{new Date(order.created_at).toLocaleString()}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded font-extrabold text-[10px] uppercase ${
                          order.payment_status === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {order.payment_status === 'paid' ? 'PAID' : 'UNPAID (Pay After Delivery)'}
                      </span>
                      <span className="px-2.5 py-1 rounded bg-slate-100 font-bold text-[#17202B] uppercase text-[11px]">
                        {order.status === 'pending_payment'
                          ? 'Awaiting Owner Confirmation'
                          : order.status.replace('_', ' ')}
                      </span>
                      <span className="font-extrabold text-[#142B4A] tabular-nums">
                        {formatCurrency(order.total_amount, currency)}
                      </span>
                    </div>
                  </div>

                  {/* Delivery Destination & Codes Summary */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-[#F3F5F8] rounded-xl p-3.5 text-xs">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[#F47B20] shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold text-[#142B4A]">Delivery Address</div>
                        <div className="text-slate-600">{addressParts || 'Address recorded'}</div>
                        {deliveryNote && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Note: {deliveryNote}
                          </div>
                        )}
                      </div>
                    </div>
                    <div>
                      <div className="font-bold text-[#142B4A]">Tracking &amp; Verification</div>
                      <div className="font-mono text-slate-700 mt-0.5">TRK: {primaryTracking}</div>
                      {order.delivery_code && (
                        <div className="font-mono text-slate-700">DELIVERY CODE: {order.delivery_code}</div>
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-[#142B4A]">Payable Upon Delivery</div>
                      <div className="text-base font-extrabold text-[#F47B20] tabular-nums">
                        {formatCurrency(order.total_amount, currency)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {order.payment_status === 'paid'
                          ? `Confirmed PAID${order.confirmed_by ? ` by ${order.confirmed_by}` : ''}`
                          : 'Pay only after physically receiving your package'}
                      </div>
                    </div>
                  </div>

                  {/* Ordered Products & Quantities */}
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Ordered Products &amp; Seller Shipments ({order.sub_orders?.length || 1})
                    </div>
                    {(order.sub_orders || []).map((so) => (
                      <div
                        key={so.id}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="font-bold text-[#142B4A] flex items-center gap-1.5">
                            <StoreIcon className="w-3.5 h-3.5 text-[#F47B20]" />
                            <span>{so.store_name}</span>
                          </div>
                          <div className="text-slate-700 font-medium">
                            {so.items.map((i) => `${i.product.title} ×${i.quantity}`).join(', ')}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <div className="font-mono font-bold text-[#17202B] flex items-center gap-1 justify-end">
                              <Truck className="w-3.5 h-3.5 text-[#F47B20]" />
                              <span>{so.tracking_number || 'Pending'}</span>
                            </div>
                            <div className="text-[11px] text-slate-500">{so.courier_name || 'Mega Store Dispatch'}</div>
                          </div>
                          <span className="px-2.5 py-1 rounded bg-white border border-slate-200 font-bold text-[#16A36A] flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{so.delivery_status}</span>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Live Order Progress Timeline */}
                  {order.timeline && order.timeline.length > 0 && (
                    <div className="bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2 text-xs">
                      <div className="font-extrabold text-[#142B4A] flex items-center gap-1.5 text-[11px] uppercase tracking-wider">
                        <Clock className="w-3.5 h-3.5 text-[#F47B20]" />
                        <span>Live Order &amp; Owner Updates</span>
                      </div>
                      <div className="space-y-1.5">
                        {order.timeline.map((step, idx) => (
                          <div key={`${order.id}-tl-${idx}`} className="flex items-start justify-between gap-2 text-[11px]">
                            <div>
                              <span className="font-bold text-[#17202B]">{step.title}</span>
                              {step.description && <span className="text-slate-600"> — {step.description}</span>}
                            </div>
                            <span className="text-slate-400 shrink-0 tabular-nums">
                              {new Date(step.timestamp).toLocaleString([], {
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 text-xs">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>
                        Payment:{' '}
                        <strong className={order.payment_status === 'paid' ? 'text-emerald-700' : 'text-amber-700'}>
                          {order.payment_status === 'paid'
                            ? 'PAID (Confirmed by Store Owner)'
                            : 'UNPAID — Pay After Delivery'}
                        </strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenOrderChat(order)}
                      className="px-4 py-2 rounded-lg bg-[#F47B20] hover:bg-[#dc6a14] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Send Message to Owner</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* MY MESSAGES TAB */}
      {activeTab === 'messages' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-sm font-extrabold text-[#142B4A]">Order Conversations</h2>
              {unreadCustomerCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#F47B20] text-white text-[10px] font-bold">
                  {unreadCustomerCount} New
                </span>
              )}
            </div>
            {myConversations.length === 0 ? (
              <div className="p-6 text-center text-slate-500 bg-slate-50 rounded-xl">
                No order messages yet. Place an order or click &ldquo;Message Admin / Updates&rdquo; on any order.
              </div>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto">
                {myConversations.map((c) => {
                  const isActive = activeConversation?.id === c.id;
                  return (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => {
                        setSelectedConversationId(c.id);
                        if (c.unread_customer_count > 0) markConversationRead(c.id, 'customer');
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-all ${
                        isActive ? 'border-[#142B4A] bg-slate-50' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#142B4A]">
                          {c.order_number || 'Mega Store Support'}
                        </span>
                        {c.unread_customer_count > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#F47B20] text-white text-[10px] font-bold">
                            {c.unread_customer_count}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 line-clamp-1 mt-1">{c.last_message}</p>
                      <div className="text-[10px] text-slate-400 mt-1">
                        {new Date(c.last_message_at).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 flex flex-col min-h-[440px]">
            {!activeConversation ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
                <MessageSquare className="w-8 h-8 text-slate-300 mb-2" />
                <p>Select an order conversation to view live updates from Mega Store Admin or reply directly.</p>
              </div>
            ) : (
              <>
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-extrabold text-sm text-[#142B4A]">
                      {activeConversation.order_number ? `Order ${activeConversation.order_number}` : 'Customer Support'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Direct real-time chat with Mega Store Operations
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                    Real-Time Synced
                  </span>
                </div>

                <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[340px] bg-[#F3F5F8]/60">
                  {activeThreadMessages.map((msg) => {
                    const isCustomer = msg.sender_role === 'customer';
                    return (
                      <div key={msg.id} className={`flex ${isCustomer ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 space-y-1 shadow-xs ${
                            isCustomer
                              ? 'bg-[#142B4A] text-white'
                              : msg.sender_role === 'system'
                              ? 'bg-amber-50 border border-amber-200 text-amber-950'
                              : 'bg-white border border-slate-200 text-[#17202B]'
                          }`}
                        >
                          <div className={`text-[10px] font-bold ${isCustomer ? 'text-orange-300' : 'text-[#F47B20]'}`}>
                            {msg.sender_name}
                          </div>
                          <p className="leading-relaxed whitespace-pre-wrap">{msg.body}</p>
                          <div
                            className={`flex items-center justify-end gap-1 text-[10px] ${
                              isCustomer ? 'text-slate-300' : 'text-slate-400'
                            }`}
                          >
                            <span>
                              {new Date(msg.created_at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                            {isCustomer &&
                              (msg.delivery_status === 'read' ? (
                                <CheckCheck className="w-3 h-3 text-emerald-400" />
                              ) : (
                                <Check className="w-3 h-3" />
                              ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleSendCustomerReply} className="p-4 border-t border-slate-100 flex items-center gap-2">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply to Mega Store Admin about delivery timing, landmarks, or payment..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-[#142B4A]"
                  />
                  <button
                    type="submit"
                    disabled={!replyText.trim()}
                    className="px-4 py-2.5 rounded-xl bg-[#F47B20] disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* LOGISTICS BOOKINGS TAB */}
      {activeTab === 'ads' && <MyAdvertisementsTab />}

      {activeTab === 'logistics' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-base font-extrabold text-[#142B4A]">
              My Logistics &amp; Dispatch Bookings
            </h2>
            <Link to="/logistics" className="px-4 py-2 rounded-xl bg-[#F47B20] text-white text-xs font-bold">
              Book New Delivery
            </Link>
          </div>

          {myLogisticsBookings.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              No logistics dispatch bookings yet.
            </div>
          ) : (
            myLogisticsBookings.map((bk) => {
              const alreadyReviewed = logisticsReviews.some((r) => r.booking_id === bk.id);
              return (
                <div key={bk.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <span className="font-mono font-extrabold text-sm text-[#142B4A]">{bk.booking_reference}</span>
                      <span className="ml-2 font-mono text-slate-500">Tracking: {bk.tracking_number}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded bg-orange-50 text-[#F47B20] font-bold">{bk.shipment_status}</span>
                      <span className="font-extrabold text-[#142B4A] tabular-nums">
                        {bk.confirmed_fee_ngn
                          ? `₦${bk.confirmed_fee_ngn.toLocaleString()}`
                          : bk.quoted_fee_ngn
                          ? `Quote: ₦${bk.quoted_fee_ngn.toLocaleString()}`
                          : 'Quote Pending'}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-slate-600">
                    <div>
                      <strong className="text-[#142B4A]">Carrier:</strong> {bk.provider_name}
                    </div>
                    <div>
                      <strong className="text-[#142B4A]">Route:</strong> {bk.pickup_state} &rarr; {bk.delivery_state}
                    </div>
                    <div>
                      <strong className="text-[#142B4A]">Delivery OTP:</strong>{' '}
                      <span className="font-mono font-bold text-[#142B4A]">{bk.delivery_otp}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      to={`/track?tracking=${encodeURIComponent(bk.tracking_number)}`}
                      className="px-3.5 py-2 rounded-lg bg-[#142B4A] text-white font-bold"
                    >
                      Live Tracking Timeline
                    </Link>

                    {bk.booking_status === 'quoted' && bk.quoted_fee_ngn && (
                      <button
                        type="button"
                        onClick={() => confirmLogisticsBooking(bk.id)}
                        className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white font-bold"
                      >
                        Accept Quote (₦{bk.quoted_fee_ngn.toLocaleString()})
                      </button>
                    )}

                    {bk.shipment_status === 'Delivered' && !alreadyReviewed && (
                      <button
                        type="button"
                        onClick={() => setReviewBooking(bk)}
                        className="px-3.5 py-2 rounded-lg bg-[#F47B20] text-white font-bold inline-flex items-center gap-1"
                      >
                        <Star className="w-3.5 h-3.5" />
                        <span>Rate Delivery</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setReportBooking(bk)}
                      className="px-3.5 py-2 rounded-lg border border-rose-200 text-rose-700 font-bold inline-flex items-center gap-1"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>Report Issue</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* REVIEWS TAB */}
      {activeTab === 'reviews' && (
        <div className="space-y-4 text-xs">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-heading text-base font-extrabold text-[#142B4A]">
              Logistics Partner Reviews ({logisticsReviews.length})
            </h2>
            {logisticsReviews.map((r) => (
              <div key={r.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex justify-between">
                  <strong className="text-[#142B4A]">{r.customer_name}</strong>
                  <span className="font-bold text-[#F47B20]">{r.overall_rating.toFixed(1)} / 5</span>
                </div>
                <p className="text-slate-600">{r.comment}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-heading text-base font-extrabold text-[#142B4A]">
              Marketplace Product Reviews ({reviews.length})
            </h2>
            {reviews.map((r) => (
              <div key={r.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex justify-between">
                  <strong className="text-[#142B4A]">{r.customer_name}</strong>
                  <span className="font-bold text-[#F47B20]">{r.rating} / 5</span>
                </div>
                <p className="text-slate-600">{r.comment}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PROFILE & SETTINGS TAB */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 max-w-2xl space-y-4 text-xs">
          <h2 className="font-heading font-bold text-base text-[#17202B]">Manage Customer Profile &amp; Settings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Default Delivery Address</label>
              <input
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
            <input
              type="checkbox"
              checked={allowPublicAlerts}
              onChange={(e) => setAllowPublicAlerts(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#142B4A]"
            />
            <span className="text-slate-700">
              Allow my first name, city/state, and ordered product to appear in live marketplace order notifications (personal contact info is never displayed).
            </span>
          </label>

          {isAuthenticated && (
            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
              <div className="font-bold text-[#142B4A] flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-[#F47B20]" />
                <span>Account Security &amp; Sessions</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {user.email && !user.email_verified && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await resendSupabaseVerification(user.email || '');
                      addToast(
                        res.message || (res.success ? 'Verification email resent. Please check your inbox.' : 'Could not resend verification email.'),
                        res.success ? 'success' : 'error'
                      );
                    }}
                    className="px-3.5 py-2 rounded-lg bg-amber-100 text-amber-900 font-bold hover:bg-amber-200 cursor-pointer"
                  >
                    Resend Verification Email
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const res = await logoutOtherDevices();
                    addToast(
                      res.message || (res.success ? 'Signed out from other active devices.' : 'Could not sign out other sessions.'),
                      res.success ? 'success' : 'error'
                    );
                  }}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 font-bold hover:bg-slate-100 cursor-pointer"
                >
                  Log Out Other Devices
                </button>
                <Link
                  to="/policies"
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-[#142B4A] font-bold hover:bg-slate-100"
                >
                  View Policies
                </Link>
                <Link
                  to="/protection"
                  className="px-3.5 py-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                >
                  Report Fraud
                </Link>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-[#142B4A] text-white font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Save Profile</span>
            </button>
            <Link to="/admin/super" className="text-[11px] font-semibold text-slate-400 hover:text-[#142B4A] inline-flex items-center gap-1">
              <Shield className="w-3.5 h-3.5" />
              <span>Admin Portal</span>
            </Link>
          </div>
        </form>
      )}

      {/* WISHLIST TAB */}
      {activeTab === 'wishlist' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 flex items-center justify-between">
          <p className="text-xs text-slate-600">You have {wishlist.length} saved product(s) in your wishlist.</p>
          <Link to="/wishlist" className="px-4 py-2 rounded-lg bg-[#142B4A] text-white text-xs font-bold">
            Open Full Wishlist
          </Link>
        </div>
      )}

      {/* Logistics Review Modal (Delivered Shipments Only) */}
      {reviewBooking && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitLogisticsReview} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-extrabold text-[#142B4A]">
                Rate {reviewBooking.provider_name}
              </h3>
              <button type="button" onClick={() => setReviewBooking(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Speed (1-5)</label>
                <input type="number" min={1} max={5} value={revSpeed} onChange={(e) => setRevSpeed(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Comm (1-5)</label>
                <input type="number" min={1} max={5} value={revComm} onChange={(e) => setRevComm(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" />
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Handling (1-5)</label>
                <input type="number" min={1} max={5} value={revHandling} onChange={(e) => setRevHandling(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg border border-slate-200" />
              </div>
            </div>
            <textarea
              rows={3}
              required
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              placeholder="Share feedback on delivery timing, rider professionalism, and item condition..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[#F47B20] text-white font-bold">
              Submit Logistics Review
            </button>
          </form>
        </div>
      )}

      {/* Report Provider Modal */}
      {reportBooking && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <form onSubmit={handleSubmitReport} className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-extrabold text-rose-700">
                Report Dispatch Issue
              </h3>
              <button type="button" onClick={() => setReportBooking(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <select
              value={repReason}
              onChange={(e) => setRepReason(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="Delayed Delivery">Delayed Delivery</option>
              <option value="Damaged Package">Damaged Package</option>
              <option value="POD Payment Dispute">POD Payment Dispute</option>
              <option value="Unprofessional Rider Conduct">Unprofessional Rider Conduct</option>
            </select>
            <textarea
              rows={3}
              required
              value={repDetails}
              onChange={(e) => setRepDetails(e.target.value)}
              placeholder="Describe the issue clearly for Mega Store Admin review..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-rose-600 text-white font-bold">
              Submit Report to Admin
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
