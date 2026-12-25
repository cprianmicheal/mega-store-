import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Truck,
  MapPin,
  Search,
  ShieldCheck,
  Clock,
  Star,
  CheckCircle2,
  Bike,
  Plus,
  Trash2,
  FileText,
  X,
  ArrowRight,
  Package,
} from 'lucide-react';
import {
  useStore,
  doesProviderCoverRoute,
  calculateLogisticsPrice,
} from '../store';
import {
  NIGERIA_STATE_NAMES,
  getLGAsForState,
  LOGISTICS_CATEGORIES,
  VEHICLE_TYPES,
  PACKAGE_TYPES,
  PACKAGE_WEIGHT_BRACKETS,
} from '../data/nigeriaLocations';
import {
  LogisticsCoverage,
  LogisticsDocument,
  LogisticsProvider,
  InterstateRouteRate,
  LogisticsBooking,
} from '../types';

export default function Logistics() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isRegisterRoute = location.pathname === '/logistics/register';

  const {
    logisticsProviders,
    logisticsCategoriesEnabled,
    logisticsBookings,
    user,
    isAuthenticated,
    registerLogisticsProvider,
    createLogisticsBooking,
    addToast,
  } = useStore();

  // Directory Search Filters (seeded from homepage query params if present)
  const [pickupState, setPickupState] = useState(searchParams.get('pickupState') || '');
  const [pickupLga, setPickupLga] = useState(searchParams.get('pickupLga') || '');
  const [deliveryState, setDeliveryState] = useState(searchParams.get('deliveryState') || '');
  const [deliveryLga, setDeliveryLga] = useState(searchParams.get('deliveryLga') || '');
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get('category') || '');
  const [searchText, setSearchText] = useState(searchParams.get('q') || '');
  const [modeRiders, setModeRiders] = useState(searchParams.get('mode') === 'riders');
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [onlySameDay, setOnlySameDay] = useState(false);
  const [onlyPod, setOnlyPod] = useState(false);

  // Quick Booking Modal State
  const [bookingProvider, setBookingProvider] = useState<LogisticsProvider | null>(null);
  const [bkPickupState, setBkPickupState] = useState(pickupState || 'Lagos');
  const [bkPickupLga, setBkPickupLga] = useState(pickupLga || '');
  const [bkPickupAddress, setBkPickupAddress] = useState('');
  const [bkDeliveryState, setBkDeliveryState] = useState(deliveryState || 'Lagos');
  const [bkDeliveryLga, setBkDeliveryLga] = useState(deliveryLga || '');
  const [bkDeliveryAddress, setBkDeliveryAddress] = useState('');
  const [bkRequesterName, setBkRequesterName] = useState(isAuthenticated ? user.full_name : '');
  const [bkRequesterPhone, setBkRequesterPhone] = useState(isAuthenticated ? user.phone || '' : '');
  const [bkRequesterEmail, setBkRequesterEmail] = useState(isAuthenticated ? user.email || '' : '');
  const [bkRecipientName, setBkRecipientName] = useState('');
  const [bkRecipientPhone, setBkRecipientPhone] = useState('');
  const [bkPackageType, setBkPackageType] = useState<string>(
    searchParams.get('packageType') || PACKAGE_TYPES[0]
  );
  const [bkPackageDesc, setBkPackageDesc] = useState('');
  const [bkWeight, setBkWeight] = useState<string>(PACKAGE_WEIGHT_BRACKETS[0]);
  const [bkUrgency, setBkUrgency] = useState<LogisticsBooking['urgency']>('Standard');
  const [bkDate, setBkDate] = useState(new Date().toISOString().slice(0, 10));
  const [bkNotes, setBkNotes] = useState('');
  const [createdBooking, setCreatedBooking] = useState<LogisticsBooking | null>(null);

  // Registration Form State (/logistics/register)
  const [regFullName, setRegFullName] = useState(isAuthenticated ? user.full_name : '');
  const [regCompanyName, setRegCompanyName] = useState('');
  const [regEmail, setRegEmail] = useState(isAuthenticated ? user.email || '' : '');
  const [regPhone, setRegPhone] = useState(isAuthenticated ? user.phone || '' : '');
  const [regWhatsapp, setRegWhatsapp] = useState(isAuthenticated ? user.phone || '' : '');
  const [regDescription, setRegDescription] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regState, setRegState] = useState('Lagos');
  const [regLga, setRegLga] = useState(getLGAsForState('Lagos')[0] || '');
  const [regCity, setRegCity] = useState('');
  const [regHours, setRegHours] = useState('Mon-Sat 7:00 AM - 7:00 PM');
  const [regWebsite, setRegWebsite] = useState('');
  const [regLogoUrl, setRegLogoUrl] = useState('');
  const [regIsIndependent, setRegIsIndependent] = useState(false);
  const [regSameDay, setRegSameDay] = useState(true);
  const [regInterstate, setRegInterstate] = useState(false);
  const [regPod, setRegPod] = useState(false);
  const [regCategories, setRegCategories] = useState<string[]>(['Parcel delivery']);
  const [regVehicles, setRegVehicles] = useState<string[]>(['Motorcycle / Dispatch Bike']);

  const [regWithinCityPrice, setRegWithinCityPrice] = useState('1500');
  const [regWithinStatePrice, setRegWithinStatePrice] = useState('3000');
  const [regSameDayFee, setRegSameDayFee] = useState('1000');
  const [regExpressFee, setRegExpressFee] = useState('1500');

  const [covScope, setCovScope] = useState<LogisticsCoverage['coverage_scope']>('within_state');
  const [covOriginState, setCovOriginState] = useState('Lagos');
  const [covOriginLga, setCovOriginLga] = useState('');
  const [covDestState, setCovDestState] = useState('FCT Abuja');
  const [covEta, setCovEta] = useState('Same day - 24 hours');
  const [regCoverages, setRegCoverages] = useState<Omit<LogisticsCoverage, 'id'>[]>([
    {
      coverage_scope: 'within_state',
      origin_state: 'Lagos',
      estimated_eta: 'Same day',
      is_active: true,
    },
  ]);
  const [regInterstateRates, setRegInterstateRates] = useState<InterstateRouteRate[]>([]);
  const [rateDest, setRateDest] = useState('FCT Abuja');
  const [ratePrice, setRatePrice] = useState('5000');
  const [rateEta, setRateEta] = useState('24-48 hours');

  const [docCacNumber, setDocCacNumber] = useState('');
  const [docIdNumber, setDocIdNumber] = useState('');
  const [docPlateNumber, setDocPlateNumber] = useState('');
  const [docInsuranceNumber, setDocInsuranceNumber] = useState('');

  const enabledCategories = useMemo(
    () => LOGISTICS_CATEGORIES.filter((c) => logisticsCategoriesEnabled[c] !== false),
    [logisticsCategoriesEnabled]
  );

  const pickupLgas = useMemo(() => getLGAsForState(pickupState), [pickupState]);
  const deliveryLgas = useMemo(() => getLGAsForState(deliveryState), [deliveryState]);
  const bkPickupLgas = useMemo(() => getLGAsForState(bkPickupState), [bkPickupState]);
  const bkDeliveryLgas = useMemo(() => getLGAsForState(bkDeliveryState), [bkDeliveryState]);
  const regLgas = useMemo(() => getLGAsForState(regState), [regState]);

  const filteredProviders = useMemo(() => {
    return logisticsProviders.filter((prov) => {
      if (prov.status === 'suspended' || prov.verification_status === 'rejected') return false;
      // Show verified/active providers plus newly signed-in user's own pending provider
      if (!prov.is_verified && prov.owner_id !== user.id && user.role !== 'admin') return false;

      if (modeRiders) {
        const isRider =
          prov.is_independent_rider ||
          prov.categories.includes('Motorcycle dispatch riders') ||
          prov.vehicle_types.includes('Motorcycle / Dispatch Bike');
        if (!isRider) return false;
      }

      if (onlyVerified && !prov.is_verified) return false;
      if (onlySameDay && !prov.supports_same_day) return false;
      if (onlyPod && !prov.supports_pod) return false;
      if (selectedCategory && !prov.categories.includes(selectedCategory)) return false;

      if (searchText.trim()) {
        const q = searchText.trim().toLowerCase();
        const matchText =
          prov.company_name.toLowerCase().includes(q) ||
          prov.full_name.toLowerCase().includes(q) ||
          prov.state.toLowerCase().includes(q) ||
          prov.lga.toLowerCase().includes(q) ||
          prov.description.toLowerCase().includes(q);
        if (!matchText) return false;
      }

      if (pickupState || deliveryState) {
        if (!doesProviderCoverRoute(prov, pickupState, pickupLga, deliveryState, deliveryLga)) {
          return false;
        }
      }

      return true;
    });
  }, [
    logisticsProviders,
    user.id,
    user.role,
    modeRiders,
    onlyVerified,
    onlySameDay,
    onlyPod,
    selectedCategory,
    searchText,
    pickupState,
    pickupLga,
    deliveryState,
    deliveryLga,
  ]);

  const openBookingModal = (prov: LogisticsProvider) => {
    setBookingProvider(prov);
    setCreatedBooking(null);
    setBkPickupState(pickupState || prov.state || 'Lagos');
    setBkPickupLga(pickupLga || prov.lga || '');
    setBkDeliveryState(deliveryState || prov.state || 'Lagos');
    setBkDeliveryLga(deliveryLga || '');
  };

  const bookingQuotePreview = useMemo(() => {
    if (!bookingProvider) return null;
    return calculateLogisticsPrice(
      bookingProvider,
      bkPickupState,
      bkPickupLga,
      bkDeliveryState,
      bkDeliveryLga,
      bkUrgency,
      bkWeight
    );
  }, [bookingProvider, bkPickupState, bkPickupLga, bkDeliveryState, bkDeliveryLga, bkUrgency, bkWeight]);

  const handleSubmitBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingProvider) return;
    if (
      !bkPickupAddress.trim() ||
      !bkDeliveryAddress.trim() ||
      !bkRequesterName.trim() ||
      !bkRequesterPhone.trim() ||
      !bkRecipientName.trim() ||
      !bkRecipientPhone.trim() ||
      !bkPackageDesc.trim()
    ) {
      addToast('Please complete pickup, delivery, recipient, and package fields.', 'error');
      return;
    }

    const bk = createLogisticsBooking({
      providerId: bookingProvider.id,
      requesterRole: user.role === 'seller' ? 'seller' : 'customer',
      requesterName: bkRequesterName.trim(),
      requesterPhone: bkRequesterPhone.trim(),
      requesterEmail: bkRequesterEmail.trim() || undefined,
      pickupState: bkPickupState,
      pickupLga: bkPickupLga,
      pickupAddress: bkPickupAddress.trim(),
      pickupContactName: bkRequesterName.trim(),
      pickupContactPhone: bkRequesterPhone.trim(),
      deliveryState: bkDeliveryState,
      deliveryLga: bkDeliveryLga,
      deliveryAddress: bkDeliveryAddress.trim(),
      recipientName: bkRecipientName.trim(),
      recipientPhone: bkRecipientPhone.trim(),
      packageType: bkPackageType,
      packageDescription: bkPackageDesc.trim(),
      weightBracket: bkWeight,
      urgency: bkUrgency,
      preferredPickupDate: bkDate,
      notes: bkNotes.trim() || undefined,
    });
    setCreatedBooking(bk);
  };

  const toggleCategoryItem = (cat: string) => {
    setRegCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const toggleVehicleItem = (veh: string) => {
    setRegVehicles((prev) =>
      prev.includes(veh) ? prev.filter((v) => v !== veh) : [...prev, veh]
    );
  };

  const handleAddCoverageZone = () => {
    setRegCoverages((prev) => [
      ...prev,
      {
        coverage_scope: covScope,
        origin_state: covOriginState,
        origin_lga: covOriginLga || undefined,
        destination_state: covScope === 'interstate' ? covDestState : undefined,
        estimated_eta: covEta || '1-2 business days',
        is_active: true,
      },
    ]);
  };

  const handleAddInterstateRate = () => {
    const amt = Number(ratePrice);
    if (!rateDest || Number.isNaN(amt) || amt <= 0) return;
    setRegInterstateRates((prev) => [
      ...prev,
      {
        id: `ir-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        origin_state: regState,
        destination_state: rateDest,
        price_ngn: amt,
        estimated_eta: rateEta || '24-48 hours',
      },
    ]);
  };

  const handleRegisterProvider = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !regFullName.trim() ||
      !regCompanyName.trim() ||
      !regEmail.trim() ||
      !regPhone.trim() ||
      !regAddress.trim() ||
      regCategories.length === 0 ||
      regVehicles.length === 0
    ) {
      addToast('Please fill all required company, contact, address, category, and vehicle fields.', 'error');
      return;
    }

    const docs: Omit<LogisticsDocument, 'id' | 'verification_status' | 'uploaded_at'>[] = [];
    if (docCacNumber.trim()) docs.push({ doc_type: 'CAC / Business Registration', doc_number: docCacNumber.trim() });
    if (docIdNumber.trim()) docs.push({ doc_type: 'Valid Government ID', doc_number: docIdNumber.trim() });
    if (docPlateNumber.trim()) docs.push({ doc_type: 'Vehicle Registration & Plate', doc_number: docPlateNumber.trim() });
    if (docInsuranceNumber.trim()) docs.push({ doc_type: 'Goods-in-Transit Insurance / Permit', doc_number: docInsuranceNumber.trim() });

    registerLogisticsProvider({
      fullName: regFullName.trim(),
      companyName: regCompanyName.trim(),
      email: regEmail.trim(),
      phone: regPhone.trim(),
      whatsappNumber: regWhatsapp.trim() || regPhone.trim(),
      description:
        regDescription.trim() ||
        `Verified Nigerian dispatch and delivery partner operating from ${regLga || regState}.`,
      address: regAddress.trim(),
      state: regState,
      lga: regLga,
      city: regCity.trim() || regLga || regState,
      categories: regCategories,
      vehicleTypes: regVehicles,
      workingHours: regHours,
      websiteUrl: regWebsite.trim() || undefined,
      logoUrl: regLogoUrl.trim() || undefined,
      isIndependentRider: regIsIndependent,
      supportsSameDay: regSameDay,
      supportsInterstate: regInterstate,
      supportsPod: regPod,
      serviceCoverage: regCoverages.length > 0
        ? regCoverages
        : [{ coverage_scope: 'within_state', origin_state: regState, estimated_eta: 'Same day', is_active: true }],
      pricing: {
        within_city_price: Number(regWithinCityPrice) > 0 ? Number(regWithinCityPrice) : undefined,
        within_state_price: Number(regWithinStatePrice) > 0 ? Number(regWithinStatePrice) : undefined,
        same_day_fee: Number(regSameDayFee) > 0 ? Number(regSameDayFee) : undefined,
        express_fee: Number(regExpressFee) > 0 ? Number(regExpressFee) : undefined,
        interstate_routes: regInterstateRates,
      },
      documents: docs,
    });

    navigate('/logistics/dashboard');
  };

  // ============================================================================
  // RENDER: FREE PROVIDER / DISPATCH RIDER REGISTRATION (/logistics/register)
  // ============================================================================
  if (isRegisterRoute) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-[#142B4A] rounded-2xl p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-wider text-[#F47B20]">
              100% Free Logistics Onboarding
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">
              Register as a Logistics Provider or Dispatch Rider
            </h1>
            <p className="text-xs sm:text-sm text-slate-200">
              Receive delivery bookings from Mega Store shoppers and verified merchants across Nigeria. Super Admin reviews verification documents before public listing.
            </p>
          </div>
          <Link
            to="/logistics"
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold shrink-0 self-start sm:self-auto"
          >
            Back to Directory
          </Link>
        </div>

        <form onSubmit={handleRegisterProvider} className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-7 space-y-6 text-xs">
          {/* 1. Account & Business Info */}
          <div className="space-y-3">
            <h2 className="font-heading text-base font-extrabold text-[#142B4A] border-b border-slate-100 pb-2">
              1. Business &amp; Contact Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={regFullName}
                  onChange={(e) => setRegFullName(e.target.value)}
                  placeholder="Contact person full name"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Company / Rider Brand Name *</label>
                <input
                  type="text"
                  required
                  value={regCompanyName}
                  onChange={(e) => setRegCompanyName(e.target.value)}
                  placeholder="e.g. SwiftNaija Express or Rider Name"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="080..."
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">WhatsApp Number</label>
                <input
                  type="tel"
                  value={regWhatsapp}
                  onChange={(e) => setRegWhatsapp(e.target.value)}
                  placeholder="23480..."
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Logo / Rider Photo URL (Optional)</label>
                <input
                  type="url"
                  value={regLogoUrl}
                  onChange={(e) => setRegLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Business Description</label>
              <textarea
                rows={2}
                value={regDescription}
                onChange={(e) => setRegDescription(e.target.value)}
                placeholder="Describe your fleet strength, cold-chain or fragile care, and delivery turnaround..."
                className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
              />
            </div>
          </div>

          {/* 2. Base Location */}
          <div className="space-y-3">
            <h2 className="font-heading text-base font-extrabold text-[#142B4A] border-b border-slate-100 pb-2">
              2. Office / Hub Address Across Nigeria
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Primary State / FCT *</label>
                <select
                  value={regState}
                  onChange={(e) => {
                    const st = e.target.value;
                    setRegState(st);
                    setRegLga(getLGAsForState(st)[0] || '');
                    setCovOriginState(st);
                  }}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  {NIGERIA_STATE_NAMES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">LGA *</label>
                <select
                  value={regLga}
                  onChange={(e) => setRegLga(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
                >
                  {regLgas.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">City / Hub Town</label>
                <input
                  type="text"
                  value={regCity}
                  onChange={(e) => setRegCity(e.target.value)}
                  placeholder="e.g. Ikeja, Ankpa, Wuse"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 block mb-1">Street Address *</label>
                <input
                  type="text"
                  required
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Working Hours</label>
                <input
                  type="text"
                  value={regHours}
                  onChange={(e) => setRegHours(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
              </div>
            </div>
          </div>

          {/* 3. Categories, Fleet & Capabilities */}
          <div className="space-y-3">
            <h2 className="font-heading text-base font-extrabold text-[#142B4A] border-b border-slate-100 pb-2">
              3. Service Categories &amp; Fleet Types
            </h2>
            <div className="flex flex-wrap gap-3 pb-1">
              <label className="inline-flex items-center gap-2 font-bold text-[#142B4A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={regIsIndependent}
                  onChange={(e) => setRegIsIndependent(e.target.checked)}
                />
                <span>Independent Dispatch Rider</span>
              </label>
              <label className="inline-flex items-center gap-2 font-bold text-[#142B4A] cursor-pointer">
                <input type="checkbox" checked={regSameDay} onChange={(e) => setRegSameDay(e.target.checked)} />
                <span>Supports Same-Day Delivery</span>
              </label>
              <label className="inline-flex items-center gap-2 font-bold text-[#142B4A] cursor-pointer">
                <input type="checkbox" checked={regInterstate} onChange={(e) => setRegInterstate(e.target.checked)} />
                <span>Supports Interstate</span>
              </label>
              <label className="inline-flex items-center gap-2 font-bold text-emerald-700 cursor-pointer">
                <input type="checkbox" checked={regPod} onChange={(e) => setRegPod(e.target.checked)} />
                <span>Supports Pay on Delivery (POD Collection)</span>
              </label>
            </div>

            <div>
              <div className="font-bold text-slate-700 mb-1.5">Logistics Categories *</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {LOGISTICS_CATEGORIES.map((cat) => (
                  <label
                    key={cat}
                    className={`p-2 rounded-lg border cursor-pointer flex items-center gap-2 ${
                      regCategories.includes(cat)
                        ? 'border-[#F47B20] bg-orange-50 text-[#142B4A] font-bold'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={regCategories.includes(cat)}
                      onChange={() => toggleCategoryItem(cat)}
                    />
                    <span>{cat}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <div className="font-bold text-slate-700 mb-1.5">Available Vehicle Types *</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {VEHICLE_TYPES.map((veh) => (
                  <label
                    key={veh}
                    className={`p-2 rounded-lg border cursor-pointer flex items-center gap-2 ${
                      regVehicles.includes(veh)
                        ? 'border-[#142B4A] bg-slate-100 text-[#142B4A] font-bold'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={regVehicles.includes(veh)}
                      onChange={() => toggleVehicleItem(veh)}
                    />
                    <span>{veh}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Operating Coverage Zones */}
          <div className="space-y-3">
            <h2 className="font-heading text-base font-extrabold text-[#142B4A] border-b border-slate-100 pb-2">
              4. Coverage Areas (Only Customers Along Your Active Zones Can Book You)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <label className="font-bold text-slate-600 block mb-1">Scope</label>
                <select
                  value={covScope}
                  onChange={(e) => setCovScope(e.target.value as LogisticsCoverage['coverage_scope'])}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  <option value="within_city">Within City / LGA</option>
                  <option value="within_state">Within State</option>
                  <option value="interstate">Interstate Corridor</option>
                  <option value="nationwide">Nationwide (All 36+FCT)</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-600 block mb-1">Origin State</label>
                <select
                  value={covOriginState}
                  onChange={(e) => setCovOriginState(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                >
                  {NIGERIA_STATE_NAMES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              {covScope === 'within_city' && (
                <div>
                  <label className="font-bold text-slate-600 block mb-1">LGA / Town</label>
                  <select
                    value={covOriginLga}
                    onChange={(e) => setCovOriginLga(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="">All LGAs</option>
                    {getLGAsForState(covOriginState).map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {covScope === 'interstate' && (
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Destination State</label>
                  <select
                    value={covDestState}
                    onChange={(e) => setCovDestState(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {NIGERIA_STATE_NAMES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="font-bold text-slate-600 block mb-1">Estimated ETA</label>
                <input
                  type="text"
                  value={covEta}
                  onChange={(e) => setCovEta(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <button
                type="button"
                onClick={handleAddCoverageZone}
                className="px-3 py-2 rounded-lg bg-[#142B4A] text-white font-bold inline-flex items-center justify-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Zone</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {regCoverages.map((c, idx) => (
                <div
                  key={idx}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 flex items-center gap-2 font-semibold text-[#142B4A]"
                >
                  <span>
                    {c.coverage_scope === 'nationwide'
                      ? 'Nationwide (All 36 States + FCT)'
                      : c.coverage_scope === 'interstate'
                      ? `${c.origin_state} <-> ${c.destination_state}`
                      : c.origin_lga
                      ? `${c.origin_lga}, ${c.origin_state}`
                      : `All ${c.origin_state}`}
                    {' · '}
                    {c.estimated_eta}
                  </span>
                  <button
                    type="button"
                    onClick={() => setRegCoverages((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 5. Transparent Pricing */}
          <div className="space-y-3">
            <h2 className="font-heading text-base font-extrabold text-[#142B4A] border-b border-slate-100 pb-2">
              5. Base Pricing Schedule (NGN) &mdash; Leave Blank Where Quotes Apply
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Within City (₦)</label>
                <input
                  type="number"
                  value={regWithinCityPrice}
                  onChange={(e) => setRegWithinCityPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Within State (₦)</label>
                <input
                  type="number"
                  value={regWithinStatePrice}
                  onChange={(e) => setRegWithinStatePrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Same-Day Fee (+₦)</label>
                <input
                  type="number"
                  value={regSameDayFee}
                  onChange={(e) => setRegSameDayFee(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Express Fee (+₦)</label>
                <input
                  type="number"
                  value={regExpressFee}
                  onChange={(e) => setRegExpressFee(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200"
                />
              </div>
            </div>

            {regInterstate && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="font-bold text-[#142B4A]">Add Fixed Interstate Corridor Rate from {regState}</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={rateDest}
                    onChange={(e) => setRateDest(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {NIGERIA_STATE_NAMES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    value={ratePrice}
                    onChange={(e) => setRatePrice(e.target.value)}
                    placeholder="Price (₦)"
                    className="px-2.5 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    type="text"
                    value={rateEta}
                    onChange={(e) => setRateEta(e.target.value)}
                    placeholder="ETA e.g. 24-48 hrs"
                    className="px-2.5 py-2 rounded-lg border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={handleAddInterstateRate}
                    className="px-3 py-2 rounded-lg bg-[#142B4A] text-white font-bold"
                  >
                    Add Corridor
                  </button>
                </div>
                {regInterstateRates.map((ir) => (
                  <div key={ir.id} className="text-xs font-semibold text-slate-700">
                    {ir.origin_state} &harr; {ir.destination_state}: ₦{ir.price_ngn.toLocaleString()} ({ir.estimated_eta})
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 6. Verification Documents */}
          <div className="space-y-3">
            <h2 className="font-heading text-base font-extrabold text-[#142B4A] border-b border-slate-100 pb-2">
              6. Verification Details (Reviewed by Mega Store Super Admin)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={docCacNumber}
                onChange={(e) => setDocCacNumber(e.target.value)}
                placeholder="CAC / Business Registration No. (Optional for riders)"
                className="px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                value={docIdNumber}
                onChange={(e) => setDocIdNumber(e.target.value)}
                placeholder="Valid Government ID / NIN / Driver License *"
                className="px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                value={docPlateNumber}
                onChange={(e) => setDocPlateNumber(e.target.value)}
                placeholder="Primary Vehicle Plate Number"
                className="px-3 py-2.5 rounded-lg border border-slate-200"
              />
              <input
                type="text"
                value={docInsuranceNumber}
                onChange={(e) => setDocInsuranceNumber(e.target.value)}
                placeholder="Goods-in-Transit Insurance / Permit (Optional)"
                className="px-3 py-2.5 rounded-lg border border-slate-200"
              />
            </div>
            <input
              type="url"
              value={regWebsite}
              onChange={(e) => setRegWebsite(e.target.value)}
              placeholder="Website or Business Link (Optional)"
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-[#F47B20] hover:bg-[#dd6c18] text-white font-extrabold text-sm min-h-[48px]"
          >
            Submit Free Logistics Partner Application
          </button>
        </form>
      </div>
    );
  }

  // ============================================================================
  // RENDER: LOGISTICS & DISPATCH DIRECTORY (/logistics)
  // ============================================================================
  const applyQuickMode = (ridersOnly: boolean) => {
    setModeRiders(ridersOnly);
    const next = new URLSearchParams(searchParams);
    if (ridersOnly) next.set('mode', 'riders');
    else next.delete('mode');
    setSearchParams(next);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-[#142B4A] rounded-2xl p-6 sm:p-8 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F47B20]">
            <Truck className="w-4 h-4" />
            <span>36 Nigerian States &amp; FCT Abuja</span>
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-extrabold">
            {modeRiders
              ? 'Find Verified Dispatch Riders Near You'
              : 'National Logistics, Courier & Haulage Marketplace'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-200">
            Select your exact pickup and delivery route to view verified dispatch riders, local couriers, and interstate haulage partners serving that route.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            to="/track"
            className="px-4 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 min-h-[44px]"
          >
            <Package className="w-4 h-4 text-[#F47B20]" />
            <span>Track Shipment</span>
          </Link>
          {user.role === 'logistics_provider' ? (
            <Link
              to="/logistics/dashboard"
              className="px-4 py-2.5 rounded-xl bg-[#F47B20] text-white text-xs font-bold inline-flex items-center gap-1.5 min-h-[44px]"
            >
              <Truck className="w-4 h-4" />
              <span>Partner Dashboard</span>
            </Link>
          ) : (
            <Link
              to="/logistics/register"
              className="px-4 py-2.5 rounded-xl bg-[#F47B20] text-white text-xs font-bold inline-flex items-center gap-1.5 min-h-[44px]"
            >
              <span>Become a Logistics Partner (Free)</span>
            </Link>
          )}
        </div>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => applyQuickMode(false)}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 min-h-[44px] ${
              !modeRiders
                ? 'bg-[#142B4A] text-white'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>All Logistics &amp; Couriers</span>
          </button>
          <button
            type="button"
            onClick={() => applyQuickMode(true)}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 min-h-[44px] ${
              modeRiders
                ? 'bg-[#F47B20] text-white'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            <Bike className="w-4 h-4" />
            <span>Dispatch Riders Only</span>
          </button>
        </div>

        <div className="text-xs text-slate-500 font-semibold">
          Showing <strong className="text-[#142B4A]">{filteredProviders.length}</strong> active provider(s)
          {pickupState || deliveryState ? ' matching your route' : ''}
        </div>
      </div>

      {/* Route & Category Search Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="font-bold text-slate-600 block mb-1">Pickup State / FCT</label>
            <select
              value={pickupState}
              onChange={(e) => {
                setPickupState(e.target.value);
                setPickupLga('');
              }}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
            >
              <option value="">Any Origin State</option>
              {NIGERIA_STATE_NAMES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Pickup LGA / Town</label>
            <select
              value={pickupLga}
              onChange={(e) => setPickupLga(e.target.value)}
              disabled={!pickupState}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white disabled:opacity-50"
            >
              <option value="">All LGAs</option>
              {pickupLgas.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Delivery State / FCT</label>
            <select
              value={deliveryState}
              onChange={(e) => {
                setDeliveryState(e.target.value);
                setDeliveryLga('');
              }}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
            >
              <option value="">Any Destination State</option>
              {NIGERIA_STATE_NAMES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Delivery LGA / Town</label>
            <select
              value={deliveryLga}
              onChange={(e) => setDeliveryLga(e.target.value)}
              disabled={!deliveryState}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white disabled:opacity-50"
            >
              <option value="">All LGAs</option>
              {deliveryLgas.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="font-bold text-slate-600 block mb-1">Logistics Category</label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Categories</option>
              {enabledCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Filter by company, rider name, city, or corridor..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200"
            />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={onlyVerified} onChange={(e) => setOnlyVerified(e.target.checked)} />
              <span>Verified Only</span>
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={onlySameDay} onChange={(e) => setOnlySameDay(e.target.checked)} />
              <span>Same-Day</span>
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 cursor-pointer">
              <input type="checkbox" checked={onlyPod} onChange={(e) => setOnlyPod(e.target.checked)} />
              <span>Supports POD</span>
            </label>
            {(pickupState || deliveryState || selectedCategory || searchText || onlyVerified || onlySameDay || onlyPod) && (
              <button
                type="button"
                onClick={() => {
                  setPickupState('');
                  setPickupLga('');
                  setDeliveryState('');
                  setDeliveryLga('');
                  setSelectedCategory('');
                  setSearchText('');
                  setOnlyVerified(false);
                  setOnlySameDay(false);
                  setOnlyPod(false);
                }}
                className="text-rose-600 font-bold"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results List */}
      {filteredProviders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
          <Truck className="w-10 h-10 text-slate-300 mx-auto" />
          <h2 className="font-heading font-bold text-base text-[#142B4A]">
            No Logistics Provider Currently Covers This Exact Route Filter
          </h2>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Mega Store only shows providers with verified active coverage along your chosen pickup and delivery states. Clear LGA constraints or reset filters to inspect nationwide partners.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filteredProviders.map((prov) => {
            const estimate = calculateLogisticsPrice(
              prov,
              pickupState || prov.state,
              pickupLga,
              deliveryState || prov.state,
              deliveryLga
            );

            return (
              <div
                key={prov.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-[#142B4A]/40 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={prov.logo_url || prov.profile_photo_url || 'https://ui-avatars.com/api/?name=LGS&background=142B4A&color=fff'}
                        alt={prov.company_name}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 bg-slate-100"
                      />
                      <div>
                        <Link
                          to={`/logistics/${prov.slug}`}
                          className="font-heading font-extrabold text-base text-[#142B4A] hover:text-[#F47B20] inline-flex items-center gap-1.5"
                        >
                          <span>{prov.company_name}</span>
                          {prov.is_verified && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                        </Link>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#F47B20]" />
                            {prov.lga ? `${prov.lga}, ` : ''}
                            {prov.state}
                          </span>
                          <span>•</span>
                          <span className="inline-flex items-center gap-1 font-bold text-[#142B4A]">
                            <Star className="w-3.5 h-3.5 fill-[#F47B20] text-[#F47B20]" />
                            {prov.rating.toFixed(1)} ({prov.reviews_count})
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        {estimate.pricingMode === 'fixed' ? 'Route Rate' : 'Pricing'}
                      </div>
                      <div className="text-sm font-extrabold text-[#142B4A] tabular-nums">
                        {estimate.label}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2">{prov.description}</p>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {prov.supports_same_day && (
                      <span className="px-2 py-0.5 rounded bg-orange-50 text-[#F47B20] font-bold">
                        Same-Day Available
                      </span>
                    )}
                    {prov.supports_interstate && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-[#142B4A] font-bold">
                        Interstate
                      </span>
                    )}
                    {prov.supports_pod && (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">
                        Supports POD
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded bg-[#F3F5F8] text-slate-700 font-semibold inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {estimate.eta}
                    </span>
                  </div>

                  <div className="text-[11px] text-slate-500">
                    Vehicles: <strong className="text-slate-700">{prov.vehicle_types.join(', ')}</strong> • Completed:{' '}
                    <strong className="text-slate-700 tabular-nums">{prov.completed_deliveries}+</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
                  <Link
                    to={`/logistics/${prov.slug}`}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-[#142B4A] hover:bg-slate-50 min-h-[42px] inline-flex items-center"
                  >
                    View Profile &amp; Rates
                  </Link>
                  <button
                    type="button"
                    onClick={() => openBookingModal(prov)}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[#F47B20] hover:bg-[#dd6c18] text-white text-xs font-bold min-h-[42px] inline-flex items-center justify-center gap-1.5"
                  >
                    <span>{estimate.pricingMode === 'fixed' ? 'Book Pickup' : 'Request Quote'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Quick Booking & Quotation Modal */}
      {bookingProvider && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-heading text-base font-extrabold text-[#142B4A]">
                  Book Delivery with {bookingProvider.company_name}
                </h3>
                <div className="text-xs text-slate-500">
                  Estimated Fee:{' '}
                  <strong className="text-[#F47B20] tabular-nums">
                    {bookingQuotePreview?.label || 'Quote Required'}
                  </strong>{' '}
                  • ETA: {bookingQuotePreview?.eta}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBookingProvider(null)}
                className="p-2 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdBooking ? (
              <div className="space-y-4 py-2">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-extrabold text-emerald-800 text-sm">
                    <ShieldCheck className="w-5 h-5" />
                    <span>Booking Request Submitted</span>
                  </div>
                  <div>
                    Booking Reference: <strong className="font-mono">{createdBooking.booking_reference}</strong>
                  </div>
                  <div>
                    Live Tracking Number: <strong className="font-mono">{createdBooking.tracking_number}</strong>
                  </div>
                  <div>
                    Delivery Verification OTP: <strong className="font-mono">{createdBooking.delivery_otp}</strong> (share with rider only upon delivery)
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    to={`/track?tracking=${encodeURIComponent(createdBooking.tracking_number)}`}
                    className="px-4 py-2.5 rounded-xl bg-[#142B4A] text-white text-xs font-bold"
                  >
                    Track This Shipment
                  </Link>
                  <Link
                    to="/account?tab=logistics"
                    className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold text-[#142B4A]"
                  >
                    View My Logistics Bookings
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitBooking} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Pickup State *</label>
                    <select
                      value={bkPickupState}
                      onChange={(e) => {
                        setBkPickupState(e.target.value);
                        setBkPickupLga('');
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {NIGERIA_STATE_NAMES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Pickup LGA</label>
                    <select
                      value={bkPickupLga}
                      onChange={(e) => setBkPickupLga(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="">Select LGA</option>
                      {bkPickupLgas.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={bkPickupAddress}
                  onChange={(e) => setBkPickupAddress(e.target.value)}
                  placeholder="Exact pickup street address *"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Delivery State *</label>
                    <select
                      value={bkDeliveryState}
                      onChange={(e) => {
                        setBkDeliveryState(e.target.value);
                        setBkDeliveryLga('');
                      }}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {NIGERIA_STATE_NAMES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Delivery LGA</label>
                    <select
                      value={bkDeliveryLga}
                      onChange={(e) => setBkDeliveryLga(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="">Select LGA</option>
                      {bkDeliveryLgas.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={bkDeliveryAddress}
                  onChange={(e) => setBkDeliveryAddress(e.target.value)}
                  placeholder="Exact delivery street address *"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={bkRequesterName}
                    onChange={(e) => setBkRequesterName(e.target.value)}
                    placeholder="Sender Full Name *"
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    type="tel"
                    required
                    value={bkRequesterPhone}
                    onChange={(e) => setBkRequesterPhone(e.target.value)}
                    placeholder="Sender Phone *"
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    type="email"
                    value={bkRequesterEmail}
                    onChange={(e) => setBkRequesterEmail(e.target.value)}
                    placeholder="Sender Email"
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={bkRecipientName}
                    onChange={(e) => setBkRecipientName(e.target.value)}
                    placeholder="Recipient Full Name *"
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                  <input
                    type="tel"
                    required
                    value={bkRecipientPhone}
                    onChange={(e) => setBkRecipientPhone(e.target.value)}
                    placeholder="Recipient Phone *"
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <select
                    value={bkPackageType}
                    onChange={(e) => setBkPackageType(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {PACKAGE_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {pt}
                      </option>
                    ))}
                  </select>
                  <select
                    value={bkWeight}
                    onChange={(e) => setBkWeight(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    {PACKAGE_WEIGHT_BRACKETS.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                  <select
                    value={bkUrgency}
                    onChange={(e) => setBkUrgency(e.target.value as LogisticsBooking['urgency'])}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="Standard">Standard</option>
                    <option value="Express">Express</option>
                    <option value="Same-Day">Same-Day</option>
                    <option value="Scheduled">Scheduled</option>
                  </select>
                  <input
                    type="date"
                    value={bkDate}
                    onChange={(e) => setBkDate(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>

                <input
                  type="text"
                  required
                  value={bkPackageDesc}
                  onChange={(e) => setBkPackageDesc(e.target.value)}
                  placeholder="Package description (e.g. 2 sealed cartons of electronics) *"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />
                <input
                  type="text"
                  value={bkNotes}
                  onChange={(e) => setBkNotes(e.target.value)}
                  placeholder="Special handling instructions (optional)"
                  className="w-full px-3 py-2.5 rounded-lg border border-slate-200"
                />

                {!doesProviderCoverRoute(bookingProvider, bkPickupState, bkPickupLga, bkDeliveryState, bkDeliveryLga) && (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                    Note: This exact corridor is outside the partner&apos;s pre-listed coverage zones. The provider can review and send a custom quote.
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#F47B20] hover:bg-[#dd6c18] text-white font-extrabold min-h-[46px]"
                >
                  {bookingQuotePreview?.pricingMode === 'fixed'
                    ? `Confirm Booking (${bookingQuotePreview.label})`
                    : 'Submit Delivery Quotation Request'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
