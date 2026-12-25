import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Trash2, ArrowRight, Store as StoreIcon, Tag, ShieldCheck } from 'lucide-react';
import { useStore } from '../store';
import { formatCurrency } from '../lib/utils';

export default function Cart() {
  const navigate = useNavigate();
  const {
    cart,
    stores,
    currency,
    updateQuantity,
    removeFromCart,
    clearCart,
    promoCode,
    discountPercentage,
    applyPromoCode,
    removePromoCode,
  } = useStore();

  const [couponInput, setCouponInput] = useState('');

  // Group cart items by seller store
  const groupedBySeller = useMemo(() => {
    const map = new Map<string, { storeId: string; storeName: string; slug?: string; deliveryFee: number; items: typeof cart }>();
    for (const item of cart) {
      const storeId = item.product.store_id || 'st-1';
      const store = stores.find((s) => s.id === storeId);
      if (!map.has(storeId)) {
        map.set(storeId, {
          storeId,
          storeName: store?.name || item.product.store?.name || 'Verified Seller',
          slug: store?.slug,
          deliveryFee: item.product.is_digital ? 0 : store?.delivery_fee ?? item.product.delivery_fee ?? 1500,
          items: [],
        });
      }
      map.get(storeId)!.items.push(item);
    }
    return Array.from(map.values());
  }, [cart, stores]);

  const subtotal = cart.reduce(
    (sum, item) => sum + (item.product.discount_price || item.product.price) * item.quantity,
    0
  );
  const discountAmount = Math.round((subtotal * discountPercentage) / 100);
  const shippingTotal = groupedBySeller.reduce(
    (sum, g) => sum + (g.items.every((i) => i.product.is_digital) ? 0 : g.deliveryFee),
    0
  );
  const grandTotal = Math.max(0, subtotal - discountAmount + shippingTotal);

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 flex items-center justify-center mx-auto text-[#142B4A]">
          <ShoppingBag className="w-8 h-8" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-[#17202B]">Your shopping cart is empty</h1>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Add items from multiple verified Mega Store sellers into one cart and check out seamlessly.
        </p>
        <Link
          to="/explore"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#142B4A] text-white text-xs font-bold"
        >
          <span>Start Shopping</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-[#17202B]">
            Shopping Cart ({cart.reduce((a, i) => a + i.quantity, 0)} items)
          </h1>
          <p className="text-xs text-slate-500">
            Items from {groupedBySeller.length} seller{groupedBySeller.length > 1 ? 's' : ''} — automatically split for per-store tracking at checkout.
          </p>
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="self-start sm:self-auto text-xs font-bold text-rose-600 hover:underline flex items-center gap-1"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear Cart</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Seller Grouped Items */}
        <div className="lg:col-span-8 space-y-4">
          {groupedBySeller.map((group) => (
            <div key={group.storeId} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 font-bold text-[#142B4A]">
                  <StoreIcon className="w-4 h-4 text-[#F47B20]" />
                  {group.slug ? (
                    <Link to={`/store/${group.slug}`} className="hover:underline">
                      {group.storeName}
                    </Link>
                  ) : (
                    <span>{group.storeName}</span>
                  )}
                </div>
                <span className="text-slate-500 tabular-nums">
                  Shipping: {group.items.every((i) => i.product.is_digital) ? 'Free (Digital)' : formatCurrency(group.deliveryFee, currency)}
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {group.items.map((item) => {
                  const unitPrice = item.product.discount_price || item.product.price;
                  return (
                    <div key={`${item.product.id}-${item.selectedVariant || 'def'}`} className="p-4 sm:p-5 flex items-center gap-4">
                      <Link to={`/product/${item.product.slug}`} className="shrink-0">
                        <img
                          src={item.product.images[0] || '/images/hero-marketplace.jpg'}
                          alt={item.product.title}
                          className="w-20 h-20 rounded-xl object-cover bg-slate-100 border border-slate-200"
                        />
                      </Link>
                      <div className="flex-1 min-w-0 space-y-1">
                        <Link
                          to={`/product/${item.product.slug}`}
                          className="font-bold text-sm text-[#17202B] hover:text-[#142B4A] line-clamp-1"
                        >
                          {item.product.title}
                        </Link>
                        {item.selectedVariant && (
                          <div className="text-[11px] text-slate-500">Variant: {item.selectedVariant}</div>
                        )}
                        <div className="text-sm font-extrabold text-[#142B4A] tabular-nums">
                          {formatCurrency(unitPrice, currency)}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                            className="px-2.5 py-1.5 text-xs font-bold hover:bg-slate-100"
                          >
                            -
                          </button>
                          <span className="px-3 py-1.5 text-xs font-bold tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                            className="px-2.5 py-1.5 text-xs font-bold hover:bg-slate-100"
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeFromCart(item.product.id)}
                          className="p-2 text-slate-400 hover:text-rose-600"
                          aria-label="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Summary Panel */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-heading font-bold text-base text-[#17202B]">Order Summary</h2>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-bold text-[#17202B] tabular-nums">{formatCurrency(subtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Multi-Seller Shipping ({groupedBySeller.length})</span>
                <span className="font-bold text-[#17202B] tabular-nums">{formatCurrency(shippingTotal, currency)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#16A36A] font-semibold">
                  <span>Promo ({promoCode})</span>
                  <span className="tabular-nums">-{formatCurrency(discountAmount, currency)}</span>
                </div>
              )}
              <div className="pt-3 border-t border-slate-100 flex justify-between text-base font-extrabold text-[#142B4A]">
                <span>Total</span>
                <span className="tabular-nums">{formatCurrency(grandTotal, currency)}</span>
              </div>
            </div>

            {/* Promo Code */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (couponInput.trim()) applyPromoCode(couponInput);
              }}
              className="flex gap-2 pt-2"
            >
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Promo code (e.g. MEGA10)"
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#142B4A]"
                />
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#17202B]"
              >
                Apply
              </button>
            </form>
            {promoCode && (
              <button
                type="button"
                onClick={removePromoCode}
                className="text-[11px] text-rose-600 font-semibold hover:underline"
              >
                Remove {promoCode}
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full py-3 rounded-xl bg-[#F47B20] hover:opacity-95 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-1">
              <ShieldCheck className="w-4 h-4 text-[#16A36A] shrink-0" />
              <span>Pay After Delivery — pay only after receiving your order</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
