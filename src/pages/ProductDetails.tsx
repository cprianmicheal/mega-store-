import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate, Navigate } from 'react-router-dom';
import {
  ShoppingCart,
  Heart,
  Star,
  Store as StoreIcon,
  ShieldCheck,
  Truck,
  CheckCircle2,
  GitCompare,
  ArrowLeft,
  Copy,
  Share2,
} from 'lucide-react';
import { getFullProductUrl, getProductPath, slugifyStoreName, useStore } from '../store';
import { formatCurrency } from '../lib/utils';
import { ProductCard } from '../components/ProductCard';

export default function ProductDetails() {
  const { slug, sellerSlug, productSlug } = useParams<{
    slug?: string;
    sellerSlug?: string;
    productSlug?: string;
  }>();
  const navigate = useNavigate();
  const {
    products,
    stores,
    reviews,
    user,
    isAuthenticated,
    currency,
    addToCart,
    toggleWishlist,
    isWishlisted,
    toggleCompareProduct,
    compareProductIds,
    trackProductView,
    addProductReview,
    addToast,
  } = useStore();

  const { product, redirectPath } = useMemo(() => {
    const cleanSeller = sellerSlug ? slugifyStoreName(sellerSlug) : '';
    const targetProdSlug = slugifyStoreName(productSlug || slug || '');
    const rawTarget = (productSlug || slug || '').toLowerCase();

    if (cleanSeller && targetProdSlug) {
      const sellerMatches = (p: typeof products[number]) => {
        const st = stores.find((s) => s.id === p.store_id) || p.store;
        const pSeller = slugifyStoreName(p.seller_username || st?.slug || st?.name || '');
        return pSeller === cleanSeller;
      };

      const direct = products.find(
        (p) => sellerMatches(p) && (slugifyStoreName(p.slug) === targetProdSlug || p.id.toLowerCase() === rawTarget)
      );
      if (direct) return { product: direct, redirectPath: null };

      const viaHistory = products.find(
        (p) =>
          sellerMatches(p) &&
          (p.previous_slugs || []).some((oldS) => slugifyStoreName(oldS) === targetProdSlug)
      );
      if (viaHistory) {
        return { product: viaHistory, redirectPath: getProductPath(viaHistory, stores) };
      }
    }

    const byLegacySlug = products.find(
      (p) => p.slug === (productSlug || slug) || p.id === (productSlug || slug) || slugifyStoreName(p.slug) === targetProdSlug
    );
    if (byLegacySlug) return { product: byLegacySlug, redirectPath: null };

    const byOldLegacy = products.find((p) =>
      (p.previous_slugs || []).some((oldS) => slugifyStoreName(oldS) === targetProdSlug)
    );
    if (byOldLegacy) {
      return { product: byOldLegacy, redirectPath: getProductPath(byOldLegacy, stores) };
    }

    return { product: undefined, redirectPath: null };
  }, [products, stores, slug, sellerSlug, productSlug]);

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState(1);

  const [reviewAuthor, setReviewAuthor] = useState(isAuthenticated ? user.full_name : '');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  useEffect(() => {
    if (product) {
      trackProductView(product.id);
      setSelectedImageIdx(0);
      setSelectedColor(product.colors?.[0] || '');
      setSelectedSize(product.sizes?.[0] || '');
      setQuantity(1);
    }
  }, [product?.id]);

  if (redirectPath) {
    return <Navigate to={redirectPath} replace />;
  }

  if (!product) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-heading text-2xl font-bold text-[#17202B]">Product Not Found</h1>
        <p className="text-sm text-slate-500">This item may have been removed or updated by the seller.</p>
        <Link to="/explore" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#142B4A] text-white text-xs font-bold">
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Marketplace</span>
        </Link>
      </div>
    );
  }

  const store = stores.find((s) => s.id === product.store_id) || product.store;
  const images = product.images?.length ? product.images : ['/images/hero-marketplace.jpg'];
  const effectivePrice =
    product.discount_price && product.discount_price < product.price ? product.discount_price : product.price;
  const hasDiscount = Boolean(product.discount_price && product.discount_price < product.price);
  const wishlisted = isWishlisted(product.id);
  const isComparing = compareProductIds.includes(product.id);

  const productReviews = reviews.filter((r) => r.product_id === product.id);
  const relatedProducts = products
    .filter((p) => p.id !== product.id && p.category === product.category && p.is_published !== false)
    .slice(0, 4);

  const variantLabel = [selectedColor, selectedSize].filter(Boolean).join(' / ') || undefined;

  const handleAddToCart = () => {
    addToCart(product, quantity, variantLabel);
  };

  const handleBuyNow = () => {
    addToCart(product, quantity, variantLabel);
    navigate('/checkout');
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    addProductReview({
      product_id: product.id,
      store_id: product.store_id,
      customer_name: (reviewAuthor || 'Verified Customer').trim(),
      rating: reviewRating,
      comment: reviewComment.trim(),
      is_verified_purchase: true,
    });
    setReviewComment('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Link to="/" className="hover:text-[#142B4A]">
          Home
        </Link>
        <span>/</span>
        <Link to={`/explore?category=${encodeURIComponent(product.category || '')}`} className="hover:text-[#142B4A]">
          {product.category || 'Marketplace'}
        </Link>
        <span>/</span>
        <span className="text-[#17202B] font-semibold truncate">{product.title}</span>
      </div>

      {/* Main Product Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-square rounded-2xl bg-[#F3F5F8] overflow-hidden border border-slate-200">
            <img
              src={images[selectedImageIdx] || images[0]}
              alt={product.title}
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {images.map((img, i) => (
                <button
                  type="button"
                  key={i}
                  onClick={() => setSelectedImageIdx(i)}
                  className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                    selectedImageIdx === i ? 'border-[#F47B20]' : 'border-slate-200'
                  }`}
                >
                  <img src={img} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Purchase Box */}
        <div className="lg:col-span-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {store && (
              <Link
                to={`/store/${store.slug}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-[#142B4A] hover:border-[#142B4A]"
              >
                <StoreIcon className="w-3.5 h-3.5 text-[#F47B20]" />
                <span>Sold by {store.name}</span>
                {store.is_verified && <CheckCircle2 className="w-3.5 h-3.5 text-[#16A36A]" />}
              </Link>
            )}

            <button
              type="button"
              onClick={() => {
                const fullUrl = getFullProductUrl(product, stores);
                navigator.clipboard.writeText(fullUrl);
                addToast('Direct product link copied to clipboard!', 'success', 'Link Copied');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#142B4A]"
            >
              <Share2 className="w-3.5 h-3.5 text-[#F47B20]" />
              <span>Copy Share Link</span>
              <Copy className="w-3 h-3 text-slate-400" />
            </button>
          </div>

          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#17202B] leading-tight">
            {product.title}
          </h1>

          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 font-bold text-[#17202B]">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              {(product.rating || 4.8).toFixed(1)}
            </span>
            <span>{productReviews.length} customer review{productReviews.length === 1 ? '' : 's'}</span>
            <span className={product.stock > 0 ? 'text-[#16A36A] font-semibold' : 'text-rose-600 font-semibold'}>
              {product.stock > 0 ? `${product.stock} units available` : 'Out of stock'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#F3F5F8] flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-[#142B4A] tabular-nums">
              {formatCurrency(effectivePrice, currency)}
            </span>
            {hasDiscount && (
              <span className="text-sm text-slate-400 line-through tabular-nums">
                {formatCurrency(product.price, currency)}
              </span>
            )}
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">{product.description}</p>

          {/* Colors & Sizes Selectors */}
          {product.colors && product.colors.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#17202B] block">Color: {selectedColor}</span>
              <div className="flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setSelectedColor(c)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      selectedColor === c
                        ? 'border-[#142B4A] bg-[#142B4A] text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.sizes && product.sizes.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-bold text-[#17202B] block">Size: {selectedSize}</span>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((s) => (
                  <button
                    type="button"
                    key={s}
                    onClick={() => setSelectedSize(s)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      selectedSize === s
                        ? 'border-[#142B4A] bg-[#142B4A] text-white'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quantity & Actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                -
              </button>
              <span className="px-4 py-2 text-xs font-bold tabular-nums">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                className="px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={product.stock <= 0 || product.is_available === false}
              onClick={handleAddToCart}
              className="flex-1 min-w-[160px] py-3 px-5 rounded-xl bg-[#142B4A] hover:bg-[#1e3d66] disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Add to Cart</span>
            </button>

            <button
              type="button"
              disabled={product.stock <= 0 || product.is_available === false}
              onClick={handleBuyNow}
              className="flex-1 min-w-[140px] py-3 px-5 rounded-xl bg-[#F47B20] hover:opacity-95 disabled:bg-slate-300 text-white text-xs sm:text-sm font-bold"
            >
              Buy Now
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product)}
              className={`p-3 rounded-xl border ${
                wishlisted ? 'border-rose-300 bg-rose-50 text-rose-600' : 'border-slate-200 text-slate-600'
              }`}
              title="Wishlist"
            >
              <Heart className={`w-4 h-4 ${wishlisted ? 'fill-rose-500' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => toggleCompareProduct(product.id)}
              className={`p-3 rounded-xl border ${
                isComparing ? 'border-[#142B4A] bg-[#142B4A] text-white' : 'border-slate-200 text-slate-600'
              }`}
              title="Compare"
            >
              <GitCompare className="w-4 h-4" />
            </button>
          </div>

          {/* Delivery & Escrow Highlights */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50">
              <Truck className="w-4 h-4 text-[#F47B20] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[#17202B]">Seller Fulfilment</div>
                <div className="text-slate-500">
                  {product.is_digital
                    ? 'Instant digital delivery upon verification'
                    : `Est. ${store?.delivery_eta || product.delivery_eta || '1-3 business days'} • Fee: ${formatCurrency(
                        store?.delivery_fee ?? product.delivery_fee ?? 1500,
                        currency
                      )}`}
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50">
              <ShieldCheck className="w-4 h-4 text-[#16A36A] shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-[#17202B]">Pay After Delivery (Cash on Delivery)</div>
                <div className="text-slate-500">Order now with zero online payment — pay only after receiving your item</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Specifications & Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {product.specifications && Object.keys(product.specifications).length > 0 && (
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-heading font-bold text-lg text-[#17202B]">Specifications</h2>
            <dl className="divide-y divide-slate-100 text-xs">
              {Object.entries(product.specifications).map(([k, v]) => (
                <div key={k} className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 font-medium">{k}</dt>
                  <dd className="font-semibold text-[#17202B] text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div
          className={`${
            product.specifications && Object.keys(product.specifications).length > 0
              ? 'lg:col-span-7'
              : 'lg:col-span-12'
          } bg-white rounded-2xl border border-slate-200 p-6 space-y-5`}
        >
          <h2 className="font-heading font-bold text-lg text-[#17202B]">
            Customer Reviews ({productReviews.length})
          </h2>

          <div className="space-y-3">
            {productReviews.length === 0 ? (
              <p className="text-xs text-slate-500">No reviews yet. Be the first buyer to review this product.</p>
            ) : (
              productReviews.map((rev) => (
                <div key={rev.id} className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#17202B]">{rev.customer_name}</span>
                    <div className="flex items-center gap-0.5 text-amber-400">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-amber-400" />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600">{rev.comment}</p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleReviewSubmit} className="pt-4 border-t border-slate-100 space-y-3 text-xs">
            <h3 className="font-bold text-[#17202B]">Write a Product Review</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={reviewAuthor}
                onChange={(e) => setReviewAuthor(e.target.value)}
                placeholder="Your Name"
                className="px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
                required
              />
              <select
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
                className="px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
              >
                <option value={5}>5 Stars — Excellent</option>
                <option value={4}>4 Stars — Very Good</option>
                <option value={3}>3 Stars — Good</option>
                <option value={2}>2 Stars — Fair</option>
                <option value={1}>1 Star — Poor</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share your feedback on product quality and delivery..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
              required
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#142B4A] text-white font-bold hover:opacity-95"
            >
              Submit Review
            </button>
          </form>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-heading text-lg font-bold text-[#17202B]">More in {product.category}</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
