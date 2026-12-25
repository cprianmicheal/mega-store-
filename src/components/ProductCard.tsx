import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Heart, Star, GitCompare, Store as StoreIcon } from 'lucide-react';
import { Product } from '../types';
import { getProductPath, useStore } from '../store';
import { formatCurrency } from '../lib/utils';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const {
    currency,
    addToCart,
    toggleWishlist,
    isWishlisted,
    stores,
    compareProductIds,
    toggleCompareProduct,
  } = useStore();

  const effectivePrice = product.discount_price && product.discount_price < product.price
    ? product.discount_price
    : product.price;
  const hasDiscount = Boolean(product.discount_price && product.discount_price < product.price);
  const discountPercent = hasDiscount
    ? Math.round(((product.price - effectivePrice) / product.price) * 100)
    : 0;

  const store = stores.find((s) => s.id === product.store_id) || product.store;
  const wishlisted = isWishlisted(product.id);
  const isComparing = compareProductIds.includes(product.id);
  const imageSrc = product.images?.[0] || '/images/hero-marketplace.jpg';
  const isOutOfStock = product.stock <= 0 || product.is_available === false;
  const productPath = getProductPath(product, stores);

  return (
    <div className="group bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-md transition-all flex flex-col overflow-hidden">
      {/* Product Image Area */}
      <div className="relative aspect-square bg-[#F3F5F8] overflow-hidden">
        <Link to={productPath} className="block w-full h-full">
          <img
            src={imageSrc}
            alt={product.title}
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = '/images/hero-marketplace.jpg';
            }}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </Link>

        {/* Subtle functional badge top-left */}
        {hasDiscount && (
          <span className="absolute top-2.5 left-2.5 bg-[#F47B20] text-white text-[11px] font-bold px-2 py-0.5 rounded tabular-nums">
            -{discountPercent}%
          </span>
        )}

        {/* Quick Icon Actions */}
        <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product)}
            className={`w-8 h-8 rounded-full flex items-center justify-center shadow-xs transition-colors ${
              wishlisted
                ? 'bg-rose-500 text-white'
                : 'bg-white/90 text-slate-600 hover:text-rose-500'
            }`}
            title={wishlisted ? 'Remove from Wishlist' : 'Save to Wishlist'}
          >
            <Heart className={`w-4 h-4 ${wishlisted ? 'fill-white' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => toggleCompareProduct(product.id)}
            className={`w-8 h-8 rounded-full flex items-center justify-center shadow-xs transition-colors ${
              isComparing
                ? 'bg-[#142B4A] text-white'
                : 'bg-white/90 text-slate-600 hover:text-[#142B4A]'
            }`}
            title="Compare Product"
          >
            <GitCompare className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Product Details */}
      <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
        <div className="space-y-1.5">
          {store && (
            <Link
              to={`/store/${store.slug}`}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-[#142B4A] truncate max-w-full"
            >
              <StoreIcon className="w-3 h-3 text-[#F47B20] shrink-0" />
              <span className="truncate">{store.name}</span>
            </Link>
          )}

          <Link to={productPath} className="block">
            <h3 className="text-sm font-semibold text-[#17202B] line-clamp-2 leading-snug group-hover:text-[#142B4A]">
              {product.title}
            </h3>
          </Link>

          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span className="font-semibold text-slate-700 tabular-nums">{(product.rating || 4.8).toFixed(1)}</span>
            <span className="text-slate-400 tabular-nums">({product.reviews_count || 0})</span>
          </div>
        </div>

        <div className="space-y-2.5 pt-1">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className="text-base font-extrabold text-[#17202B] tabular-nums">
              {formatCurrency(effectivePrice, currency)}
            </span>
            {hasDiscount && (
              <span className="text-xs text-slate-400 line-through tabular-nums">
                {formatCurrency(product.price, currency)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={() => addToCart(product, 1)}
            className="w-full py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all disabled:bg-slate-200 disabled:text-slate-500 text-white hover:opacity-95 active:scale-[0.99]"
            style={{ backgroundColor: isOutOfStock ? undefined : 'var(--ms-primary)' }}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>{isOutOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
