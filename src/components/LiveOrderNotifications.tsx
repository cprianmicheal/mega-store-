import React, { useEffect, useMemo, useState } from 'react';
import { ShoppingBag, X, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStore, getProductPath } from '../store';

function isSameCalendarDay(isoDate: string): boolean {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return false;
  const now = new Date();
  return (
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate()
  );
}

function extractSafeFirstName(fullName?: string): string {
  const clean = (fullName || '').trim().split(/\s+/)[0];
  if (!clean || clean.length < 2) return 'Customer';
  return clean.slice(0, 18);
}

function extractCityState(order: {
  customer_city_state?: string;
  shipping_address: string | { street: string; city: string; lga?: string; state: string };
}): string {
  if (order.customer_city_state && order.customer_city_state.trim()) {
    return order.customer_city_state.trim();
  }
  if (typeof order.shipping_address === 'object' && order.shipping_address !== null) {
    const city = order.shipping_address.city || order.shipping_address.lga;
    const st = order.shipping_address.state;
    if (city && st) return `${city}, ${st}`;
    if (st) return st;
    if (city) return city;
  } else if (typeof order.shipping_address === 'string' && order.shipping_address.includes(',')) {
    const parts = order.shipping_address
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return parts.slice(-2).join(', ');
    }
  }
  return 'Nigeria';
}

export const LiveOrderNotifications: React.FC = () => {
  const navigate = useNavigate();
  const { orders, stores, experienceSettings } = useStore();
  const cfg = experienceSettings.liveOrderNotifications;

  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [visible, setVisible] = useState(false);

  // Only verified real current-day non-cancelled orders with consent enabled
  const eligibleOrders = useMemo(() => {
    if (!cfg?.enabled || cfg.pauseGlobalFeed) return [];
    const seen = new Set<string>();
    return orders.filter((order) => {
      if (!order?.id || seen.has(order.id)) return false;
      seen.add(order.id);
      if (order.status === 'cancelled') return false;
      if (cfg.requireCustomerConsent && order.allow_public_notification === false) return false;
      if (!isSameCalendarDay(order.created_at)) return false;
      if (!order.items || order.items.length === 0) return false;
      return !dismissedIds[order.id];
    });
  }, [orders, cfg, dismissedIds]);

  useEffect(() => {
    if (eligibleOrders.length === 0) {
      setVisible(false);
      return;
    }

    setVisible(true);
    const displayMs = Math.max(2500, Math.min(10000, cfg.displayDurationMs || 5000));
    const intervalMs = Math.max(displayMs + 2000, cfg.intervalMs || 11000);

    const hideTimer = setTimeout(() => setVisible(false), displayMs);
    const cycleTimer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % eligibleOrders.length);
      setVisible(true);
      setTimeout(() => setVisible(false), displayMs);
    }, intervalMs);

    return () => {
      clearTimeout(hideTimer);
      clearInterval(cycleTimer);
    };
  }, [eligibleOrders.length, cfg.displayDurationMs, cfg.intervalMs]);

  if (!visible || eligibleOrders.length === 0) return null;

  const order = eligibleOrders[activeIndex % eligibleOrders.length];
  if (!order) return null;

  const firstItem = order.items[0]?.product;
  const productTitle = firstItem?.title || 'Marketplace Order';
  const productImage = firstItem?.images?.[0] || '/images/hero-customer.jpg';
  const firstName = cfg.hidePiiStrictly ? extractSafeFirstName(order.customer_name) : extractSafeFirstName(order.customer_name);
  const locationLabel = extractCityState(order);
  const extraCount = order.items.length > 1 ? ` +${order.items.length - 1} more` : '';
  const posClass = cfg.position === 'bottom-right' ? 'right-4 left-auto' : 'left-4 right-auto';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 lg:bottom-5 ${posClass} z-30 max-w-[320px] w-[calc(100vw-2rem)] sm:w-80 animate-ms-toast-enter`}
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (firstItem) navigate(getProductPath(firstItem, stores));
          }}
          className="w-11 h-11 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0"
        >
          <img src={productImage} alt={productTitle} className="w-full h-full object-cover" />
        </button>

        <div
          className="flex-1 min-w-0 cursor-pointer"
          onClick={() => {
            if (firstItem) navigate(getProductPath(firstItem, stores));
          }}
        >
          <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Verified Order Today</span>
          </div>
          <p className="text-xs text-slate-900 leading-snug mt-0.5 line-clamp-2">
            <strong className="font-bold">{firstName}</strong> from{' '}
            <span className="font-semibold text-[#142B4A]">{locationLabel}</span> just ordered{' '}
            <span className="font-semibold text-[#F47B20]">{productTitle}</span>
            {extraCount}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setDismissedIds((prev) => ({ ...prev, [order.id]: true }));
            setVisible(false);
          }}
          className="p-1 text-slate-400 hover:text-slate-700 rounded-md shrink-0"
          aria-label="Dismiss order alert"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
