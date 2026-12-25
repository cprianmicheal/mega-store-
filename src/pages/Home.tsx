import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Store as StoreIcon,
  ShieldCheck,
  Truck,
  CheckCircle2,
  MapPin,
  Search,
} from 'lucide-react';
import { useStore } from '../store';
import { ProductCard } from '../components/ProductCard';
import { NIGERIA_STATE_NAMES, PACKAGE_TYPES, getLGAsForState } from '../data/nigeriaLocations';

export default function Home() {
  const { cms, products, stores, categories, recentlyViewedIds } = useStore();
  const navigate = useNavigate();
  const [bannerIndex, setBannerIndex] = useState(0);
  const [countdown, setCountdown] = useState({ hours: 6, minutes: 42, seconds: 19 });

  // Homepage Logistics Search state
  const [pickupState, setPickupState] = useState('Lagos');
  const [pickupLga, setPickupLga] = useState('Ikeja');
  const [deliveryState, setDeliveryState] = useState('FCT Abuja');
  const [deliveryLga, setDeliveryLga] = useState('');
  const [packageType, setPackageType] = useState<string>(PACKAGE_TYPES[0]);

  const pickupLgas = useMemo(() => getLGAsForState(pickupState), [pickupState]);
  const deliveryLgas = useMemo(() => getLGAsForState(deliveryState), [deliveryState]);

  const handleLogisticsSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (pickupState) params.set('pickupState', pickupState);
    if (pickupLga) params.set('pickupLga', pickupLga);
    if (deliveryState) params.set('deliveryState', deliveryState);
    if (deliveryLga) params.set('deliveryLga', deliveryLga);
    if (packageType) params.set('packageType', packageType);
    navigate(`/logistics?${params.toString()}`);
  };

  const activeBanners = useMemo(() => {
    const list = (cms.banners || []).filter((b) => b.isActive).sort((a, b) => a.position - b.position);
    return list.length > 0 ? list : [];
  }, [cms.banners]);

  const activeCampaigns = useMemo(
    () => (cms.campaigns || []).filter((c) => c.isActive),
    [cms.campaigns]
  );

  // Auto rotate hero banner every 6s
  useEffect(() => {
    if (activeBanners.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % activeBanners.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [activeBanners.length]);

  // Flash sale countdown ticker
  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0) return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 6, minutes: 0, seconds: 0 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const liveProducts = useMemo(
    () => products.filter((p) => p.is_published !== false && p.is_available !== false),
    [products]
  );

  const flashSales = useMemo(
    () => liveProducts.filter((p) => p.is_flash_sale || (p.discount_price && p.discount_price < p.price)).slice(0, 4),
    [liveProducts]
  );

  const trendingProducts = useMemo(
    () => [...liveProducts].sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0)).slice(0, 4),
    [liveProducts]
  );

  const bestSellingProducts = useMemo(
    () => [...liveProducts].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 4),
    [liveProducts]
  );

  const newArrivals = useMemo(
    () =>
      [...liveProducts]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 4),
    [liveProducts]
  );

  const recentlyViewed = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => liveProducts.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 4),
    [recentlyViewedIds, liveProducts]
  );

  const activeStores = useMemo(() => stores.filter((s) => s.status === 'active'), [stores]);

  const orderedSections = useMemo(
    () => [...(cms.sections || [])].filter((s) => s.isVisible).sort((a, b) => a.position - b.position),
    [cms.sections]
  );

  const currentBanner = activeBanners[bannerIndex % Math.max(1, activeBanners.length)];

  return (
    <div className="pb-12 space-y-10">
      {orderedSections.map((section) => {
        if (section.type === 'hero_carousel' && currentBanner) {
          return (
            <section key={section.id} className="max-w-7xl mx-auto px-4 pt-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Main Hero Carousel */}
                <div className="lg:col-span-9 relative rounded-2xl overflow-hidden bg-[#142B4A] min-h-[320px] sm:min-h-[390px] flex items-center shadow-sm">
                  <img
                    src={currentBanner.imageUrl || '/images/hero-marketplace.jpg'}
                    alt={currentBanner.title}
                    className="absolute inset-0 w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#142B4A]/95 via-[#142B4A]/70 to-transparent" />

                  <div className="relative z-10 p-6 sm:p-10 max-w-xl text-white space-y-4">
                    {currentBanner.badgeText && (
                      <span
                        className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded text-white"
                        style={{ backgroundColor: 'var(--ms-secondary)' }}
                      >
                        {currentBanner.badgeText}
                      </span>
                    )}
                    <h1 className="font-heading text-2xl sm:text-4xl font-extrabold leading-tight">
                      {currentBanner.title}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                      {currentBanner.subtitle}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Link
                        to={currentBanner.ctaLink || '/explore'}
                        className="px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold text-white inline-flex items-center gap-2 shadow-sm hover:opacity-95"
                        style={{ backgroundColor: 'var(--ms-button-bg)' }}
                      >
                        <span>{currentBanner.ctaText || 'Shop Now'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      <Link
                        to="/sell"
                        className="px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold bg-white/15 hover:bg-white/25 text-white backdrop-blur-xs border border-white/20"
                      >
                        Open Your Store Free
                      </Link>
                    </div>
                  </div>

                  {activeBanners.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setBannerIndex((prev) => (prev - 1 + activeBanners.length) % activeBanners.length)
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 text-white flex items-center justify-center"
                        aria-label="Previous banner"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBannerIndex((prev) => (prev + 1) % activeBanners.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/35 hover:bg-black/60 text-white flex items-center justify-center"
                        aria-label="Next banner"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <div className="absolute bottom-3 left-6 flex items-center gap-1.5">
                        {activeBanners.map((b, i) => (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => setBannerIndex(i)}
                            className={`h-1.5 rounded-full transition-all ${
                              i === bannerIndex ? 'w-6 bg-[#F47B20]' : 'w-2 bg-white/50'
                            }`}
                            aria-label={`Banner ${i + 1}`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Right Merchant Promo Card */}
                <div className="lg:col-span-3 flex flex-col gap-4">
                  <div className="flex-1 bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between">
                    <div className="space-y-2.5">
                      <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#F47B20] flex items-center justify-center">
                        <StoreIcon className="w-5 h-5" />
                      </div>
                      <h2 className="font-heading font-bold text-base text-[#17202B]">
                        Sell on {cms.branding.siteName}
                      </h2>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Register completely free, then subscribe for <strong>₦500/month</strong> to publish and sell. Customers always shop free.
                      </p>
                    </div>
                    <Link
                      to="/sell"
                      className="mt-4 w-full py-2.5 rounded-lg text-xs font-bold text-white text-center hover:opacity-95"
                      style={{ backgroundColor: 'var(--ms-primary)' }}
                    >
                      Launch Seller Store
                    </Link>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#17202B]">
                      <ShieldCheck className="w-4 h-4 text-[#16A36A]" />
                      <span>Multi-Vendor Escrow</span>
                    </div>
                    <div className="flex items-center gap-2 font-semibold text-[#17202B]">
                      <Truck className="w-4 h-4 text-[#F47B20]" />
                      <span>Per-Seller Tracking</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Active Festival / Seasonal Campaign Banner */}
              {activeCampaigns.length > 0 && (
                <div
                  className="mt-4 rounded-2xl border border-orange-200 p-5 sm:p-6 flex flex-col md:flex-row items-center justify-between gap-4"
                  style={{ backgroundColor: 'var(--ms-promo-bg)' }}
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={activeCampaigns[0].bannerImageUrl || '/images/promo-seasonal.jpg'}
                      alt={activeCampaigns[0].festival}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-orange-200"
                    />
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#F47B20]">
                        {activeCampaigns[0].festival}
                      </span>
                      <h3 className="font-heading font-bold text-base sm:text-lg text-[#17202B]">
                        {activeCampaigns[0].headline}
                      </h3>
                      <p className="text-xs text-slate-600">{activeCampaigns[0].description}</p>
                    </div>
                  </div>
                  <Link
                    to={activeCampaigns[0].ctaLink || '/explore?flash=true'}
                    className="shrink-0 px-4 py-2.5 rounded-lg text-xs font-bold text-white"
                    style={{ backgroundColor: activeCampaigns[0].accentColor || '#F47B20' }}
                  >
                    {activeCampaigns[0].ctaText || 'Shop Campaign'}
                  </Link>
                </div>
              )}

              {/* FIND LOGISTICS & DELIVERY SERVICES SECTION */}
              <div className="mt-6 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#142B4A] text-white flex items-center justify-center shrink-0">
                      <Truck className="w-5 h-5 text-[#F47B20]" />
                    </div>
                    <div>
                      <h2 className="font-heading text-base sm:text-lg font-extrabold text-[#142B4A] tracking-tight">
                        FIND LOGISTICS &amp; DELIVERY SERVICES
                      </h2>
                      <p className="text-xs text-slate-500">
                        Verified dispatch riders, interstate couriers &amp; haulage partners across all 36 Nigerian states &amp; FCT Abuja
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <Link to="/track" className="text-[#142B4A] hover:text-[#F47B20] px-3 py-1.5 rounded-lg border border-slate-200">
                      Track Shipment
                    </Link>
                    <Link to="/logistics/register" className="text-white bg-[#142B4A] hover:opacity-95 px-3 py-1.5 rounded-lg">
                      Register Logistics Free
                    </Link>
                  </div>
                </div>

                <form onSubmit={handleLogisticsSearch} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#F47B20]" />
                      <span>Pickup State</span>
                    </label>
                    <select
                      value={pickupState}
                      onChange={(e) => {
                        setPickupState(e.target.value);
                        setPickupLga('');
                      }}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-[#F3F5F8] text-[#142B4A] font-semibold focus:outline-none focus:border-[#142B4A]"
                    >
                      <option value="">Any State</option>
                      {NIGERIA_STATE_NAMES.map((st) => (
                        <option key={`hp-p-${st}`} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Pickup City / LGA</label>
                    <select
                      value={pickupLga}
                      onChange={(e) => setPickupLga(e.target.value)}
                      disabled={!pickupState}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-[#F3F5F8] text-[#142B4A] font-semibold focus:outline-none focus:border-[#142B4A] disabled:opacity-50"
                    >
                      <option value="">All Cities / LGAs</option>
                      {pickupLgas.map((lga) => (
                        <option key={`hp-plga-${lga}`} value={lga}>
                          {lga}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#142B4A]" />
                      <span>Delivery State</span>
                    </label>
                    <select
                      value={deliveryState}
                      onChange={(e) => {
                        setDeliveryState(e.target.value);
                        setDeliveryLga('');
                      }}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-[#F3F5F8] text-[#142B4A] font-semibold focus:outline-none focus:border-[#142B4A]"
                    >
                      <option value="">Any State</option>
                      {NIGERIA_STATE_NAMES.map((st) => (
                        <option key={`hp-d-${st}`} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Delivery City / LGA</label>
                    <select
                      value={deliveryLga}
                      onChange={(e) => setDeliveryLga(e.target.value)}
                      disabled={!deliveryState}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-[#F3F5F8] text-[#142B4A] font-semibold focus:outline-none focus:border-[#142B4A] disabled:opacity-50"
                    >
                      <option value="">All Cities / LGAs</option>
                      {deliveryLgas.map((lga) => (
                        <option key={`hp-dlga-${lga}`} value={lga}>
                          {lga}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Package Type</label>
                    <select
                      value={packageType}
                      onChange={(e) => setPackageType(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-[#F3F5F8] text-[#142B4A] font-semibold focus:outline-none focus:border-[#142B4A]"
                    >
                      {PACKAGE_TYPES.map((pt) => (
                        <option key={pt} value={pt}>
                          {pt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full py-2.5 px-4 rounded-lg bg-[#F47B20] hover:opacity-95 text-white font-bold flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <Search className="w-4 h-4" />
                      <span>Search Providers</span>
                    </button>
                  </div>
                </form>
              </div>
            </section>
          );
        }

        if (section.type === 'categories_strip') {
          return (
            <section key={section.id} className="max-w-7xl mx-auto px-4">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-heading text-lg sm:text-xl font-bold text-[#17202B]">{section.title}</h2>
                <Link to="/explore" className="text-xs font-bold text-[#142B4A] hover:text-[#F47B20] flex items-center gap-1">
                  <span>View All</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {categories
                  .filter((c) => c.is_active)
                  .map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/explore?category=${encodeURIComponent(cat.name)}`}
                      className="group bg-white rounded-xl border border-slate-200 hover:border-[#142B4A] p-3 flex flex-col items-center text-center gap-2.5 transition-all"
                    >
                      <div className="w-full h-20 rounded-lg overflow-hidden bg-[#F3F5F8]">
                        <img
                          src={cat.image_url || '/images/hero-marketplace.jpg'}
                          alt={cat.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <span className="text-xs font-bold text-[#17202B] group-hover:text-[#F47B20]">
                        {cat.name}
                      </span>
                    </Link>
                  ))}
              </div>
            </section>
          );
        }

        if (section.type === 'flash_sales' && flashSales.length > 0) {
          return (
            <section key={section.id} className="max-w-7xl mx-auto px-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#F47B20] text-white flex items-center justify-center">
                      <Clock className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-heading text-lg font-bold text-[#17202B]">{section.title}</h2>
                      {section.subtitle && <p className="text-xs text-slate-500">{section.subtitle}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="text-slate-500">Ends in:</span>
                    <span className="bg-[#142B4A] text-white px-2.5 py-1 rounded font-mono tabular-nums">
                      {String(countdown.hours).padStart(2, '0')}h : {String(countdown.minutes).padStart(2, '0')}m :{' '}
                      {String(countdown.seconds).padStart(2, '0')}s
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {flashSales.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'featured_sellers' && activeStores.length > 0) {
          return (
            <section key={section.id} className="max-w-7xl mx-auto px-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-heading text-lg sm:text-xl font-bold text-[#17202B]">{section.title}</h2>
                  {section.subtitle && <p className="text-xs text-slate-500">{section.subtitle}</p>}
                </div>
                <Link to="/sell" className="text-xs font-bold text-[#F47B20] hover:underline">
                  Become a Seller
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeStores.slice(0, 3).map((st) => (
                  <Link
                    key={st.id}
                    to={`/store/${st.slug}`}
                    className="group bg-white rounded-2xl border border-slate-200 hover:border-[#142B4A] overflow-hidden transition-all flex flex-col"
                  >
                    <div className="h-28 bg-[#142B4A] relative overflow-hidden">
                      <img
                        src={st.cover_url || '/images/hero-marketplace.jpg'}
                        alt={st.name}
                        className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <div className="p-4 flex items-start gap-3">
                      <img
                        src={st.logo_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(st.name)}`}
                        alt={st.name}
                        className="w-12 h-12 rounded-xl border-2 border-white -mt-8 relative z-10 bg-white object-cover shadow-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-bold text-sm text-[#17202B] truncate">{st.name}</h3>
                          {st.is_verified && <CheckCircle2 className="w-3.5 h-3.5 text-[#16A36A] shrink-0" />}
                        </div>
                        <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{st.description}</p>
                        <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                          <span>{st.location}</span>
                          <span className="text-[#F47B20] group-hover:underline">Visit Store →</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          );
        }

        // Standard Product Grid Sections
        let sectionList = liveProducts;
        if (section.type === 'trending_products') sectionList = trendingProducts;
        else if (section.type === 'best_selling') sectionList = bestSellingProducts;
        else if (section.type === 'new_arrivals') sectionList = newArrivals;
        else if (section.type === 'special_offers') sectionList = flashSales.length ? flashSales : liveProducts.slice(0, 4);
        else if (section.type === 'recommended_products') sectionList = liveProducts.slice(0, 4);
        else if (section.type === 'recently_viewed') sectionList = recentlyViewed;
        else return null;

        if (sectionList.length === 0) return null;

        return (
          <section key={section.id} className="max-w-7xl mx-auto px-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-heading text-lg sm:text-xl font-bold text-[#17202B]">{section.title}</h2>
                {section.subtitle && <p className="text-xs text-slate-500">{section.subtitle}</p>}
              </div>
              <Link to="/explore" className="text-xs font-bold text-[#142B4A] hover:text-[#F47B20] flex items-center gap-1">
                <span>See More</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {sectionList.map((product) => (
                <ProductCard key={`${section.id}-${product.id}`} product={product} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
