import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  ShoppingCart,
  User,
  X,
  Globe,
  Heart,
  Store as StoreIcon,
  ShieldCheck,
  Tag,
  GitCompare,
  Package,
  Truck,
} from 'lucide-react';
import { getProductPath, useStore } from '../store';
import { CURRENCIES, formatCurrency } from '../lib/utils';
import { CurrencyModal } from './CurrencyModal';
import { AuthModal } from './AuthModal';
import { GlobalSecurityTrustModal } from './GlobalSecurityTrustModal';
import { Footer } from './Footer';
import { MobileBottomNav } from './MobileBottomNav';
import { RotatingLoader } from './RotatingLoader';
import { LiveOrderNotifications } from './LiveOrderNotifications';
import { AppInstallPrompt, PWAInstallButton } from './AppInstallPrompt';
import { OfflineIndicator } from './OfflineIndicator';
import { SUPABASE_RECONNECTED_EVENT } from '../lib/supabase';

const DEFAULT_LOGO_URL = 'https://i.ibb.co/zVdrDn6n/Mega-Store-Shopping-Logo.png';

export function Layout() {
  const {
    cart,
    wishlist,
    compareProductIds,
    user,
    isAuthenticated,
    currency,
    toasts,
    removeToast,
    cms,
    categories,
    products,
    stores,
    loadPublicCms,
    loadPublicExperience,
    loadPublicGateways,
    syncRevenueSettings,
    fetchGlobalSupabaseProducts,
    initRealtimeMarketplaceSync,
  } = useStore();

  const [isCurrencyModalOpen, setIsCurrencyModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchCategory, setSearchCategory] = useState('All');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    document.documentElement.scrollTop = 0;
  }, [location.pathname, location.search]);

  const isDedicatedAdminRoute =
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/@admin') ||
    location.pathname.startsWith('/$admin') ||
    location.pathname.startsWith('/%admin');

  // Hydrate dynamic CMS, experience settings, gateways, revenue settings, Supabase data & Realtime sync on startup
  useEffect(() => {
    loadPublicCms();
    loadPublicExperience();
    loadPublicGateways();
    syncRevenueSettings();
    fetchGlobalSupabaseProducts();
    let unsubscribe = initRealtimeMarketplaceSync();

    const handleReconnect = () => {
      unsubscribe?.();
      loadPublicCms();
      loadPublicExperience();
      fetchGlobalSupabaseProducts();
      unsubscribe = initRealtimeMarketplaceSync();
    };
    window.addEventListener(SUPABASE_RECONNECTED_EVENT, handleReconnect);

    return () => {
      window.removeEventListener(SUPABASE_RECONNECTED_EVENT, handleReconnect);
      unsubscribe?.();
    };
  }, []);

  // Apply dynamic CMS CSS variables, site title & favicon without code deployment
  useEffect(() => {
    const root = document.documentElement;
    if (cms?.colors) {
      root.style.setProperty('--ms-primary', cms.colors.primary);
      root.style.setProperty('--ms-secondary', cms.colors.secondary);
      root.style.setProperty('--ms-header-bg', cms.colors.headerBg);
      root.style.setProperty('--ms-footer-bg', cms.colors.footerBg);
      root.style.setProperty('--ms-bg', cms.colors.background);
      root.style.setProperty('--ms-text', cms.colors.text);
      root.style.setProperty('--ms-button-bg', cms.colors.buttonBg);
      root.style.setProperty('--ms-nav-bg', cms.colors.navBg);
      root.style.setProperty('--ms-promo-bg', cms.colors.promoBg);
    }
    if (cms?.branding?.siteName) {
      document.title = `${cms.branding.siteName} — ${cms.branding.tagline || 'Multi-Vendor Marketplace'}`;
    }
    if (cms?.branding?.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = cms.branding.faviconUrl;
    }
  }, [cms]);

  // Direct private /#admin route support (no public storefront buttons or links)
  useEffect(() => {
    const checkHashRoute = () => {
      if (window.location.hash === '#admin' || window.location.hash.startsWith('#admin/')) {
        navigate('/admin/super');
      }
    };
    checkHashRoute();
    window.addEventListener('hashchange', checkHashRoute);
    return () => window.removeEventListener('hashchange', checkHashRoute);
  }, [navigate]);

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { products: [], stores: [] };
    const matchedProducts = products
      .filter((p) => {
        if (p.is_published === false || p.is_available === false) return false;
        const catMatch = searchCategory === 'All' || (p.category || '').toLowerCase() === searchCategory.toLowerCase();
        if (!catMatch) return false;
        return (
          p.title.toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q) ||
          (p.tags || []).some((t) => t.toLowerCase().includes(q))
        );
      })
      .slice(0, 5);

    const matchedStores = stores
      .filter((s) => s.status === 'active' && s.name.toLowerCase().includes(q))
      .slice(0, 3);

    return { products: matchedProducts, stores: matchedStores };
  }, [searchQuery, searchCategory, products, stores]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (searchCategory !== 'All') params.set('category', searchCategory);
    navigate(`/explore${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const currentCurrency = CURRENCIES[currency] || CURRENCIES.NGN;

  return (
    <div
      className="min-h-screen flex flex-col font-sans"
      style={{ backgroundColor: 'var(--ms-bg)', color: 'var(--ms-text)' }}
    >
      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed top-20 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start justify-between p-3.5 rounded-xl shadow-lg border bg-white text-[#17202B] ${
                toast.type === 'success'
                  ? 'border-emerald-200'
                  : toast.type === 'error'
                  ? 'border-rose-200'
                  : toast.type === 'warning'
                  ? 'border-amber-200'
                  : 'border-slate-200'
              }`}
            >
              <div className="text-xs leading-relaxed pr-3">
                {toast.title && <div className="font-bold text-[#17202B] mb-0.5">{toast.title}</div>}
                <div className="text-slate-600">{toast.message}</div>
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="text-slate-400 hover:text-slate-700 p-0.5"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {!isDedicatedAdminRoute && (
        <>
          {/* ZONE 1: Dynamic Announcement Strip */}
          {cms?.branding?.showAnnouncement && (
            <div
              className="text-white text-xs py-2 px-4"
              style={{ backgroundColor: 'var(--ms-nav-bg)' }}
            >
              <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
                <Link
                  to={cms.branding.announcementLink || '/explore'}
                  className="truncate font-medium hover:underline flex items-center gap-2"
                >
                  <Tag className="w-3.5 h-3.5 shrink-0 text-[#F47B20]" />
                  <span className="truncate">{cms.branding.announcementText}</span>
                </Link>
                <div className="hidden md:flex items-center gap-4 shrink-0 text-[11px] text-slate-200">
                  <button
                    type="button"
                    onClick={() => setIsSecurityModalOpen(true)}
                    className="hover:text-white flex items-center gap-1 font-medium"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Buyer Protection</span>
                  </button>
                  <Link to="/account" className="hover:text-white flex items-center gap-1 font-medium">
                    <Package className="w-3.5 h-3.5" />
                    <span>Track Orders</span>
                  </Link>
                </div>
              </div>
            </div>
          )}

          {/* ZONE 2: Primary Storefront Navigation + Live Autocomplete Search */}
          <header
            className="sticky top-0 z-40 border-b border-slate-200 shadow-xs"
            style={{ backgroundColor: 'var(--ms-header-bg)' }}
          >
            <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3 md:gap-6">
              {/* Brand Identity */}
              <Link to="/" className="flex items-center gap-2.5 shrink-0">
                <img
                  src={cms?.branding?.logoUrl || DEFAULT_LOGO_URL}
                  alt={cms?.branding?.siteName || 'Mega Store'}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = DEFAULT_LOGO_URL;
                  }}
                  className="h-9 w-auto max-w-[140px] object-contain rounded-md"
                />
                <div className="leading-tight">
                  <span className="font-heading font-extrabold text-lg tracking-tight text-[#142B4A] block">
                    {cms?.branding?.siteName || 'Mega Store'}
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 hidden sm:block">
                    {cms?.branding?.tagline || 'Multi-Vendor Marketplace'}
                  </span>
                </div>
              </Link>

              {/* Center Search with Category Selector & Suggestions */}
              <div ref={searchContainerRef} className="hidden md:block flex-1 max-w-2xl relative">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex items-center rounded-lg border border-slate-300 bg-white overflow-hidden focus-within:border-[#142B4A] focus-within:ring-2 focus-within:ring-[#142B4A]/15"
                >
                  <select
                    value={searchCategory}
                    onChange={(e) => setSearchCategory(e.target.value)}
                    className="bg-slate-50 border-r border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
                    aria-label="Filter category"
                  >
                    <option value="All">All Categories</option>
                    {categories
                      .filter((c) => c.is_active)
                      .map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                  <input
                    type="text"
                    value={searchQuery}
                    onFocus={() => setShowSuggestions(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowSuggestions(true);
                    }}
                    placeholder="Search products, brands, or verified stores..."
                    className="flex-1 px-3.5 py-2 text-sm text-[#17202B] placeholder-slate-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2.5 text-white font-semibold text-xs flex items-center gap-1.5 transition-opacity hover:opacity-95"
                    style={{ backgroundColor: 'var(--ms-button-bg)' }}
                  >
                    <Search className="w-4 h-4" />
                    <span>Search</span>
                  </button>
                </form>

                {/* Live Search Suggestions Dropdown */}
                {showSuggestions && searchQuery.trim().length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white rounded-xl border border-slate-200 shadow-xl z-50 overflow-hidden">
                    {suggestions.stores.length > 0 && (
                      <div className="p-2 border-b border-slate-100">
                        <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Verified Stores
                        </div>
                        {suggestions.stores.map((st) => (
                          <Link
                            key={st.id}
                            to={`/store/${st.slug}`}
                            onClick={() => setShowSuggestions(false)}
                            className="flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-slate-50 text-xs"
                          >
                            <span className="font-semibold text-[#17202B] flex items-center gap-2">
                              <StoreIcon className="w-3.5 h-3.5 text-[#F47B20]" />
                              {st.name}
                            </span>
                            <span className="text-[11px] text-slate-400">Visit Store</span>
                          </Link>
                        ))}
                      </div>
                    )}

                    <div className="p-2">
                      <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Matching Products
                      </div>
                      {suggestions.products.length === 0 ? (
                        <div className="px-3 py-4 text-xs text-slate-500 text-center">
                          No exact match. Press Search to browse all results for "{searchQuery}".
                        </div>
                      ) : (
                        suggestions.products.map((prod) => (
                          <Link
                            key={prod.id}
                            to={getProductPath(prod, stores)}
                            onClick={() => setShowSuggestions(false)}
                            className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg hover:bg-slate-50"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={prod.images[0] || '/images/hero-marketplace.jpg'}
                                alt={prod.title}
                                className="w-9 h-9 rounded-md object-cover bg-slate-100 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-[#17202B] truncate">{prod.title}</div>
                                <div className="text-[11px] text-slate-400">{prod.category}</div>
                              </div>
                            </div>
                            <span className="text-xs font-bold text-[#142B4A] tabular-nums shrink-0">
                              {formatCurrency(prod.discount_price || prod.price, currency)}
                            </span>
                          </Link>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Utility Actions */}
              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsCurrencyModalOpen(true)}
                  className="hidden sm:flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                  title="Change Display Currency"
                >
                  <Globe className="w-3.5 h-3.5 text-[#142B4A]" />
                  <span>{currentCurrency.code}</span>
                </button>

                <PWAInstallButton />

                <Link
                  to="/explore?compare=true"
                  className="hidden lg:flex items-center gap-1 px-2.5 py-2 rounded-lg hover:bg-slate-100 text-xs font-semibold text-slate-700 relative"
                  title="Compare Products"
                >
                  <GitCompare className="w-4 h-4 text-[#142B4A]" />
                  {compareProductIds.length > 0 && (
                    <span className="bg-[#142B4A] text-white text-[10px] font-bold px-1.5 rounded-full tabular-nums">
                      {compareProductIds.length}
                    </span>
                  )}
                </Link>

                <Link
                  to="/wishlist"
                  className="p-2 rounded-lg hover:bg-slate-100 text-slate-700 relative"
                  title="Saved Wishlist"
                >
                  <Heart className="w-5 h-5" />
                  {wishlist.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-[#F47B20] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                      {wishlist.length}
                    </span>
                  )}
                </Link>

                <Link
                  to="/cart"
                  className="p-2 rounded-lg hover:bg-slate-100 text-slate-700 relative"
                  title="Shopping Cart"
                >
                  <ShoppingCart className="w-5 h-5" />
                  {cartCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-[#F47B20] text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                      {cartCount}
                    </span>
                  )}
                </Link>

                {isAuthenticated ? (
                  <Link
                    to="/account"
                    className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#17202B]"
                  >
                    <User className="w-4 h-4 text-[#142B4A]" />
                    <span className="max-w-[90px] truncate">{user.full_name.split(' ')[0]}</span>
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsAuthModalOpen(true)}
                    className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-[#17202B]"
                  >
                    <User className="w-4 h-4 text-[#142B4A]" />
                    <span>Sign In</span>
                  </button>
                )}

                <Link
                  to="/sell"
                  className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-xs font-bold shadow-xs hover:opacity-95 transition-opacity"
                  style={{ backgroundColor: 'var(--ms-primary)' }}
                >
                  <StoreIcon className="w-3.5 h-3.5 text-[#F47B20]" />
                  <span>Sell Free</span>
                </Link>
              </div>
            </div>

            {/* Mobile Search Row */}
            <div className="md:hidden px-4 pb-3">
              <form onSubmit={handleSearchSubmit} className="flex items-center rounded-lg border border-slate-300 bg-white overflow-hidden">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products or stores..."
                  className="flex-1 px-3 py-2 text-xs text-[#17202B] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 text-white"
                  style={{ backgroundColor: 'var(--ms-button-bg)' }}
                  aria-label="Search"
                >
                  <Search className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* ZONE 3: Final Website Navigation Structure (Desktop) */}
            <div className="border-t border-slate-100 bg-white hidden md:block">
              <div className="max-w-7xl mx-auto px-4 flex items-center justify-between h-10 text-xs font-medium text-[#142B4A] overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-5 shrink-0">
                  <Link to="/" className="hover:text-[#F47B20] transition-colors whitespace-nowrap font-semibold">
                    Home
                  </Link>
                  <Link to="/explore" className="hover:text-[#F47B20] transition-colors whitespace-nowrap font-semibold">
                    Shop Products
                  </Link>
                  <Link to="/services" className="hover:text-[#F47B20] transition-colors whitespace-nowrap">
                    Services
                  </Link>
                  <Link to="/advertise" className="hover:text-[#F47B20] transition-colors whitespace-nowrap font-semibold">
                    Advertise
                  </Link>
                  <Link to="/jobs" className="hover:text-[#F47B20] transition-colors whitespace-nowrap">
                    Jobs &amp; Opportunities
                  </Link>
                  <Link to="/logistics" className="hover:text-[#F47B20] transition-colors whitespace-nowrap font-semibold flex items-center gap-1">
                    <Truck className="w-3.5 h-3.5 text-[#F47B20]" />
                    <span>Logistics &amp; Delivery</span>
                  </Link>
                  <Link to="/logistics?mode=riders" className="hover:text-[#F47B20] transition-colors whitespace-nowrap">
                    Find a Dispatch Rider
                  </Link>
                  <Link to="/track" className="hover:text-[#F47B20] transition-colors whitespace-nowrap">
                    Track Shipment
                  </Link>
                  <Link to="/account" className="hover:text-[#F47B20] transition-colors whitespace-nowrap">
                    My Account
                  </Link>
                </div>
                <div className="flex items-center gap-4 shrink-0 text-xs">
                  {user.role === 'logistics_provider' ? (
                    <Link to="/logistics/dashboard" className="text-[#F47B20] hover:underline font-bold whitespace-nowrap">
                      Logistics Dashboard
                    </Link>
                  ) : (
                    <Link to="/logistics/register" className="hover:text-[#F47B20] font-semibold whitespace-nowrap">
                      Dispatch Partner Sign Up
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </header>
        </>
      )}

      {/* Main Content (with bottom spacing on mobile so 7-item bar never overlaps content) */}
      <main className={isDedicatedAdminRoute ? 'flex-1 w-full' : 'flex-1 w-full pb-20 lg:pb-0'}>
        <Outlet />
      </main>

      {!isDedicatedAdminRoute && <Footer />}
      {!isDedicatedAdminRoute && <MobileBottomNav />}
      {!isDedicatedAdminRoute && <LiveOrderNotifications />}
      {!isDedicatedAdminRoute && <AppInstallPrompt />}
      <OfflineIndicator />
      <RotatingLoader />

      {/* Utility Modals */}
      <CurrencyModal isOpen={isCurrencyModalOpen} onClose={() => setIsCurrencyModalOpen(false)} />
      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
      <GlobalSecurityTrustModal isOpen={isSecurityModalOpen} onClose={() => setIsSecurityModalOpen(false)} />
    </div>
  );
}
