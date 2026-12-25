import React, { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  MapPin,
  Star,
  CheckCircle2,
  Truck,
  Phone,
  Mail,
  Search,
  Share2,
  ArrowLeft,
  Store as StoreIcon,
} from 'lucide-react';
import { useStore } from '../store';
import { ProductCard } from '../components/ProductCard';
import { formatCurrency } from '../lib/utils';

export default function Storefront() {
  const { slug } = useParams<{ slug: string }>();
  const { stores, products, reviews, currency, addToast } = useStore();

  const store = useMemo(
    () => stores.find((s) => s.slug === slug || s.id === slug),
    [stores, slug]
  );

  const [selectedCategory, setSelectedCategory] = useState('All');
  const [query, setQuery] = useState('');

  const storeProducts = useMemo(() => {
    if (!store) return [];
    return products.filter(
      (p) =>
        p.store_id === store.id &&
        p.is_published !== false &&
        p.is_available !== false &&
        (selectedCategory === 'All' || p.category === selectedCategory) &&
        (!query.trim() || p.title.toLowerCase().includes(query.toLowerCase()))
    );
  }, [store, products, selectedCategory, query]);

  const storeReviews = useMemo(
    () => (store ? reviews.filter((r) => r.store_id === store.id) : []),
    [store, reviews]
  );

  if (!store) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <StoreIcon className="w-12 h-12 text-slate-300 mx-auto" />
        <h1 className="font-heading text-2xl font-bold text-[#17202B]">Store Not Found</h1>
        <p className="text-sm text-slate-500">
          This storefront does not exist or may have moved to a new store URL.
        </p>
        <Link
          to="/explore"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#142B4A] text-white text-xs font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Browse All Stores</span>
        </Link>
      </div>
    );
  }

  const handleCopyStoreUrl = () => {
    const shareUrl = `${window.location.origin}/store/${store.slug}`;
    navigator.clipboard.writeText(shareUrl);
    addToast(`Store URL copied: /store/${store.slug}`, 'success');
  };

  const storeCats = ['All', ...new Set(products.filter((p) => p.store_id === store.id && p.category).map((p) => p.category!))];

  return (
    <div className="pb-14">
      {/* Store Banner */}
      <div className="bg-[#142B4A] relative h-44 sm:h-60 overflow-hidden">
        <img
          src={store.cover_url || '/images/hero-marketplace.jpg'}
          alt={store.name}
          className="w-full h-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#142B4A]/90 via-[#142B4A]/35 to-transparent" />
      </div>

      <div className="max-w-7xl mx-auto px-4 -mt-14 relative z-10 space-y-8">
        {/* Store Profile Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <img
                src={store.logo_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(store.name)}`}
                alt={store.name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-4 border-white shadow-md object-cover bg-white shrink-0"
              />
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-heading text-xl sm:text-2xl font-extrabold text-[#17202B]">
                    {store.name}
                  </h1>
                  {store.is_verified && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-50 text-[#16A36A] px-2 py-0.5 rounded border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified Merchant
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-slate-600 max-w-2xl">{store.description}</p>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                  <span className="flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    <strong className="text-[#17202B]">{(store.rating || 4.9).toFixed(1)}</strong> ({store.reviews_count || storeReviews.length} reviews)
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#F47B20]" />
                    <span>{store.location || 'Nigeria'}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-[#142B4A]" />
                    <span>
                      Delivery: {formatCurrency(store.delivery_fee || 1500, currency)} ({store.delivery_eta || '1-3 days'})
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {store.contact_phone && (
                <a
                  href={`tel:${store.contact_phone}`}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#17202B] inline-flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5 text-[#142B4A]" />
                  <span>{store.contact_phone}</span>
                </a>
              )}
              {store.contact_email && (
                <a
                  href={`mailto:${store.contact_email}`}
                  className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#17202B] inline-flex items-center gap-1.5"
                >
                  <Mail className="w-3.5 h-3.5 text-[#F47B20]" />
                  <span>Email Store</span>
                </a>
              )}
              <button
                type="button"
                onClick={handleCopyStoreUrl}
                className="px-3.5 py-2 rounded-lg bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Store</span>
              </button>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <span className="font-mono">Public Store URL: /store/{store.slug}</span>
            <span>{storeProducts.length} active products</span>
          </div>
        </div>

        {/* Search & Category Filter within Store */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {storeCats.map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#142B4A] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search inside ${store.name}...`}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:border-[#142B4A]"
            />
          </div>
        </div>

        {/* Store Products Grid */}
        {storeProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-sm text-slate-500">
            No products match your filter in this store right now.
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {storeProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {/* Store Reviews */}
        {storeReviews.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="font-heading font-bold text-lg text-[#17202B]">Verified Buyer Reviews for {store.name}</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {storeReviews.map((rev) => (
                <div key={rev.id} className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#17202B]">{rev.customer_name}</span>
                    <div className="flex items-center gap-0.5 text-amber-400">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-amber-400" />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
