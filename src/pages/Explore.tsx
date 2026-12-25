import React, { useMemo, useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Search, SlidersHorizontal, GitCompare, X, Star, ShoppingCart } from 'lucide-react';
import { useStore } from '../store';
import { ProductCard } from '../components/ProductCard';
import { formatCurrency } from '../lib/utils';

export default function Explore() {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    products,
    categories,
    stores,
    currency,
    compareProductIds,
    toggleCompareProduct,
    clearCompare,
    addToCart,
  } = useStore();

  const initialQuery = searchParams.get('q') || '';
  const initialCat = searchParams.get('category') || 'All';
  const initialFlash = searchParams.get('flash') === 'true';
  const initialCompare = searchParams.get('compare') === 'true';

  const [query, setQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState(initialCat);
  const [flashOnly, setFlashOnly] = useState(initialFlash);
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<'featured' | 'trending' | 'newest' | 'price_asc' | 'price_desc'>('featured');
  const [showCompareModal, setShowCompareModal] = useState(initialCompare);

  useEffect(() => {
    setQuery(searchParams.get('q') || '');
    setSelectedCategory(searchParams.get('category') || 'All');
    setFlashOnly(searchParams.get('flash') === 'true');
    if (searchParams.get('compare') === 'true') setShowCompareModal(true);
  }, [searchParams]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => {
      if (p.is_published === false || p.is_available === false) return false;
      if (selectedCategory !== 'All' && (p.category || '').toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (flashOnly && !p.is_flash_sale && !(p.discount_price && p.discount_price < p.price)) {
        return false;
      }
      if (minRating > 0 && (p.rating || 0) < minRating) return false;
      if (q) {
        const store = stores.find((s) => s.id === p.store_id);
        const match =
          p.title.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (store?.name || '').toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });

    if (sortBy === 'trending') return [...list].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0));
    if (sortBy === 'newest')
      return [...list].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    if (sortBy === 'price_asc')
      return [...list].sort((a, b) => (a.discount_price || a.price) - (b.discount_price || b.price));
    if (sortBy === 'price_desc')
      return [...list].sort((a, b) => (b.discount_price || b.price) - (a.discount_price || a.price));

    return [...list].sort((a, b) => Number(Boolean(b.is_featured)) - Number(Boolean(a.is_featured)));
  }, [products, stores, query, selectedCategory, flashOnly, minRating, sortBy]);

  const compareProducts = useMemo(
    () => products.filter((p) => compareProductIds.includes(p.id)),
    [products, compareProductIds]
  );

  const handleCategorySelect = (cat: string) => {
    setSelectedCategory(cat);
    const next = new URLSearchParams(searchParams);
    if (cat === 'All') next.delete('category');
    else next.set('category', cat);
    setSearchParams(next);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header & Sort Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-extrabold text-[#17202B]">
            Explore Marketplace
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Showing {filteredProducts.length} verified product{filteredProducts.length === 1 ? '' : 's'}
            {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter results..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#142B4A]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-[#17202B] bg-white focus:outline-none"
          >
            <option value="featured">Sort: Featured</option>
            <option value="trending">Sort: Best Selling</option>
            <option value="newest">Sort: New Arrivals</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>

          {compareProducts.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="px-3.5 py-2 rounded-lg bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <GitCompare className="w-3.5 h-3.5 text-[#F47B20]" />
              <span>Compare ({compareProducts.length})</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#142B4A]">
              <SlidersHorizontal className="w-4 h-4 text-[#F47B20]" />
              <span>Marketplace Filters</span>
            </div>

            <div>
              <h3 className="text-xs font-bold text-[#17202B] mb-2">Categories</h3>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleCategorySelect('All')}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    selectedCategory === 'All' ? 'bg-[#142B4A] text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  All Categories
                </button>
                {categories
                  .filter((c) => c.is_active)
                  .map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => handleCategorySelect(c.name)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                        selectedCategory === c.name ? 'bg-[#142B4A] text-white' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-[#17202B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={flashOnly}
                  onChange={(e) => setFlashOnly(e.target.checked)}
                  className="rounded border-slate-300 text-[#F47B20]"
                />
                <span>Flash Deals & Discounts Only</span>
              </label>
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-2">
              <h3 className="text-xs font-bold text-[#17202B]">Minimum Rating</h3>
              {[0, 4, 4.5].map((r) => (
                <label key={r} className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="radio"
                    name="ratingFilter"
                    checked={minRating === r}
                    onChange={() => setMinRating(r)}
                  />
                  <span>{r === 0 ? 'Any Rating' : `${r}+ Stars`}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Verified Sellers List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#142B4A]">Verified Stores</h3>
            <div className="space-y-2">
              {stores
                .filter((s) => s.status === 'active')
                .map((st) => (
                  <Link
                    key={st.id}
                    to={`/store/${st.slug}`}
                    className="flex items-center justify-between text-xs p-2 rounded-lg hover:bg-slate-50 border border-slate-100"
                  >
                    <span className="font-semibold text-[#17202B] truncate">{st.name}</span>
                    <span className="text-[11px] text-[#F47B20] font-bold shrink-0">Visit →</span>
                  </Link>
                ))}
            </div>
          </div>
        </aside>

        {/* Product Results Grid */}
        <div className="lg:col-span-9">
          {filteredProducts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
              <p className="text-sm font-semibold text-[#17202B]">No products matched your current filters.</p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSelectedCategory('All');
                  setFlashOnly(false);
                  setMinRating(0);
                }}
                className="px-4 py-2 rounded-lg bg-[#142B4A] text-white text-xs font-bold"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Product Comparison Modal */}
      {showCompareModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <GitCompare className="w-5 h-5 text-[#F47B20]" />
                <h2 className="font-heading font-bold text-base text-[#17202B]">
                  Product Comparison ({compareProducts.length})
                </h2>
              </div>
              <div className="flex items-center gap-3">
                {compareProducts.length > 0 && (
                  <button
                    type="button"
                    onClick={clearCompare}
                    className="text-xs font-bold text-rose-600 hover:underline"
                  >
                    Clear All
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowCompareModal(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-auto">
              {compareProducts.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  Select the compare icon on up to 4 products to inspect prices, ratings, and specs side-by-side.
                </p>
              ) : (
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200">
                      <th className="py-2 pr-4 font-bold text-slate-500 w-32">Feature</th>
                      {compareProducts.map((cp) => (
                        <th key={cp.id} className="py-2 px-3 min-w-[180px] align-top">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              to={`/product/${cp.slug}`}
                              onClick={() => setShowCompareModal(false)}
                              className="font-bold text-[#17202B] hover:underline line-clamp-2"
                            >
                              {cp.title}
                            </Link>
                            <button
                              type="button"
                              onClick={() => toggleCompareProduct(cp.id)}
                              className="text-slate-400 hover:text-rose-500"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-3 font-semibold text-slate-500">Preview</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-3 px-3">
                          <img
                            src={cp.images[0] || '/images/hero-marketplace.jpg'}
                            alt={cp.title}
                            className="w-20 h-20 rounded-lg object-cover bg-slate-100"
                          />
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 font-semibold text-slate-500">Price</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-3 px-3 font-extrabold text-[#142B4A] tabular-nums">
                          {formatCurrency(cp.discount_price || cp.price, currency)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 font-semibold text-slate-500">Seller</td>
                      {compareProducts.map((cp) => {
                        const st = stores.find((s) => s.id === cp.store_id);
                        return (
                          <td key={cp.id} className="py-3 px-3 font-medium text-slate-700">
                            {st?.name || 'Verified Store'}
                          </td>
                        );
                      })}
                    </tr>
                    <tr>
                      <td className="py-3 font-semibold text-slate-500">Rating</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-3 px-3">
                          <span className="inline-flex items-center gap-1 font-bold">
                            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                            {(cp.rating || 4.8).toFixed(1)}
                          </span>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 font-semibold text-slate-500">Availability</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-3 px-3">
                          {cp.stock > 0 ? `${cp.stock} in stock` : 'Out of stock'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 font-semibold text-slate-500">Action</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => addToCart(cp, 1)}
                            className="px-3 py-1.5 rounded-lg bg-[#F47B20] text-white font-bold inline-flex items-center gap-1"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            <span>Add to Cart</span>
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
