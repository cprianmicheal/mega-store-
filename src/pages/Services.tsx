import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  MapPin,
  Search,
  Star,
  CheckCircle2,
  Calendar,
  ArrowRight,
  X,
  Plus,
  Truck,
} from 'lucide-react';
import { useStore } from '../store';
import { formatCurrency } from '../lib/utils';
import { NIGERIA_STATE_NAMES } from '../data/nigeriaLocations';
import { ServiceItem } from '../types';

export default function Services() {
  const {
    services,
    products,
    serviceBookings,
    addServiceBooking,
    addService,
    user,
    isAuthenticated,
    currency,
    addToast,
  } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const showMine = searchParams.get('mine') === '1';

  const [query, setQuery] = useState('');
  const [selectedState, setSelectedState] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  // Book service modal
  const [bookingTarget, setBookingTarget] = useState<ServiceItem | null>(null);
  const [custName, setCustName] = useState(isAuthenticated ? user.full_name : '');
  const [custPhone, setCustPhone] = useState(isAuthenticated ? user.phone || '' : '');
  const [custEmail, setCustEmail] = useState(isAuthenticated ? user.email || '' : '');
  const [prefDate, setPrefDate] = useState('');
  const [serviceAddress, setServiceAddress] = useState(isAuthenticated ? user.delivery_address || '' : '');
  const [serviceNotes, setServiceNotes] = useState('');

  // Add service modal
  const [showPostModal, setShowPostModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Home & Tech Repairs');
  const [newPrice, setNewPrice] = useState('15000');
  const [newUnit, setNewUnit] = useState('Per Visit');
  const [newLocation, setNewLocation] = useState('Lagos');
  const [newDescription, setNewDescription] = useState('');

  // Combine formal services + any product listings marked as 'service'
  const allServices: ServiceItem[] = useMemo(() => {
    const productDerived: ServiceItem[] = products
      .filter((p) => p.listing_type === 'service' && p.is_published)
      .map((p) => ({
        id: `svc-${p.id}`,
        provider_name: p.store?.name || 'Verified Merchant',
        provider_avatar: p.store?.logo_url || 'https://ui-avatars.com/api/?name=Service&background=142B4A&color=fff',
        title: p.title,
        category: p.category || 'Marketplace Service',
        description: p.description,
        price: p.discount_price || p.price,
        pricing_unit: 'Fixed Rate',
        location: p.store?.location || 'Nationwide',
        rating: p.rating || 4.8,
        reviews_count: p.reviews_count || 12,
        is_verified: Boolean(p.store?.is_verified),
        image: p.images[0] || '/images/promo-electronics.jpg',
        available_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      }));
    return [...services, ...productDerived];
  }, [services, products]);

  const categories = useMemo(
    () => Array.from(new Set(allServices.map((s) => s.category).filter(Boolean))),
    [allServices]
  );

  const filteredServices = useMemo(() => {
    return allServices.filter((s) => {
      if (selectedCategory && s.category !== selectedCategory) return false;
      if (selectedState && !s.location.toLowerCase().includes(selectedState.toLowerCase())) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        return (
          s.title.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.provider_name.toLowerCase().includes(q) ||
          s.location.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allServices, selectedCategory, selectedState, query]);

  const myBookings = useMemo(() => {
    if (!isAuthenticated) return serviceBookings;
    return serviceBookings.filter(
      (b) =>
        (user.email && b.customer_email?.toLowerCase() === user.email.toLowerCase()) ||
        b.customer_name.toLowerCase() === user.full_name.toLowerCase()
    );
  }, [serviceBookings, isAuthenticated, user]);

  const handleBookService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingTarget) return;
    if (!custName.trim() || !custPhone.trim() || !prefDate || !serviceAddress.trim()) {
      addToast('Please complete all required service booking fields.', 'error');
      return;
    }
    addServiceBooking({
      service_id: bookingTarget.id,
      service_title: bookingTarget.title,
      provider_name: bookingTarget.provider_name,
      customer_name: custName.trim(),
      customer_phone: custPhone.trim(),
      customer_email: custEmail.trim() || undefined,
      preferred_date: prefDate,
      service_address: serviceAddress.trim(),
      service_notes: serviceNotes.trim(),
      estimated_fee: bookingTarget.price,
      status: 'pending',
    });
    addToast('Service booking submitted.', 'success', 'Booking Confirmed');
    setBookingTarget(null);
    setServiceNotes('');
  };

  const handlePostService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDescription.trim()) {
      addToast('Please enter a service title and description.', 'error');
      return;
    }
    addService({
      id: `svc-${Date.now()}`,
      provider_name: user.business_name || user.full_name || 'Verified Provider',
      provider_avatar: user.avatar_url || 'https://ui-avatars.com/api/?name=Service&background=142B4A&color=fff',
      title: newTitle.trim(),
      category: newCategory,
      description: newDescription.trim(),
      price: Math.max(0, Number(newPrice) || 0),
      pricing_unit: newUnit,
      location: newLocation,
      rating: 5.0,
      reviews_count: 0,
      is_verified: isAuthenticated,
      image: '/images/promo-electronics.jpg',
      available_days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    });
    addToast('Service published to Mega Store directory.', 'success');
    setShowPostModal(false);
    setNewTitle('');
    setNewDescription('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Banner */}
      <div className="bg-[#142B4A] rounded-2xl p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F47B20]">
            <Briefcase className="w-4 h-4" />
            <span>Mega Store Services Marketplace</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">
            Trusted Technicians, Installers &amp; Business Services
          </h1>
          <p className="text-xs sm:text-sm text-slate-200">
            Find verified technicians, solar installers, device repair centers, and local professionals across Nigeria. Looking for delivery?{' '}
            <Link to="/logistics" className="text-[#F47B20] underline font-bold">
              Explore Logistics &amp; Dispatch
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSearchParams(showMine ? {} : { mine: '1' })}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors min-h-[44px] ${
              showMine
                ? 'bg-[#F47B20] border-[#F47B20] text-white'
                : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
            }`}
          >
            My Service Bookings ({myBookings.length})
          </button>
          <button
            type="button"
            onClick={() => setShowPostModal(true)}
            className="px-4 py-2.5 rounded-xl bg-white text-[#142B4A] text-xs font-bold inline-flex items-center gap-1.5 min-h-[44px]"
          >
            <Plus className="w-4 h-4 text-[#F47B20]" />
            <span>List a Service</span>
          </button>
        </div>
      </div>

      {/* Quick switch to Logistics banner */}
      <div className="bg-[#F3F5F8] border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#142B4A] text-white flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5 text-[#F47B20]" />
          </div>
          <div>
            <div className="text-xs font-bold text-[#142B4A]">Need Pickup, Haulage or Dispatch Riders?</div>
            <div className="text-[11px] text-slate-600">
              Compare verified courier fleets &amp; motorcycle riders across all 36 states and FCT Abuja.
            </div>
          </div>
        </div>
        <Link
          to="/logistics"
          className="px-4 py-2 rounded-lg bg-[#F47B20] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
        >
          <span>Find Logistics Partner</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {showMine ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-extrabold text-[#142B4A]">
              My Service Bookings ({myBookings.length})
            </h2>
            <button
              type="button"
              onClick={() => setSearchParams({})}
              className="text-xs font-bold text-[#F47B20]"
            >
              Browse All Services
            </button>
          </div>
          {myBookings.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              You have not booked any professional services yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myBookings.map((b) => (
                <div key={b.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#142B4A] text-sm">{b.service_title}</div>
                      <div className="text-slate-500">Provider: {b.provider_name}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 font-bold uppercase text-[10px] text-[#142B4A]">
                      {b.status}
                    </span>
                  </div>
                  <div className="text-slate-600 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#F47B20]" />
                    <span>Preferred Date: {b.preferred_date}</span>
                  </div>
                  <div className="text-slate-600 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{b.service_address}</span>
                  </div>
                  <div className="font-extrabold text-[#142B4A] tabular-nums">
                    Estimated Fee: {formatCurrency(b.estimated_fee, currency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Filter Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div className="md:col-span-2 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search solar installation, laptop repair, home services..."
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
              />
            </div>
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="px-3 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#142B4A]"
            >
              <option value="">All Nigerian States</option>
              {NIGERIA_STATE_NAMES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-2.5 rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#142B4A]"
            >
              <option value="">All Service Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Results */}
          {filteredServices.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
              <Briefcase className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="font-heading text-base font-bold text-[#142B4A]">
                No marketplace service listings match your filter yet
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Be the first provider in this category or list your service directly so customers across Nigeria can book you.
              </p>
              <button
                type="button"
                onClick={() => setShowPostModal(true)}
                className="px-4 py-2.5 rounded-xl bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 text-[#F47B20]" />
                <span>Offer a Service</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredServices.map((svc) => (
                <div
                  key={svc.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow"
                >
                  <div>
                    <img src={svc.image} alt={svc.title} className="w-full h-40 object-cover bg-slate-100" />
                    <div className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#F47B20] uppercase">{svc.category}</span>
                        <span className="inline-flex items-center gap-1 font-bold text-[#142B4A]">
                          <Star className="w-3.5 h-3.5 fill-[#F47B20] text-[#F47B20]" />
                          {svc.rating.toFixed(1)}
                        </span>
                      </div>
                      <h3 className="font-heading font-bold text-sm text-[#142B4A] line-clamp-2">{svc.title}</h3>
                      <p className="text-xs text-slate-600 line-clamp-2">{svc.description}</p>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        <span>{svc.location}</span>
                        {svc.is_verified && (
                          <span className="inline-flex items-center gap-0.5 text-emerald-700 font-bold ml-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verified
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <div className="text-[10px] text-slate-500 uppercase font-bold">{svc.pricing_unit}</div>
                      <div className="text-sm font-extrabold text-[#142B4A] tabular-nums">
                        {formatCurrency(svc.price, currency)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBookingTarget(svc)}
                      className="px-3.5 py-2 rounded-lg bg-[#142B4A] hover:bg-[#0f213a] text-white text-xs font-bold min-h-[40px]"
                    >
                      Book Service
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Book Service Modal */}
      {bookingTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-base text-[#142B4A]">Book Service</h3>
              <button
                type="button"
                onClick={() => setBookingTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="font-bold text-[#142B4A]">{bookingTarget.title}</div>
              <div className="text-slate-500">
                {bookingTarget.provider_name} • {formatCurrency(bookingTarget.price, currency)}
              </div>
            </div>
            <form onSubmit={handleBookService} className="space-y-3 text-xs">
              <input
                type="text"
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder="Your Full Name *"
                required
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="tel"
                  value={custPhone}
                  onChange={(e) => setCustPhone(e.target.value)}
                  placeholder="Phone / WhatsApp *"
                  required
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
                <input
                  type="date"
                  value={prefDate}
                  onChange={(e) => setPrefDate(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <input
                type="email"
                value={custEmail}
                onChange={(e) => setCustEmail(e.target.value)}
                placeholder="Email address (optional)"
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                value={serviceAddress}
                onChange={(e) => setServiceAddress(e.target.value)}
                placeholder="Service location / street address *"
                required
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <textarea
                rows={2}
                value={serviceNotes}
                onChange={(e) => setServiceNotes(e.target.value)}
                placeholder="Additional details..."
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#F47B20] text-white font-bold min-h-[44px]">
                Confirm Service Request
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Post Service Modal */}
      {showPostModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-heading font-bold text-base text-[#142B4A]">Publish a Service</h3>
              <button type="button" onClick={() => setShowPostModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePostService} className="space-y-3 text-xs">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Service Title (e.g. Solar Inverter Setup)"
                required
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="Category"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
                <select
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  {NIGERIA_STATE_NAMES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder="Base Price (NGN)"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
                <input
                  type="text"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  placeholder="Pricing unit (e.g. Per Job)"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <textarea
                rows={3}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Describe scope, turnaround time, and coverage..."
                required
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <button type="submit" className="w-full py-2.5 rounded-xl bg-[#142B4A] text-white font-bold min-h-[44px]">
                Publish Service Listing
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
