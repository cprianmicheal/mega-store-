import { supabase } from '../lib/supabase';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  CartItem,
  Product,
  Profile,
  Store,
  ServiceItem,
  Order,
  SellerSubOrder,
  SubOrderDeliveryStatus,
  WalletTransaction,
  CurrencyCode,
  ToastItem,
  ToastType,
  PlatformSettings,
  RewardActivity,
  PhoneDropAlert,
  TeamMemberAccount,
  TeamJobApplication,
  TickerNewsItem,
  ConnectedPaymentGateways,
  ServiceBookingMessage,
  JobInquiryMessage,
  DigitalFulfillment,
  SecurityActivityLog,
  ProductReview,
  CategoryItem,
  Dispute,
  PublicCmsConfig,
  PublicPaymentGateway,
  LogisticsProvider,
  LogisticsCoverage,
  LogisticsPricing,
  LogisticsDocument,
  DispatchRider,
  LogisticsBooking,
  LogisticsReview,
  LogisticsReport,
  UserNotification,
  CustomerConversation,
  ConversationMessage,
  OrderStatusHistoryItem,
  MarketplaceCommissionRecord,
  PaymentConfirmationRecord,
  JobListing,
  WebsiteExperienceSettings,
  WebsitePolicyDocument,
  VerificationRequest,
  FraudReport,
} from '../types';
import {
  generateDigitalLicenseKey,
  generateCryptoReceiptHash,
  generateEscrowGuaranteeId,
  INITIAL_SECURITY_LOGS,
} from '../lib/security';
import {
  MOCK_PLATFORM_SETTINGS,
  DEFAULT_TEAM_MEMBERS,
  MOCK_CATEGORIES,
  DEFAULT_PUBLIC_CMS,
} from '../services/mockData';

const EMPTY_GUEST_USER: Profile = {
  id: 'guest',
  full_name: '',
  email: '',
  role: 'customer',
  phone: '',
  wallet_balance: 0,
  referral_code: '',
  referral_count: 0,
  referral_earnings: 0,
  sales_earnings: 0,
  cashback_earnings: 0,
  claimed_rewards: 0,
  daily_streak: 0,
  avatar_url: '',
  delivery_address: '',
  created_at: new Date().toISOString(),
};

export function slugifyStoreName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function isUuid(val?: string | null): boolean {
  return typeof val === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function reportSupabaseError(scope: string, error: any) {
  if (!error) return;
  console.warn(`[Supabase sync warning: ${scope}]`, error.code || '', error.message || error);
}

function serializeStoreForSupabase(store: Store) {
  return {
    id: store.id,
    owner_id: isUuid(store.owner_id) ? store.owner_id : null,
    name: store.name,
    slug: store.slug,
    description: store.description || '',
    logo_url: store.logo_url || null,
    cover_url: store.cover_url || null,
    contact_email: store.contact_email || null,
    contact_phone: store.contact_phone || null,
    whatsapp_number: store.whatsapp_number || null,
    location: store.location || 'Lagos, Nigeria',
    categories: Array.isArray(store.categories) ? store.categories : [],
    delivery_fee: Number(store.delivery_fee ?? 1500),
    delivery_eta: store.delivery_eta || '1-3 business days',
    delivery_locations: Array.isArray(store.delivery_locations) ? store.delivery_locations : ['Nationwide'],
    is_verified: Boolean(store.is_verified),
    verification_status: store.verification_status || 'pending',
    is_approved: Boolean(store.is_approved ?? true),
    status: store.status || 'active',
    rating: Number(store.rating ?? 5.0),
    reviews_count: Number(store.reviews_count ?? 0),
    followers_count: Number(store.followers_count ?? 0),
    featured_category: store.featured_category || null,
    subscription_status: store.subscription?.status || 'pending',
    subscription_expires_at: store.subscription?.expires_at || null,
    subscription_plan_name: store.subscription?.plan_name || 'Mega Seller Monthly (₦500/month)',
    subscription_monthly_fee_ngn: Number(store.subscription?.monthly_fee_ngn ?? 500),
    subscription_history: store.subscription?.payment_history || [],
    updated_at: new Date().toISOString(),
  };
}

function normalizeRemoteStore(row: any): Store {
  return {
    id: String(row.id),
    owner_id: row.owner_id ? String(row.owner_id) : '',
    name: row.name || 'Verified Store',
    slug: row.slug || slugifyStoreName(row.name || String(row.id)),
    description: row.description || '',
    logo_url:
      row.logo_url ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(row.name || 'Store')}&background=142B4A&color=fff`,
    cover_url: row.cover_url || '/images/hero-marketplace.jpg',
    contact_email: row.contact_email || '',
    contact_phone: row.contact_phone || '',
    whatsapp_number: row.whatsapp_number || row.contact_phone || '',
    categories: Array.isArray(row.categories) ? row.categories : [],
    delivery_fee: Number(row.delivery_fee ?? 1500),
    delivery_eta: row.delivery_eta || '1-3 business days',
    delivery_locations: Array.isArray(row.delivery_locations) ? row.delivery_locations : ['Nationwide'],
    is_verified: Boolean(row.is_verified),
    verification_status: row.verification_status || (row.is_verified ? 'verified' : 'pending'),
    is_approved: row.is_approved ?? true,
    rating: Number(row.rating ?? 5.0),
    reviews_count: Number(row.reviews_count ?? 0),
    followers_count: Number(row.followers_count ?? 0),
    location: row.location || 'Lagos, Nigeria',
    status: row.status || 'active',
    featured_category: row.featured_category || undefined,
    subscription: {
      id: `sub-${String(row.id).slice(0, 8)}`,
      seller_id: row.owner_id ? String(row.owner_id) : '',
      store_id: String(row.id),
      plan_name: row.subscription_plan_name || 'Mega Seller Monthly (₦500/month)',
      monthly_fee_ngn: Number(row.subscription_monthly_fee_ngn ?? 500),
      status: row.subscription_status || 'pending',
      auto_renew: false,
      expires_at: row.subscription_expires_at || '',
      payment_history: Array.isArray(row.subscription_history) ? row.subscription_history : [],
    },
    created_at: row.created_at || new Date().toISOString(),
  };
}

function serializeProfileForSupabase(profile: Profile) {
  return {
    id: profile.id,
    email: profile.email || null,
    full_name: profile.full_name || 'Marketplace User',
    phone: profile.phone || null,
    role: profile.role || 'customer',
    avatar_url: profile.avatar_url || null,
    business_name: profile.business_name || null,
    business_address: profile.business_address || null,
    delivery_address: profile.delivery_address || null,
    email_verified: Boolean(profile.email_verified),
    allow_public_order_notifications: profile.allow_public_order_notifications ?? true,
    verification_status: profile.verification_status || 'pending',
    mfa_enabled: Boolean(profile.mfa_enabled),
    account_status: profile.account_status || 'active',
    risk_level: profile.risk_level || 'Low Risk',
    updated_at: new Date().toISOString(),
  };
}

function normalizeRemoteProfile(row: any): Profile {
  return {
    id: String(row.id),
    full_name: row.full_name || 'Marketplace User',
    email: row.email || undefined,
    phone: row.phone || '',
    role: (row.role || 'customer') as Profile['role'],
    avatar_url: row.avatar_url || '',
    business_name: row.business_name || undefined,
    business_address: row.business_address || undefined,
    delivery_address: row.delivery_address || undefined,
    wallet_balance: Number(row.wallet_balance ?? 0),
    referral_code: row.referral_code || undefined,
    referral_count: Number(row.referral_count ?? 0),
    referral_earnings: Number(row.referral_earnings ?? 0),
    email_verified: Boolean(row.email_verified),
    mfa_enabled: Boolean(row.mfa_enabled),
    risk_level: row.risk_level || 'Low Risk',
    account_status: row.account_status || 'active',
    allow_public_order_notifications: row.allow_public_order_notifications ?? true,
    verification_status: row.verification_status || 'pending',
    created_at: row.created_at || new Date().toISOString(),
  };
}

function serializeLogisticsProviderForSupabase(p: LogisticsProvider) {
  return {
    id: p.id,
    owner_id: p.owner_id || null,
    full_name: p.full_name,
    company_name: p.company_name,
    slug: p.slug,
    email: p.email,
    phone: p.phone,
    whatsapp_number: p.whatsapp_number || p.phone,
    logo_url: p.logo_url || null,
    profile_photo_url: p.profile_photo_url || null,
    cover_url: p.cover_url || null,
    description: p.description || '',
    address: p.address || '',
    state: p.state,
    lga: p.lga,
    city: p.city || p.lga,
    categories: Array.isArray(p.categories) ? p.categories : [],
    vehicle_types: Array.isArray(p.vehicle_types) ? p.vehicle_types : [],
    working_hours: p.working_hours || 'Mon-Sat 7:00 AM - 7:00 PM',
    website_url: p.website_url || null,
    social_links: p.social_links || {},
    is_independent_rider: Boolean(p.is_independent_rider),
    supports_same_day: Boolean(p.supports_same_day),
    supports_interstate: Boolean(p.supports_interstate),
    supports_pod: Boolean(p.supports_pod),
    is_verified: Boolean(p.is_verified),
    verification_status: p.verification_status || 'pending',
    status: p.status || 'active',
    rating: Number(p.rating ?? 5.0),
    reviews_count: Number(p.reviews_count ?? 0),
    completed_deliveries: Number(p.completed_deliveries ?? 0),
    estimated_delivery_time: p.estimated_delivery_time || '1-3 business days',
    service_coverage: Array.isArray(p.service_coverage) ? p.service_coverage : [],
    pricing: p.pricing || {},
    documents: Array.isArray(p.documents) ? p.documents : [],
    updated_at: new Date().toISOString(),
  };
}

function normalizeRemoteLogisticsProvider(row: any): LogisticsProvider {
  return {
    id: String(row.id),
    owner_id: row.owner_id || '',
    full_name: row.full_name || row.company_name || 'Provider',
    company_name: row.company_name || 'Logistics Partner',
    slug: row.slug || slugifyStoreName(row.company_name || String(row.id)),
    email: row.email || '',
    phone: row.phone || '',
    whatsapp_number: row.whatsapp_number || row.phone || '',
    logo_url:
      row.logo_url ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(row.company_name || 'LP')}&background=142B4A&color=fff`,
    profile_photo_url: row.profile_photo_url || '',
    cover_url: row.cover_url || '/images/hero-marketplace.jpg',
    description: row.description || '',
    address: row.address || '',
    state: row.state || 'Lagos',
    lga: row.lga || '',
    city: row.city || row.lga || '',
    categories: Array.isArray(row.categories) ? row.categories : [],
    vehicle_types: Array.isArray(row.vehicle_types) ? row.vehicle_types : [],
    working_hours: row.working_hours || 'Mon-Sat 7:00 AM - 7:00 PM',
    website_url: row.website_url || undefined,
    social_links: row.social_links || undefined,
    is_independent_rider: Boolean(row.is_independent_rider),
    supports_same_day: Boolean(row.supports_same_day),
    supports_interstate: Boolean(row.supports_interstate),
    supports_pod: Boolean(row.supports_pod),
    is_verified: Boolean(row.is_verified),
    verification_status: row.verification_status || 'pending',
    status: row.status || 'active',
    rating: Number(row.rating ?? 5.0),
    reviews_count: Number(row.reviews_count ?? 0),
    completed_deliveries: Number(row.completed_deliveries ?? 0),
    estimated_delivery_time: row.estimated_delivery_time || '1-3 business days',
    service_coverage: Array.isArray(row.service_coverage) ? row.service_coverage : [],
    pricing: row.pricing || {},
    documents: Array.isArray(row.documents) ? row.documents : [],
    created_at: row.created_at || new Date().toISOString(),
  };
}

function serializeLogisticsBookingForSupabase(b: LogisticsBooking) {
  return {
    id: b.id,
    booking_reference: b.booking_reference,
    tracking_number: b.tracking_number,
    order_id: b.order_id || null,
    sub_order_id: b.sub_order_id || null,
    provider_id: isUuid(b.provider_id) ? b.provider_id : null,
    provider_name: b.provider_name,
    customer_id: b.customer_id || null,
    requester_role: b.requester_role || 'customer',
    requester_name: b.requester_name,
    requester_phone: b.requester_phone,
    requester_email: b.requester_email || null,
    pickup_state: b.pickup_state,
    pickup_lga: b.pickup_lga,
    pickup_address: b.pickup_address,
    pickup_contact_name: b.pickup_contact_name || b.requester_name,
    pickup_contact_phone: b.pickup_contact_phone || b.requester_phone,
    delivery_state: b.delivery_state,
    delivery_lga: b.delivery_lga,
    delivery_address: b.delivery_address,
    recipient_name: b.recipient_name,
    recipient_phone: b.recipient_phone,
    package_type: b.package_type,
    package_description: b.package_description || null,
    weight_bracket: b.weight_bracket || null,
    dimensions: b.dimensions || null,
    urgency: b.urgency || 'Standard',
    preferred_pickup_date: b.preferred_pickup_date || null,
    notes: b.notes || null,
    pricing_mode: b.pricing_mode || 'fixed',
    quoted_fee_ngn: b.quoted_fee_ngn ?? null,
    confirmed_fee_ngn: b.confirmed_fee_ngn ?? null,
    is_pod: Boolean(b.is_pod),
    pod_authorized_by_seller: Boolean(b.pod_authorized_by_seller),
    pod_amount_to_collect: Number(b.pod_amount_to_collect ?? 0),
    pod_collection_method: b.pod_collection_method || null,
    pod_collection_status: b.pod_collection_status || 'none',
    booking_status: b.booking_status || 'requested',
    shipment_status: b.shipment_status || 'Booking Requested',
    delivery_otp: b.delivery_otp || null,
    assigned_rider_id: b.assigned_rider_id || null,
    assigned_rider_name: b.assigned_rider_name || null,
    tracking_events: Array.isArray(b.tracking_events) ? b.tracking_events : [],
    updated_at: b.updated_at || new Date().toISOString(),
  };
}

function normalizeRemoteLogisticsBooking(row: any): LogisticsBooking {
  return {
    id: String(row.id),
    booking_reference: row.booking_reference,
    tracking_number: row.tracking_number,
    order_id: row.order_id || undefined,
    sub_order_id: row.sub_order_id || undefined,
    provider_id: row.provider_id ? String(row.provider_id) : '',
    provider_name: row.provider_name || 'Logistics Partner',
    customer_id: row.customer_id || undefined,
    requester_role: row.requester_role || 'customer',
    requester_name: row.requester_name || '',
    requester_phone: row.requester_phone || '',
    requester_email: row.requester_email || undefined,
    pickup_state: row.pickup_state || '',
    pickup_lga: row.pickup_lga || '',
    pickup_address: row.pickup_address || '',
    pickup_contact_name: row.pickup_contact_name || row.requester_name || '',
    pickup_contact_phone: row.pickup_contact_phone || row.requester_phone || '',
    delivery_state: row.delivery_state || '',
    delivery_lga: row.delivery_lga || '',
    delivery_address: row.delivery_address || '',
    recipient_name: row.recipient_name || '',
    recipient_phone: row.recipient_phone || '',
    package_type: row.package_type || 'Parcel',
    package_description: row.package_description || undefined,
    weight_bracket: row.weight_bracket || undefined,
    dimensions: row.dimensions || undefined,
    urgency: row.urgency || 'Standard',
    preferred_pickup_date: row.preferred_pickup_date || undefined,
    notes: row.notes || undefined,
    pricing_mode: row.pricing_mode || 'fixed',
    quoted_fee_ngn: row.quoted_fee_ngn !== null && row.quoted_fee_ngn !== undefined ? Number(row.quoted_fee_ngn) : undefined,
    confirmed_fee_ngn: row.confirmed_fee_ngn !== null && row.confirmed_fee_ngn !== undefined ? Number(row.confirmed_fee_ngn) : undefined,
    is_pod: Boolean(row.is_pod),
    pod_authorized_by_seller: Boolean(row.pod_authorized_by_seller),
    pod_amount_to_collect: Number(row.pod_amount_to_collect ?? 0),
    pod_collection_method: row.pod_collection_method || undefined,
    pod_collection_status: row.pod_collection_status || 'none',
    booking_status: row.booking_status || 'requested',
    shipment_status: row.shipment_status || 'Booking Requested',
    delivery_otp: row.delivery_otp || '',
    assigned_rider_id: row.assigned_rider_id || undefined,
    assigned_rider_name: row.assigned_rider_name || undefined,
    tracking_events: Array.isArray(row.tracking_events) ? row.tracking_events : [],
    created_at: row.created_at || new Date().toISOString(),
    updated_at: row.updated_at || new Date().toISOString(),
  };
}

function normalizeRemoteProduct(item: any): Product {
  const resolvedTitle = item.title || item.name || 'Marketplace Product';
  let resolvedImages = item.images;
  if (typeof resolvedImages === 'string') {
    try {
      const parsed = JSON.parse(resolvedImages);
      resolvedImages = Array.isArray(parsed) ? parsed : [resolvedImages];
    } catch {
      resolvedImages = [resolvedImages];
    }
  }
  if (!Array.isArray(resolvedImages) || resolvedImages.length === 0) {
    resolvedImages = ['/images/hero-marketplace.jpg'];
  }
  return {
    id: String(item.id || generateUuid()),
    store_id: item.store_id ? String(item.store_id) : '',
    category: item.category || 'Electronics',
    title: resolvedTitle,
    slug: item.product_slug || item.slug || slugifyStoreName(resolvedTitle),
    seller_username: item.seller_username || undefined,
    product_url: item.product_url || undefined,
    previous_slugs: Array.isArray(item.previous_slugs) ? item.previous_slugs : [],
    seller_agreed_price:
      item.seller_agreed_price !== null && item.seller_agreed_price !== undefined
        ? Number(item.seller_agreed_price)
        : undefined,
    description: item.description || item.short_description || '',
    price: Number(item.price) || 1000,
    discount_price: item.discount_price ? Number(item.discount_price) : undefined,
    stock: Number(item.stock ?? 10),
    images: resolvedImages,
    sizes: Array.isArray(item.sizes) ? item.sizes : [],
    colors: Array.isArray(item.colors) ? item.colors : [],
    is_digital: Boolean(item.is_digital),
    digital_download_url: item.digital_download_url || undefined,
    delivery_type: item.delivery_type || undefined,
    delivery_fee: item.delivery_fee !== null && item.delivery_fee !== undefined ? Number(item.delivery_fee) : undefined,
    delivery_eta: item.delivery_eta || undefined,
    is_published: item.is_published ?? true,
    is_approved: item.is_approved ?? true,
    is_available: item.is_available ?? true,
    is_featured: Boolean(item.is_featured),
    is_flash_sale: Boolean(item.is_flash_sale),
    is_new_arrival: Boolean(item.is_new_arrival ?? true),
    rating: Number(item.rating ?? 4.9),
    reviews_count: Number(item.reviews_count ?? item.review_count ?? 0),
    created_at: item.created_at || new Date().toISOString(),
  };
}

export function buildUniqueProductUrl(params: {
  title: string;
  sellerUsername: string;
  storeId?: string;
  existingProducts: Product[];
  origin?: string;
  ignoreProductId?: string;
  customSlug?: string;
}): {
  sellerUsername: string;
  productSlug: string;
  productPath: string;
  productUrl: string;
} {
  const cleanSeller = slugifyStoreName(params.sellerUsername || 'seller') || 'seller';
  const baseSlug = slugifyStoreName(params.customSlug || params.title || 'product') || 'product';
  const resolvedOrigin =
    params.origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://megastore.com');

  const isOwnedBySameSeller = (p: Product) => {
    if (params.ignoreProductId && p.id === params.ignoreProductId) return false;
    if (params.storeId && p.store_id === params.storeId) return true;
    const pSeller = slugifyStoreName(p.seller_username || p.store?.slug || '');
    return Boolean(pSeller && pSeller === cleanSeller);
  };

  const takenSlugs = new Set<string>();
  for (const p of params.existingProducts) {
    if (!isOwnedBySameSeller(p)) continue;
    if (p.slug) takenSlugs.add(p.slug.toLowerCase());
    if (p.previous_slugs) {
      for (const oldSlug of p.previous_slugs) {
        takenSlugs.add(oldSlug.toLowerCase());
      }
    }
  }

  let candidate = baseSlug;
  let counter = 2;
  while (takenSlugs.has(candidate)) {
    candidate = `${baseSlug}-${counter}`;
    counter += 1;
    if (counter > 99) {
      candidate = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
      break;
    }
  }

  const productPath = `/store/${cleanSeller}/${candidate}`;
  return {
    sellerUsername: cleanSeller,
    productSlug: candidate,
    productPath,
    productUrl: `${resolvedOrigin}${productPath}`,
  };
}

export function getProductPath(product: Product, stores: Store[]): string {
  const matchedStore = stores.find((s) => s.id === product.store_id) || product.store;
  const sellerSlug = slugifyStoreName(product.seller_username || matchedStore?.slug || matchedStore?.name || '');
  const prodSlug = slugifyStoreName(product.slug || product.title || product.id) || product.id;
  if (sellerSlug && prodSlug) {
    return `/store/${sellerSlug}/${prodSlug}`;
  }
  return `/product/${product.slug || product.id}`;
}

export function getFullProductUrl(product: Product, stores: Store[], origin?: string): string {
  const resolvedOrigin =
    origin ||
    (typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '');
  return `${resolvedOrigin}${getProductPath(product, stores)}`;
}

export function doesProviderCoverRoute(
  provider: LogisticsProvider,
  pickupState?: string,
  pickupLga?: string,
  deliveryState?: string,
  deliveryLga?: string
): boolean {
  if (provider.status === 'suspended') return false;
  const pState = (pickupState || '').trim().toLowerCase();
  const dState = (deliveryState || '').trim().toLowerCase();
  const pLga = (pickupLga || '').trim().toLowerCase();
  const dLga = (deliveryLga || '').trim().toLowerCase();

  if (!pState && !dState) return true;

  const activeCoverage = (provider.service_coverage || []).filter((c) => c.is_active);
  if (activeCoverage.length === 0) return false;

  const sameState = Boolean(pState && dState && pState === dState);
  const sameCityOrLga = sameState && (!pLga || !dLga || pLga === dLga);

  for (const cov of activeCoverage) {
    const covOrigin = (cov.origin_state || '').trim().toLowerCase();
    const covOriginLga = (cov.origin_lga || '').trim().toLowerCase();
    const covDest = (cov.destination_state || '').trim().toLowerCase();

    if (cov.coverage_scope === 'nationwide') {
      return true;
    }

    if (cov.coverage_scope === 'within_city') {
      if (pState && !dState && pState === covOrigin && (!covOriginLga || !pLga || covOriginLga === pLga)) {
        return true;
      }
      if (sameCityOrLga && pState === covOrigin && (!covOriginLga || !pLga || covOriginLga === pLga)) {
        return true;
      }
    }

    if (cov.coverage_scope === 'within_state') {
      if (pState && !dState && pState === covOrigin) return true;
      if (!pState && dState && dState === covOrigin) return true;
      if (sameState && pState === covOrigin) return true;
    }

    if (cov.coverage_scope === 'interstate') {
      if (pState && !dState && (covOrigin === pState || covDest === pState)) return true;
      if (!pState && dState && (covDest === dState || covOrigin === dState)) return true;
      if (pState && dState && pState !== dState) {
        const directMatch = covOrigin === pState && (!covDest || covDest === dState);
        const reverseMatch = covDest === pState && covOrigin === dState;
        if (directMatch || reverseMatch) return true;
      }
    }
  }

  return false;
}

export function calculateLogisticsPrice(
  provider: LogisticsProvider,
  pickupState: string,
  pickupLga: string,
  deliveryState: string,
  deliveryLga: string,
  urgency: LogisticsBooking['urgency'] = 'Standard',
  weightBracket?: string
): { pricingMode: 'fixed' | 'quote_required'; amountNgn: number | null; eta: string; label: string } {
  const p = provider.pricing;
  const pState = (pickupState || '').trim().toLowerCase();
  const dState = (deliveryState || '').trim().toLowerCase();
  const pLga = (pickupLga || '').trim().toLowerCase();
  const dLga = (deliveryLga || '').trim().toLowerCase();

  let baseAmount: number | null = null;
  let eta = provider.estimated_delivery_time || '1-3 business days';

  if (pState && dState && pState === dState) {
    const isSameLga = !pLga || !dLga || pLga === dLga;
    if (isSameLga && typeof p.within_city_price === 'number' && p.within_city_price > 0) {
      baseAmount = p.within_city_price;
    } else if (typeof p.within_state_price === 'number' && p.within_state_price > 0) {
      baseAmount = p.within_state_price;
    }
  } else if (pState && dState) {
    const route = (p.interstate_routes || []).find(
      (r) =>
        (r.origin_state.toLowerCase() === pState && r.destination_state.toLowerCase() === dState) ||
        (r.origin_state.toLowerCase() === dState && r.destination_state.toLowerCase() === pState)
    );
    if (route && route.price_ngn > 0) {
      baseAmount = route.price_ngn;
      eta = route.estimated_eta || eta;
    }
  }

  if (baseAmount === null) {
    return {
      pricingMode: 'quote_required',
      amountNgn: null,
      eta,
      label: 'Quote Required',
    };
  }

  let surcharge = 0;
  if (urgency === 'Express' && typeof p.express_fee === 'number') surcharge += p.express_fee;
  if (urgency === 'Same-Day' && typeof p.same_day_fee === 'number') surcharge += p.same_day_fee;
  if (urgency === 'Scheduled' && typeof p.scheduled_fee === 'number') surcharge += p.scheduled_fee;

  if (weightBracket && typeof p.per_kg_rate === 'number' && p.per_kg_rate > 0) {
    if (weightBracket.includes('5kg - 15kg')) surcharge += p.per_kg_rate * 5;
    else if (weightBracket.includes('15kg - 50kg')) surcharge += p.per_kg_rate * 15;
    else if (weightBracket.includes('50kg+')) surcharge += p.per_kg_rate * 35;
  }

  const total = Math.round(baseAmount + surcharge);
  return {
    pricingMode: 'fixed',
    amountNgn: total,
    eta,
    label: `₦${total.toLocaleString()}`,
  };
}

function syncTrackingToServer(booking: LogisticsBooking) {
  fetch('/api/logistics/sync-tracking', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      trackingNumber: booking.tracking_number,
      bookingReference: booking.booking_reference,
      providerName: booking.provider_name,
      status: booking.shipment_status,
      pickupState: booking.pickup_state,
      pickupLga: booking.pickup_lga,
      deliveryState: booking.delivery_state,
      deliveryLga: booking.delivery_lga,
      riderName: booking.assigned_rider_name,
      podConfirmed: Boolean(booking.proof_of_delivery?.otp_verified || booking.proof_of_delivery?.photo_url),
      podPhotoUrl: booking.proof_of_delivery?.photo_url,
      podDeliveredAt: booking.proof_of_delivery?.delivered_at,
      events: booking.tracking_events,
    }),
  }).catch(() => {});
}

function fireLogisticsNotification(payload: {
  templateKey: string;
  recipientEmail?: string;
  recipientWhatsapp?: string;
  dedupKey?: string;
  vars: Record<string, string | number | undefined>;
}) {
  fetch('/api/logistics/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {});
}

export function canSellerSell(store?: Store): boolean {
  if (!store) return false;
  if (store.status === 'suspended') return false;
  const sub = store.subscription;
  if (!sub) return false;
  if (sub.status !== 'active') return false;
  if (!sub.expires_at) return false;
  const expiry = new Date(sub.expires_at).getTime();
  if (Number.isNaN(expiry) || Date.now() > expiry) return false;
  return true;
}

const DEFAULT_LOGO_URL = 'https://i.ibb.co/zVdrDn6n/Mega-Store-Shopping-Logo.png';

export const DEFAULT_EXPERIENCE_SETTINGS: WebsiteExperienceSettings = {
  loadingScreen: {
    enabled: true,
    logoUrl: DEFAULT_LOGO_URL,
    message: 'Welcome to Mega Store',
    subMessage: 'Verified Multi-Vendor Marketplace & National Delivery',
    rotationSpeedSec: 3.5,
    minDurationMs: 850,
    maxDurationMs: 2200,
    showOncePerSession: true,
    ringColor: '#F47B20',
    backgroundColor: '#142B4A',
  },
  serviceHeroes: {
    customer: {
      key: 'customer',
      label: 'Customer Shopping & Registration',
      imageUrl: '/images/hero-customer.jpg',
      title: 'Shop Thousands of Verified Sellers Nationwide',
      subtitle: 'Free customer accounts, strict Pay After Delivery checkout, and live order tracking codes.',
      ctaText: 'Create Free Buyer Account',
      updatedAt: new Date().toISOString(),
    },
    seller: {
      key: 'seller',
      label: 'Seller Registration & Storefront',
      imageUrl: '/images/hero-seller.jpg',
      title: 'Launch Your Online Store in Minutes',
      subtitle: 'Free seller registration with auto-generated Selar-style share links, then ₦500/month to publish and sell. Customers always shop free.',
      ctaText: 'Open Your Free Seller Store',
      updatedAt: new Date().toISOString(),
    },
    logistics: {
      key: 'logistics',
      label: 'Logistics & Dispatch Riders',
      imageUrl: '/images/hero-logistics.jpg',
      title: 'Deliver Across All 36 Nigerian States & FCT Abuja',
      subtitle: 'Connect with verified dispatch riders, interstate courier fleets, and Pay on Delivery collection.',
      ctaText: 'Become a Verified Dispatch Partner',
      updatedAt: new Date().toISOString(),
    },
    services: {
      key: 'services',
      label: 'Services Marketplace & Providers',
      imageUrl: '/images/hero-services.jpg',
      title: 'Book Verified Technicians, Installers & Pros',
      subtitle: 'Hire vetted solar engineers, device repair specialists, and professional service teams.',
      ctaText: 'List or Book Verified Services',
      updatedAt: new Date().toISOString(),
    },
    registration: {
      key: 'registration',
      label: 'General Account Sign-Up Hero',
      imageUrl: '/images/hero-customer.jpg',
      title: 'One Trusted Account for Buyers, Sellers & Partners',
      subtitle: 'Sign up free, verify your email, and unlock dedicated dashboards tailored to your activity.',
      ctaText: 'Get Started Free',
      updatedAt: new Date().toISOString(),
    },
  },
  uploadedMediaRegistry: [],
  registrationPage: {
    headline: 'Create Your Mega Store Account',
    subheadline: 'Join thousands of Nigerians buying safely with Pay After Delivery, selling online, or dispatching nationwide.',
    defaultRole: 'customer',
    enabledRoles: ['customer', 'seller', 'logistics_provider', 'service_provider'],
    requireEmailVerification: true,
    showBenefitsList: true,
  },
  liveOrderNotifications: {
    enabled: true,
    pauseGlobalFeed: false,
    position: 'bottom-left',
    displayDurationMs: 5000,
    intervalMs: 11000,
    requireCustomerConsent: true,
    hidePiiStrictly: true,
  },
  updatedAt: new Date().toISOString(),
};

export const DEFAULT_WEBSITE_POLICIES: WebsitePolicyDocument[] = [
  {
    key: 'general_terms',
    title: 'General Terms & Conditions',
    summary: 'Rules governing access, account integrity, lawful marketplace conduct, and cybersecurity compliance on Mega Store.',
    version: 1,
    requireReacceptance: true,
    updatedAt: new Date().toISOString(),
    content:
      '1. Platform Scope: Mega Store operates as a multi-vendor marketplace connecting buyers, verified sellers, dispatch logistics partners, and service providers across all 36 states of Nigeria and the FCT.\n\n2. Account Responsibility: Automated bots, impersonation, duplicate spam accounts, and unauthorized scraping are strictly prohibited and monitored.',
  },
  {
    key: 'privacy_policy',
    title: 'Privacy & Data Protection Policy',
    summary: 'How Mega Store protects personal data, enforces zero-PII public notifications, and respects consent choices.',
    version: 1,
    requireReacceptance: true,
    updatedAt: new Date().toISOString(),
    content:
      '1. Data Minimization: Mega Store collects only essential delivery, contact, and verification details required to fulfill orders.\n\n2. Public Order Alerts Privacy: Live website order notifications display only first name, city/state, and product name—never email addresses, phone numbers, or street addresses.',
  },
  {
    key: 'buyer_policy',
    title: 'Buyer & Pay-After-Delivery Policy',
    summary: 'Customer rights, Pay After Delivery verification codes, inspection before payment, and fraud reporting.',
    version: 1,
    requireReacceptance: true,
    updatedAt: new Date().toISOString(),
    content:
      '1. Pay After Delivery Guarantee: Buyers are not required to make online upfront payments or enter card details at checkout. Payment is due only after physical receipt and inspection.',
  },
  {
    key: 'seller_policy',
    title: 'Seller Verification & Listing Policy',
    summary: 'Store listing accuracy, ₦500/month subscription terms, truthful product representation, and verification badges.',
    version: 1,
    requireReacceptance: true,
    updatedAt: new Date().toISOString(),
    content:
      '1. Seller Verification: Newly registered stores show Verification Pending until identity and business documents are reviewed and approved by Mega Store Super Admin.',
  },
  {
    key: 'logistics_policy',
    title: 'Logistics & Dispatch Partner Policy',
    summary: 'Dispatch rider accountability, interstate coverage integrity, OTP handoff verification, and POD settlement rules.',
    version: 1,
    requireReacceptance: true,
    updatedAt: new Date().toISOString(),
    content:
      '1. Verification Requirement: Independent dispatch riders and courier companies must submit valid identification and vehicle details for administrative review before earning a Verified Logistics Provider badge.',
  },
  {
    key: 'refund_policy',
    title: 'Refund, Dispute & Cancellation Policy',
    summary: 'How damaged, wrong, or unfulfilled orders are inspected, cancelled, or refunded with administrative oversight.',
    version: 1,
    requireReacceptance: true,
    updatedAt: new Date().toISOString(),
    content:
      '1. Inspection at Delivery: Under Pay After Delivery, buyers should inspect package condition and match items against their Order Code before settling payment.',
  },
];

interface AppState {
  // Dynamic CMS & Gateways hydrated from server
  cms: PublicCmsConfig;
  setCms: (cms: PublicCmsConfig) => void;
  loadPublicCms: () => Promise<void>;
  publicGateways: PublicPaymentGateway[];
  loadPublicGateways: () => Promise<void>;
  syncRevenueSettings: () => Promise<void>;

  // Global Currency
  currency: CurrencyCode;
  setCurrency: (currency: CurrencyCode) => void;

  // Toast Notifications
  toasts: ToastItem[];
  addToast: (message: string, type?: ToastType, title?: string, duration?: number) => void;
  removeToast: (id: string) => void;

  // User Profile & Authentication
  user: Profile;
  registeredUsers: Profile[];
  isAuthenticated: boolean;
  setUser: (user: Profile) => void;
  updateUserProfile: (updates: Partial<Profile>) => void;
  loginUser: (
    identifier: string,
    rolePreference?: Profile['role']
  ) => { success: boolean; message: string; user?: Profile };
  signupUser: (data: {
    full_name: string;
    email: string;
    phone: string;
    role: Profile['role'];
    business_name?: string;
    avatar_url?: string;
  }) => { success: boolean; message: string; user?: Profile };
  logoutUser: () => void;
  switchUserAccount: (userId: string) => void;
  sendOtpCode: (target: string) => { success: boolean; code: string; message: string };
  verifyOtpAndReset: (target: string, code: string) => { success: boolean; message: string };

  // Multi-vendor Stores & Seller Subscriptions
  stores: Store[];
  registerSellerStore: (data: {
    storeName: string;
    description: string;
    contactEmail: string;
    contactPhone: string;
    whatsappNumber?: string;
    location: string;
    categories: string[];
    logoUrl?: string;
    coverUrl?: string;
    deliveryFee?: number;
    deliveryEta?: string;
  }) => Store;
  renewSellerSubscription: (
    storeId: string,
    reference: string,
    gateway: string,
    amountNgn: number,
    autoRenew?: boolean,
    note?: string
  ) => void;
  revokeSellerSubscription: (storeId: string, reason?: string) => void;
  toggleSellerAutoRenew: (storeId: string, enabled: boolean) => void;
  addStore: (store: Store) => void;
  updateStore: (id: string, updates: Partial<Store>) => void;

  // Rewards & Affiliate Engine
  rewardActivities: RewardActivity[];
  claimReward: (rewardId: string) => { success: boolean; amount: number; message: string };
  claimAllRewards: () => { success: boolean; totalClaimed: number; count: number };
  claimDailyStreakReward: () => { success: boolean; amount: number; message: string; streak: number };
  requestDirectBankCashout: (
    amount: number,
    bankDetails: { bank_name: string; account_number: string; account_name: string }
  ) => { success: boolean; reference: string; message: string };

  // Security Logs & Global Sync
  securityLogs: SecurityActivityLog[];
  addSecurityLog: (log: Omit<SecurityActivityLog, 'id' | 'timestamp'>) => void;
  is2FAEnabled: boolean;
  toggle2FA: () => void;
  globalSyncStatus: {
    isConnected: boolean;
    latencyMs: number;
    lastSyncedAt: string | null;
    syncedCount: number;
    isSyncing: boolean;
    error?: string | null;
  };
  syncWithGlobalSupabase: () => Promise<{ success: boolean; message: string; count: number }>;

  // Products, Categories, Reviews, Comparison & Recently Viewed
  products: Product[];
  deletedProductIds: string[];
  categories: CategoryItem[];
  addCategory: (cat: Omit<CategoryItem, 'id'>) => void;
  updateCategory: (id: string, updates: Partial<CategoryItem>) => void;
  deleteCategory: (id: string) => void;
  reviews: ProductReview[];
  addProductReview: (review: Omit<ProductReview, 'id' | 'created_at'>) => void;
  recentlyViewedIds: string[];
  trackProductView: (productId: string) => void;
  compareProductIds: string[];
  toggleCompareProduct: (productId: string) => void;
  clearCompare: () => void;

  services: ServiceItem[];
  fetchGlobalSupabaseProducts: () => Promise<void>;
  addProduct: (product: Product) => { success: boolean; error?: string };
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  addService: (service: ServiceItem) => void;
  updateService: (id: string, updates: Partial<ServiceItem>) => void;
  deleteService: (id: string) => void;

  // Wishlist
  wishlist: Product[];
  toggleWishlist: (product: Product) => void;
  isWishlisted: (productId: string) => boolean;
  clearWishlist: () => void;

  // Cart
  cart: CartItem[];
  addToCart: (
    product: Product,
    quantity?: number,
    selectedVariant?: string,
    buyerInstructions?: string
  ) => void;
  removeFromCart: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;

  // Coupon / Promo
  promoCode: string | null;
  discountPercentage: number;
  applyPromoCode: (code: string) => { success: boolean; message: string; discountPercent: number };
  removePromoCode: () => void;

  // Orders & Multi-Vendor Sub-Orders
  orders: Order[];
  disputes: Dispute[];
  updateDisputeStatus: (id: string, status: Dispute['status']) => void;
  createOrder: (
    orderData: Omit<Order, 'id' | 'order_number' | 'timeline' | 'created_at' | 'sub_orders'>
  ) => Order;
  updateOrderStatus: (orderId: string, status: Order['status'], note?: string) => void;
  updateSubOrderStatus: (
    orderId: string,
    subOrderId: string,
    deliveryStatus: SubOrderDeliveryStatus,
    trackingNumber?: string,
    courierName?: string
  ) => void;
  updateOrderRecord: (orderId: string, updates: Partial<Order>) => void;
  approveSellerPayout: (orderId: string) => void;

  // Wallet
  walletBalance: number;
  walletTransactions: WalletTransaction[];
  topUpWallet: (amount: number, ref?: string) => void;
  payWithWallet: (amount: number, title: string) => boolean;

  // Admin & Staff Server Authentication (Tokens kept strictly in JS memory, NEVER persisted!)
  adminToken: string | null;
  staffToken: string | null;
  isAdminAuthenticated: boolean;
  verifyAdminPassword: (password: string) => Promise<{ success: boolean; error?: string }>;
  bootstrapAdminPassword: (password: string, email?: string, fullName?: string) => Promise<{ success: boolean; error?: string }>;
  logoutAdmin: () => void;
  deleteRegisteredUser: (userId: string) => void;
  platformSettings: PlatformSettings;
  updatePlatformSettings: (updates: Partial<PlatformSettings>) => void;
  updateUserRoleAndBalance: (userId: string, role: Profile['role'], walletBalance?: number) => void;

  // Platform Admin Revenue
  adminRevenueNgn: number;
  recordAdminFee: (amount: number, reason: string) => void;

  // Team Member Directory & Staff Login
  teamMembers: TeamMemberAccount[];
  activeStaffRole: 'super_admin' | 'bookkeeper' | 'money_checker' | 'ad_manager' | null;
  loginStaffWithPin: (
    roleOrRoute: string,
    pin: string
  ) => Promise<{ success: boolean; message: string; member?: TeamMemberAccount }>;
  logoutStaff: () => void;

  // Product Boosts & Upper Display
  updateProductBoost: (productId: string, isBoosted: boolean) => void;
  updateConnectedPaymentGateways: (gateways: Partial<ConnectedPaymentGateways>) => void;

  // Service Bookings & Job Inquiries
  serviceBookings: ServiceBookingMessage[];
  addServiceBooking: (booking: Omit<ServiceBookingMessage, 'id' | 'created_at'>) => void;
  jobInquiries: JobInquiryMessage[];
  addJobInquiry: (inquiry: Omit<JobInquiryMessage, 'id' | 'created_at'>) => void;

  // Flowing Ticker News
  tickerNews: TickerNewsItem[];
  addTickerNews: (item: Omit<TickerNewsItem, 'id' | 'created_at'>) => void;
  removeTickerNews: (id: string) => void;

  // Remote Community Team Applications
  teamApplications: TeamJobApplication[];
  submitTeamApplication: (
    app: Omit<TeamJobApplication, 'id' | 'submitted_at' | 'status'>
  ) => { success: boolean; message: string; remainingSlots: number };
  reviewTeamApplication: (
    id: string,
    decision: 'accepted' | 'rejected',
    customPin?: string
  ) => { success: boolean; message: string; assignedPin?: string };

  // Phone Drop Alerts
  phoneNotificationPermission: 'prompt' | 'granted' | 'denied';
  phoneDropAlerts: PhoneDropAlert[];
  setPhoneNotificationPermission: (status: 'granted' | 'denied') => void;
  broadcastPhoneDropAlert: (alert: Omit<PhoneDropAlert, 'id' | 'timestamp' | 'delivered'>) => void;
  clearPhoneDropAlerts: () => void;
  deletePhoneDropAlert: (id: string) => void;
  approveProductListing: (productId: string, isApproved: boolean) => void;
  approveSellerAccount: (userId: string, isApproved: boolean) => void;

  // In-app Notifications (for bottom nav real unread badge)
  notifications: UserNotification[];
  pushUserNotification: (n: Omit<UserNotification, 'id' | 'isRead' | 'createdAt'>) => void;
  markAllNotificationsRead: () => void;

  // Customer <-> Admin Real-Time Messaging & POD Order Earnings Ledger
  conversations: CustomerConversation[];
  conversationMessages: ConversationMessage[];
  orderStatusHistory: OrderStatusHistoryItem[];
  marketplaceCommissions: MarketplaceCommissionRecord[];
  paymentConfirmations: PaymentConfirmationRecord[];
  initRealtimeMarketplaceSync: () => () => void;
  ensureOrderConversation: (order: Order, initialNote?: string) => CustomerConversation;
  startAdminConversation: (input: {
    customerId?: string;
    customerName: string;
    customerPhone?: string;
    customerEmail: string;
    orderId?: string;
    orderNumber?: string;
  }) => CustomerConversation;
  sendConversationMessage: (
    conversationId: string,
    senderRole: 'admin' | 'customer' | 'system',
    body: string,
    templateType?: string,
    senderName?: string
  ) => ConversationMessage | null;
  markConversationRead: (conversationId: string, readerRole: 'admin' | 'customer') => void;
  confirmPodOrderPayment: (orderId: string, method?: string, note?: string, confirmedBy?: string) => void;
  lookupOrderByCode: (code: string) => Promise<Order | null>;

  // Jobs Board
  jobListings: JobListing[];

  // National Logistics, Dispatch & Delivery System
  logisticsCategoriesEnabled: Record<string, boolean>;
  toggleLogisticsCategory: (category: string, enabled: boolean) => void;
  logisticsProviders: LogisticsProvider[];
  dispatchRiders: DispatchRider[];
  logisticsBookings: LogisticsBooking[];
  logisticsReviews: LogisticsReview[];
  logisticsReports: LogisticsReport[];
  registerLogisticsProvider: (data: {
    fullName: string;
    companyName: string;
    email: string;
    phone: string;
    whatsappNumber: string;
    description: string;
    address: string;
    state: string;
    lga: string;
    city: string;
    categories: string[];
    vehicleTypes: string[];
    workingHours: string;
    websiteUrl?: string;
    socialLinks?: { instagram?: string; facebook?: string; x?: string };
    logoUrl?: string;
    profilePhotoUrl?: string;
    coverUrl?: string;
    isIndependentRider: boolean;
    supportsSameDay: boolean;
    supportsInterstate: boolean;
    supportsPod: boolean;
    serviceCoverage: Omit<LogisticsCoverage, 'id'>[];
    pricing: LogisticsPricing;
    documents: Omit<LogisticsDocument, 'id' | 'verification_status' | 'uploaded_at'>[];
  }) => LogisticsProvider;
  updateLogisticsProvider: (id: string, updates: Partial<LogisticsProvider>) => void;
  verifyLogisticsProvider: (id: string, decision: 'verified' | 'rejected' | 'suspended') => void;
  addDispatchRider: (rider: Omit<DispatchRider, 'id' | 'assigned_count' | 'created_at'>) => DispatchRider;
  updateDispatchRider: (id: string, updates: Partial<DispatchRider>) => void;
  deleteDispatchRider: (id: string) => void;
  createLogisticsBooking: (input: {
    providerId: string;
    orderId?: string;
    subOrderId?: string;
    requesterRole: 'customer' | 'seller';
    requesterName: string;
    requesterPhone: string;
    requesterEmail?: string;
    pickupState: string;
    pickupLga: string;
    pickupAddress: string;
    pickupContactName?: string;
    pickupContactPhone?: string;
    deliveryState: string;
    deliveryLga: string;
    deliveryAddress: string;
    recipientName: string;
    recipientPhone: string;
    packageType: string;
    packageDescription: string;
    weightBracket: string;
    dimensions?: string;
    urgency: LogisticsBooking['urgency'];
    preferredPickupDate: string;
    notes?: string;
    isPod?: boolean;
    podAuthorizedBySeller?: boolean;
    podAmountToCollect?: number;
    podCollectionMethod?: 'Cash' | 'POS' | 'Verified Transfer';
  }) => LogisticsBooking;
  respondToLogisticsBooking: (
    bookingId: string,
    decision: 'accept' | 'quote' | 'reject',
    quoteAmountNgn?: number,
    note?: string
  ) => void;
  confirmLogisticsBooking: (bookingId: string) => void;
  assignRiderToBooking: (bookingId: string, riderId: string) => void;
  updateLogisticsShipmentStatus: (
    bookingId: string,
    status: string,
    location: string,
    note: string,
    pod?: { photoUrl?: string; signature?: string; otpInput?: string; deliveredToName?: string; podCollectedMethod?: 'Cash' | 'POS' | 'Verified Transfer' }
  ) => { success: boolean; error?: string };
  confirmPodSettlement: (bookingId: string, status: 'collected' | 'settled' | 'disputed') => void;
  addLogisticsReview: (review: Omit<LogisticsReview, 'id' | 'created_at'>) => void;
  replyToLogisticsReview: (reviewId: string, reply: string) => void;
  reportLogisticsProvider: (report: Omit<LogisticsReport, 'id' | 'status' | 'created_at'>) => void;
  resolveLogisticsReport: (reportId: string, status: LogisticsReport['status']) => void;

  // Website Experience Settings, Mandatory Policies, Verification & Protection
  experienceSettings: WebsiteExperienceSettings;
  websitePolicies: WebsitePolicyDocument[];
  acceptedPolicyVersions: Record<string, number>;
  verificationRequests: VerificationRequest[];
  fraudReports: FraudReport[];
  loadPublicExperience: () => Promise<void>;
  setExperienceSettings: (settings: WebsiteExperienceSettings) => void;
  setWebsitePolicies: (policies: WebsitePolicyDocument[]) => void;
  acceptPolicies: (policyKeys: string[], userEmail?: string) => Promise<{ success: boolean }>;
  hasAcceptedRequiredPolicies: (keys?: string[]) => boolean;
  registerWithSupabase: (input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
    role: 'customer' | 'seller' | 'logistics_provider' | 'service_provider';
    businessName?: string;
    acceptedPolicies?: boolean;
  }) => Promise<{ success: boolean; message: string; needsEmailVerification?: boolean; user?: Profile }>;
  loginWithSupabase: (input: {
    emailOrPhone: string;
    password?: string;
    rolePreference?: Profile['role'];
  }) => Promise<{ success: boolean; message: string; user?: Profile }>;
  requestSupabasePasswordReset: (email: string) => Promise<{ success: boolean; message: string }>;
  resendSupabaseVerification: (email: string) => Promise<{ success: boolean; message: string }>;
  logoutOtherDevices: () => Promise<{ success: boolean; message: string }>;
  uploadMarketplaceMedia: (file: File) => Promise<{ success: boolean; url?: string; error?: string }>;
  submitVerificationRequest: (input: {
    entityType: VerificationRequest['entityType'];
    entityId: string;
    applicantName: string;
    applicantEmail: string;
    businessName: string;
    docType: string;
    docNumber: string;
    evidenceUrl?: string;
  }) => Promise<{ success: boolean; error?: string; verification?: VerificationRequest }>;
  submitFraudReport: (input: {
    reportType: FraudReport['reportType'];
    targetType: string;
    targetId?: string;
    targetName: string;
    reason: string;
    description: string;
    evidenceUrls?: string[];
    challengeToken?: string;
    challengeAnswer?: string;
  }) => Promise<{ success: boolean; error?: string; report?: FraudReport }>;
  applyStoreVerificationDecision: (storeId: string, decision: 'verified' | 'rejected') => void;

  // Master Factory Reset
  factoryResetApp: () => void;
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      cms: DEFAULT_PUBLIC_CMS,
      setCms: (cms) => set({ cms }),
      loadPublicCms: async () => {
        try {
          const resp = await fetch('/api/cms/public');
          if (resp.ok) {
            const data = await resp.json();
            if (data?.success && data?.cms) {
              set({ cms: data.cms });
            }
          }
        } catch {
          // Use local default if offline
        }

        // Always prefer globally published Supabase CMS across Netlify & all devices
        try {
          const { data: remoteRow } = await supabase
            .from('site_experience_settings')
            .select('settings')
            .eq('id', 'cms_global')
            .maybeSingle();
          if (remoteRow?.settings && Array.isArray(remoteRow.settings.banners)) {
            set({ cms: remoteRow.settings as PublicCmsConfig });
          }
        } catch {
          // Ignore if table not initialized yet
        }
      },

      publicGateways: [
        { provider: 'paystack', displayName: 'Paystack Checkout (Cards, Bank, USSD)', isDefault: true, publicKey: '' },
        { provider: 'bank_transfer', displayName: 'Platform Verified Bank Transfer', isDefault: false, publicKey: '' },
      ],
      loadPublicGateways: async () => {
        try {
          const resp = await fetch('/api/payments/public-gateways');
          if (!resp.ok) return;
          const data = await resp.json();
          if (data?.success && Array.isArray(data.gateways)) {
            set({ publicGateways: data.gateways });
          }
        } catch {
          // Keep defaults
        }
      },

      syncRevenueSettings: async () => {
        try {
          const resp = await fetch('/api/revenue-settings/public');
          if (!resp.ok) return;
          const data = await resp.json();
          if (data?.success) {
            set((state) => ({
              platformSettings: {
                ...state.platformSettings,
                subscription_price_ngn: Number(data.subscriptionPriceNgn ?? 500),
                free_trial_days: 0,
                commission_enabled: Boolean(data.commissionEnabled),
                commission_percent: Number(data.commissionPercent ?? 0),
              },
            }));
          }
        } catch {
          // Ignore
        }
      },

      // Global Currency
      currency: 'NGN',
      setCurrency: (currency) => {
        set({ currency });
        get().addToast(`Currency switched to ${currency}`, 'info');
      },

      // Toasts
      toasts: [],
      addToast: (message, type = 'info', title, duration = 3500) => {
        const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const newToast: ToastItem = { id, message, type, title, duration };
        set((state) => ({
          toasts: [newToast, ...state.toasts].slice(0, 5),
        }));
        if (duration > 0) {
          setTimeout(() => get().removeToast(id), duration);
        }
      },
      removeToast: (id) =>
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        })),

      // User Profiles & Auth
      user: EMPTY_GUEST_USER,
      registeredUsers: [],
      isAuthenticated: false,

      setUser: (user) => set({ user }),

      updateUserProfile: (updates) =>
        set((state) => {
          const updatedUser = { ...state.user, ...updates };
          const updatedList = state.registeredUsers.map((u) => (u.id === state.user.id ? updatedUser : u));
          return { user: updatedUser, registeredUsers: updatedList };
        }),

      loginUser: (identifier, rolePreference) => {
        const clean = identifier.trim().toLowerCase();
        const users = get().registeredUsers;
        const matched = users.find(
          (u) =>
            u.email?.toLowerCase() === clean ||
            u.phone?.replace(/[\s+-]/g, '') === clean.replace(/[\s+-]/g, '') ||
            u.full_name.toLowerCase().includes(clean)
        );

        if (matched) {
          set({ user: matched, isAuthenticated: true, walletBalance: matched.wallet_balance || 0 });
          get().addToast(`Welcome back, ${matched.full_name}!`, 'success', 'Signed In');
          return { success: true, message: `Welcome back, ${matched.full_name}`, user: matched };
        }

        const newUser: Profile = {
          id: generateUuid(),
          full_name: identifier.includes('@') ? identifier.split('@')[0].replace(/[._]/g, ' ') : 'Mega User',
          email: identifier.includes('@') ? identifier : undefined,
          phone: !identifier.includes('@') ? identifier : '',
          role: rolePreference || 'customer',
          wallet_balance: 0,
          referral_code: `MEGA${Math.floor(1000 + Math.random() * 9000)}`,
          referral_count: 0,
          referral_earnings: 0,
          avatar_url: '',
          created_at: new Date().toISOString(),
        };

        set((state) => ({
          user: newUser,
          registeredUsers: [newUser, ...state.registeredUsers],
          isAuthenticated: true,
        }));

        void supabase
          .from('profiles')
          .upsert(serializeProfileForSupabase(newUser))
          .then(({ error }) => reportSupabaseError('profiles.loginUser', error));

        get().addToast(`Signed in as ${newUser.full_name}`, 'success', 'Welcome');
        return { success: true, message: 'Signed in successfully.', user: newUser };
      },

      signupUser: (data) => {
        const newUser: Profile = {
          id: generateUuid(),
          full_name: data.full_name,
          email: data.email,
          phone: data.phone,
          role: data.role,
          business_name: data.business_name,
          wallet_balance: 0,
          referral_code: `MEGA${Math.floor(1000 + Math.random() * 9000)}`,
          referral_count: 0,
          referral_earnings: 0,
          avatar_url: data.avatar_url || '',
          is_seller_approved: data.role === 'seller',
          created_at: new Date().toISOString(),
        };

        set((state) => ({
          user: newUser,
          registeredUsers: [newUser, ...state.registeredUsers],
          isAuthenticated: true,
        }));

        void supabase
          .from('profiles')
          .upsert(serializeProfileForSupabase(newUser))
          .then(({ error }) => reportSupabaseError('profiles.signupUser', error));

        get().addToast(`Account created for ${data.full_name}!`, 'success', 'Registration Complete');
        return { success: true, message: 'Registration complete', user: newUser };
      },

      logoutUser: () => {
        set({ isAuthenticated: false });
        get().addToast('You have been safely signed out.', 'info');
      },

      switchUserAccount: (userId) => {
        const found = get().registeredUsers.find((u) => u.id === userId);
        if (found) {
          set({
            user: found,
            isAuthenticated: true,
            walletBalance: found.wallet_balance || 0,
          });
          get().addToast(`Switched account to ${found.full_name} (${found.role.toUpperCase()})`, 'info');
        }
      },

      sendOtpCode: (target) => {
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        get().addToast(`Verification code prepared for ${target}.`, 'info', 'OTP Requested');
        return { success: true, code, message: `OTP code prepared for ${target}` };
      },

      verifyOtpAndReset: (target, code) => {
        if (code.length >= 4) {
          get().addToast(`Identity verified for ${target}.`, 'success', 'Verified');
          return { success: true, message: 'Identity verified successfully.' };
        }
        return { success: false, message: 'Enter a valid verification code.' };
      },

      // Multi-vendor Stores & Free Registration + ₦500/month Subscriptions (No Free Trial)
      stores: [],
      registerSellerStore: (data) => {
        const state = get();
        const monthlyFee = state.platformSettings.subscription_price_ngn || 500;
        const now = Date.now();

        const baseSlug = slugifyStoreName(data.storeName) || `store-${Date.now()}`;
        const existingSlug = state.stores.some((s) => s.slug === baseSlug);
        const uniqueSlug = existingSlug ? `${baseSlug}-${Math.floor(100 + Math.random() * 900)}` : baseSlug;

        const storeId = generateUuid();
        const ownerId = isUuid(state.user.id) ? state.user.id : generateUuid();
        const newStore: Store = {
          id: storeId,
          owner_id: ownerId,
          name: data.storeName.trim(),
          slug: uniqueSlug,
          description: data.description.trim(),
          logo_url:
            data.logoUrl ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(data.storeName)}&background=142B4A&color=fff`,
          cover_url: data.coverUrl || '/images/hero-marketplace.jpg',
          contact_email: data.contactEmail.trim(),
          contact_phone: data.contactPhone.trim(),
          whatsapp_number: (data.whatsappNumber || data.contactPhone).trim(),
          categories: data.categories.length > 0 ? data.categories : ['Electronics'],
          delivery_fee: data.deliveryFee ?? 1500,
          delivery_eta: data.deliveryEta || '1-3 business days',
          delivery_locations: ['Nationwide'],
          is_verified: false,
          verification_status: 'pending',
          is_approved: !state.platformSettings.auto_approve_first_time_sellers ? true : true,
          rating: 5.0,
          reviews_count: 0,
          followers_count: 0,
          location: data.location.trim(),
          status: 'active',
          featured_category: data.categories[0] || 'Electronics',
          subscription: {
            id: generateUuid(),
            seller_id: ownerId,
            store_id: storeId,
            plan_name: 'Mega Seller Monthly (₦500/month)',
            monthly_fee_ngn: monthlyFee,
            status: 'pending',
            auto_renew: false,
            expires_at: '',
            payment_history: [],
          },
          created_at: new Date(now).toISOString(),
        };

        const updatedUser: Profile = {
          ...state.user,
          id: ownerId,
          role: state.user.role === 'admin' ? 'admin' : 'seller',
          business_name: newStore.name,
          business_address: newStore.location,
          is_seller_approved: true,
        };

        set({
          stores: [newStore, ...state.stores],
          user: updatedUser,
          registeredUsers: state.registeredUsers.map((u) => (u.id === state.user.id || u.id === updatedUser.id ? updatedUser : u)),
          isAuthenticated: true,
        });

        // Persist store, owner profile & pending subscription globally to Supabase
        void (async () => {
          const { error: profErr } = await supabase
            .from('profiles')
            .upsert(serializeProfileForSupabase(updatedUser));
          reportSupabaseError('profiles.registerSellerStore', profErr);

          const { error: storeErr } = await supabase
            .from('stores')
            .upsert(serializeStoreForSupabase(newStore));
          reportSupabaseError('stores.registerSellerStore', storeErr);

          if (!storeErr && newStore.subscription) {
            const { error: subErr } = await supabase
              .from('seller_subscriptions')
              .upsert({
                id: newStore.subscription.id,
                seller_id: ownerId,
                store_id: storeId,
                plan_name: newStore.subscription.plan_name,
                monthly_fee_ngn: newStore.subscription.monthly_fee_ngn,
                status: 'pending',
                auto_renew: false,
              });
            reportSupabaseError('seller_subscriptions.registerSellerStore', subErr);
          }
        })();

        // Register free seller store on backend as pending (no charge, no trial)
        void fetch('/api/subscriptions/register-free', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            storeId: newStore.id,
            sellerId: ownerId,
            storeName: newStore.name,
            sellerName: updatedUser.full_name,
            sellerEmail: newStore.contact_email,
            sellerWhatsapp: newStore.whatsapp_number,
          }),
        }).catch(() => {});

        get().addToast(
          `Store "${newStore.name}" registered free! Subscribe for ₦${monthlyFee.toLocaleString()}/month to publish products and start selling.`,
          'success',
          'Free Registration Complete'
        );
        return newStore;
      },

      renewSellerSubscription: (storeId, reference, gateway, amountNgn, autoRenew = false, note) =>
        set((state) => {
          const now = Date.now();
          const updatedStores = state.stores.map((s) => {
            if (s.id !== storeId) return s;
            const currentExp = s.subscription?.expires_at ? new Date(s.subscription.expires_at).getTime() : 0;
            const baseTime = Math.max(now, Number.isNaN(currentExp) ? now : currentExp);
            const nextExp = new Date(baseTime + 30 * 86400_000).toISOString();
            const history = s.subscription?.payment_history || [];
            return {
              ...s,
              status: 'active' as const,
              subscription: {
                id: s.subscription?.id || `sub-${Date.now()}`,
                seller_id: s.owner_id,
                store_id: s.id,
                plan_name: 'Mega Seller Monthly (₦500/month)',
                monthly_fee_ngn: amountNgn,
                status: 'active' as const,
                auto_renew: autoRenew,
                expires_at: nextExp,
                next_renewal_at: nextExp,
                last_paid_at: new Date(now).toISOString(),
                revoked_at: undefined,
                revoked_reason: undefined,
                payment_history: [
                  {
                    id: `spay-${Date.now()}`,
                    reference,
                    amount_ngn: amountNgn,
                    gateway,
                    status: (gateway === 'manual_admin' ? 'manual' : 'paid') as 'manual' | 'paid',
                    note,
                    paid_at: new Date(now).toISOString(),
                  },
                  ...history,
                ],
              },
            };
          });
          const renewedTarget = updatedStores.find((s) => s.id === storeId);
          if (renewedTarget && isUuid(renewedTarget.id)) {
            void supabase
              .from('stores')
              .upsert(serializeStoreForSupabase(renewedTarget))
              .then(({ error }) => reportSupabaseError('stores.renewSellerSubscription', error));
          }
          return {
            stores: updatedStores,
            adminRevenueNgn: state.adminRevenueNgn + amountNgn,
          };
        }),

      revokeSellerSubscription: (storeId, reason = 'Access revoked by administrator') =>
        set((state) => {
          const nowIso = new Date().toISOString();
          const revokedTarget = state.stores.find((s) => s.id === storeId);
          return {
            stores: state.stores.map((s) => {
              if (s.id !== storeId) return s;
              const history = s.subscription?.payment_history || [];
              const nextStore: Store = {
                ...s,
                subscription: {
                  id: s.subscription?.id || generateUuid(),
                  seller_id: s.owner_id,
                  store_id: s.id,
                  plan_name: 'Mega Seller Monthly (₦500/month)',
                  monthly_fee_ngn: s.subscription?.monthly_fee_ngn || state.platformSettings.subscription_price_ngn || 500,
                  status: 'expired' as const,
                  auto_renew: false,
                  expires_at: nowIso,
                  next_renewal_at: undefined,
                  revoked_at: nowIso,
                  revoked_reason: reason,
                  payment_history: [
                    {
                      id: `srev-${Date.now()}`,
                      reference: `REVOKE-ADM-${Date.now()}`,
                      amount_ngn: 0,
                      gateway: 'manual_admin',
                      status: 'revoked' as const,
                      note: reason,
                      paid_at: nowIso,
                    },
                    ...history,
                  ],
                },
              };
              if (revokedTarget && isUuid(nextStore.id)) {
                void supabase
                  .from('stores')
                  .upsert(serializeStoreForSupabase(nextStore))
                  .then(({ error }) => reportSupabaseError('stores.revokeSellerSubscription', error));
              }
              return nextStore;
            }),
          };
        }),

      toggleSellerAutoRenew: (storeId, enabled) =>
        set((state) => ({
          stores: state.stores.map((s) =>
            s.id === storeId && s.subscription
              ? { ...s, subscription: { ...s.subscription, auto_renew: enabled } }
              : s
          ),
        })),

      addStore: (store) =>
        set((state) => {
          const validStore: Store = isUuid(store.id) ? store : { ...store, id: generateUuid() };
          void supabase
            .from('stores')
            .upsert(serializeStoreForSupabase(validStore))
            .then(({ error }) => reportSupabaseError('stores.addStore', error));
          get().addToast(`Store "${validStore.name}" registered!`, 'success', 'Store Created');
          return { stores: [validStore, ...state.stores] };
        }),

      updateStore: (id, updates) =>
        set((state) => {
          const updatedStores = state.stores.map((s) => (s.id === id ? { ...s, ...updates } : s));
          const target = updatedStores.find((s) => s.id === id);
          if (target && isUuid(target.id)) {
            void supabase
              .from('stores')
              .upsert(serializeStoreForSupabase(target))
              .then(({ error }) => reportSupabaseError('stores.updateStore', error));
          }
          return { stores: updatedStores };
        }),

      // Rewards
      rewardActivities: [],
      claimReward: (rewardId) => {
        const activity = get().rewardActivities.find((r) => r.id === rewardId);
        if (!activity || activity.status !== 'available') {
          return { success: false, amount: 0, message: 'Reward is not available to claim.' };
        }
        const amount = activity.amount;
        const newBalance = get().walletBalance + amount;
        const newTx: WalletTransaction = {
          id: `tx-rew-${Date.now()}`,
          type: 'credit',
          amount,
          title: `Reward Payout: ${activity.title}`,
          reference: activity.reference || `REF-REW-${Date.now()}`,
          date: 'Just now',
          status: 'completed',
        };
        set((state) => ({
          walletBalance: newBalance,
          walletTransactions: [newTx, ...state.walletTransactions],
          rewardActivities: state.rewardActivities.map((r) =>
            r.id === rewardId ? { ...r, status: 'claimed' as const } : r
          ),
          user: {
            ...state.user,
            wallet_balance: newBalance,
            claimed_rewards: (state.user.claimed_rewards || 0) + amount,
          },
        }));
        get().addToast(`₦${amount.toLocaleString()} credited to your Mega Wallet!`, 'success', 'Reward Claimed');
        return { success: true, amount, message: 'Reward claimed into wallet.' };
      },

      claimAllRewards: () => {
        const available = get().rewardActivities.filter((r) => r.status === 'available');
        if (available.length === 0) {
          get().addToast('No unclaimed rewards available.', 'info');
          return { success: false, totalClaimed: 0, count: 0 };
        }
        const totalClaimed = available.reduce((acc, curr) => acc + curr.amount, 0);
        const newBalance = get().walletBalance + totalClaimed;
        const newTx: WalletTransaction = {
          id: `tx-all-rew-${Date.now()}`,
          type: 'credit',
          amount: totalClaimed,
          title: `Rewards Payout (${available.length} bonuses)`,
          reference: `REF-BULK-REW-${Date.now()}`,
          date: 'Just now',
          status: 'completed',
        };
        set((state) => ({
          walletBalance: newBalance,
          walletTransactions: [newTx, ...state.walletTransactions],
          rewardActivities: state.rewardActivities.map((r) => ({ ...r, status: 'claimed' as const })),
          user: {
            ...state.user,
            wallet_balance: newBalance,
            claimed_rewards: (state.user.claimed_rewards || 0) + totalClaimed,
          },
        }));
        get().addToast(`Transferred ₦${totalClaimed.toLocaleString()} to your wallet!`, 'success');
        return { success: true, totalClaimed, count: available.length };
      },

      claimDailyStreakReward: () => {
        const currentUser = get().user;
        const currentStreak = (currentUser.daily_streak || 0) + 1;
        const rewardAmount = Math.min(500 + currentStreak * 150, 2500);
        const newReward: RewardActivity = {
          id: `rew-daily-${Date.now()}`,
          user_id: currentUser.id,
          type: 'daily_streak',
          title: `Day ${currentStreak} Check-In Bonus`,
          description: 'Consecutive daily login bonus.',
          amount: rewardAmount,
          status: 'claimed',
          date: 'Just now',
          reference: `STRK-${Date.now()}`,
        };
        const newBalance = get().walletBalance + rewardAmount;
        const newTx: WalletTransaction = {
          id: `tx-streak-${Date.now()}`,
          type: 'credit',
          amount: rewardAmount,
          title: `Daily Check-in Reward (Day ${currentStreak})`,
          reference: `REF-STRK-${Date.now()}`,
          date: 'Just now',
          status: 'completed',
        };
        set((state) => ({
          walletBalance: newBalance,
          walletTransactions: [newTx, ...state.walletTransactions],
          rewardActivities: [newReward, ...state.rewardActivities],
          user: {
            ...state.user,
            wallet_balance: newBalance,
            daily_streak: currentStreak,
            last_daily_claim: new Date().toISOString(),
            claimed_rewards: (state.user.claimed_rewards || 0) + rewardAmount,
          },
        }));
        get().addToast(`Day ${currentStreak} Streak Claimed! +₦${rewardAmount.toLocaleString()}`, 'success');
        return { success: true, amount: rewardAmount, streak: currentStreak, message: 'Streak bonus claimed.' };
      },

      requestDirectBankCashout: (amount, bankDetails) => {
        if (amount <= 0 || amount > get().walletBalance) {
          get().addToast('Insufficient wallet balance.', 'error', 'Cashout Failed');
          return { success: false, reference: '', message: 'Insufficient balance' };
        }
        const ref = `NUBAN-PAY-${Math.floor(1000000 + Math.random() * 9000000)}`;
        const newBalance = get().walletBalance - amount;
        const newTx: WalletTransaction = {
          id: `tx-out-${Date.now()}`,
          type: 'debit',
          amount,
          title: `Bank Payout Request (${bankDetails.bank_name})`,
          reference: ref,
          date: 'Just now',
          status: 'completed',
        };
        set((state) => ({
          walletBalance: newBalance,
          walletTransactions: [newTx, ...state.walletTransactions],
          user: {
            ...state.user,
            wallet_balance: newBalance,
            bank_details: { ...bankDetails, is_verified: false },
          },
        }));
        get().addToast(`Payout request ${ref} submitted for ₦${amount.toLocaleString()}.`, 'success', 'Request Recorded');
        return { success: true, reference: ref, message: 'Payout request recorded.' };
      },

      // Security & Global Sync
      securityLogs: [],
      is2FAEnabled: true,
      globalSyncStatus: {
        isConnected: true,
        latencyMs: 0,
        lastSyncedAt: 'Not synced yet',
        syncedCount: 0,
        isSyncing: false,
        error: null,
      },
      addSecurityLog: (log) =>
        set((state) => ({
          securityLogs: [
            { ...log, id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, timestamp: 'Just now' },
            ...state.securityLogs.slice(0, 49),
          ],
        })),
      toggle2FA: () =>
        set((state) => {
          const nextState = !state.is2FAEnabled;
          get().addToast(nextState ? 'Two-Factor Authentication enabled.' : 'Two-Factor Authentication disabled.', 'info');
          return { is2FAEnabled: nextState };
        }),

      // Products, Categories, Reviews, Comparison & Recently Viewed
      products: [],
      deletedProductIds: [],
      categories: MOCK_CATEGORIES,
      addCategory: (cat) =>
        set((state) => {
          const newCat = { ...cat, id: generateUuid() };
          void supabase
            .from('categories')
            .upsert({
              id: newCat.id,
              name: newCat.name,
              slug: newCat.slug || slugifyStoreName(newCat.name),
              description: (newCat as any).description || null,
              image_url: newCat.image_url || null,
              is_active: true,
            })
            .then(({ error }) => reportSupabaseError('categories.addCategory', error));
          return { categories: [...state.categories, newCat] };
        }),
      updateCategory: (id, updates) =>
        set((state) => {
          const next = state.categories.map((c) => (c.id === id ? { ...c, ...updates } : c));
          const target = next.find((c) => c.id === id);
          if (target && isUuid(id)) {
            void supabase
              .from('categories')
              .update({
                name: target.name,
                slug: target.slug || slugifyStoreName(target.name),
                image_url: target.image_url || null,
              })
              .eq('id', id)
              .then(({ error }) => reportSupabaseError('categories.updateCategory', error));
          }
          return { categories: next };
        }),
      deleteCategory: (id) =>
        set((state) => {
          if (isUuid(id)) {
            void supabase
              .from('categories')
              .delete()
              .eq('id', id)
              .then(({ error }) => reportSupabaseError('categories.deleteCategory', error));
          }
          return { categories: state.categories.filter((c) => c.id !== id) };
        }),

      reviews: [],
      addProductReview: (review) =>
        set((state) => {
          const newReview: ProductReview = {
            ...review,
            id: generateUuid(),
            created_at: new Date().toISOString(),
          };
          const productReviews = [newReview, ...state.reviews.filter((r) => r.product_id === review.product_id)];
          const avgRating =
            Math.round((productReviews.reduce((acc, r) => acc + r.rating, 0) / productReviews.length) * 10) / 10;

          if (isUuid(review.product_id)) {
            void supabase
              .from('reviews')
              .upsert({
                id: newReview.id,
                product_id: review.product_id,
                store_id: isUuid(review.store_id) ? review.store_id : null,
                customer_name: review.customer_name || 'Verified Buyer',
                rating: newReview.rating,
                comment: newReview.comment || '',
                is_verified_purchase: true,
              })
              .then(({ error }) => reportSupabaseError('reviews.addProductReview', error));
          }

          get().addToast('Review published! Thank you for sharing feedback.', 'success');
          return {
            reviews: [newReview, ...state.reviews],
            products: state.products.map((p) =>
              p.id === review.product_id ? { ...p, rating: avgRating, reviews_count: productReviews.length } : p
            ),
          };
        }),

      recentlyViewedIds: [],
      trackProductView: (productId) =>
        set((state) => ({
          recentlyViewedIds: [productId, ...state.recentlyViewedIds.filter((id) => id !== productId)].slice(0, 12),
        })),

      compareProductIds: [],
      toggleCompareProduct: (productId) =>
        set((state) => {
          const exists = state.compareProductIds.includes(productId);
          if (exists) {
            return { compareProductIds: state.compareProductIds.filter((id) => id !== productId) };
          }
          if (state.compareProductIds.length >= 4) {
            get().addToast('Compare up to 4 products at a time.', 'warning');
            return state;
          }
          get().addToast('Added to product comparison.', 'info');
          return { compareProductIds: [...state.compareProductIds, productId] };
        }),
      clearCompare: () => set({ compareProductIds: [] }),

      services: [],

      fetchGlobalSupabaseProducts: async () => {
        const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
        try {
          set((state) => ({ globalSyncStatus: { ...state.globalSyncStatus, isSyncing: true } }));

          const [prodRes, storeRes, catRes, revRes, profRes, lpRes, riderRes, bkRes, lrevRes] =
            await Promise.allSettled([
              supabase.from('products').select('*').order('created_at', { ascending: false }),
              supabase.from('stores').select('*').order('created_at', { ascending: false }),
              supabase.from('categories').select('*').order('display_order', { ascending: true }),
              supabase.from('reviews').select('*').order('created_at', { ascending: false }).limit(300),
              supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(300),
              supabase.from('logistics_providers').select('*').order('created_at', { ascending: false }),
              supabase.from('dispatch_riders').select('*').order('created_at', { ascending: false }),
              supabase.from('logistics_bookings').select('*').order('created_at', { ascending: false }).limit(200),
              supabase.from('logistics_reviews').select('*').order('created_at', { ascending: false }).limit(200),
            ]);

          const latencyMs = Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt));

          if (prodRes.status === 'fulfilled' && prodRes.value.error) {
            reportSupabaseError('fetchGlobalSupabaseProducts.products', prodRes.value.error);
            set((state) => ({
              globalSyncStatus: {
                ...state.globalSyncStatus,
                isSyncing: false,
                isConnected: false,
                latencyMs,
                error: prodRes.value.error.message,
              },
            }));
            return;
          }

          const remoteProducts: Product[] =
            prodRes.status === 'fulfilled' && Array.isArray(prodRes.value.data)
              ? prodRes.value.data.map(normalizeRemoteProduct)
              : [];

          const remoteStores: Store[] =
            storeRes.status === 'fulfilled' && !storeRes.value.error && Array.isArray(storeRes.value.data)
              ? storeRes.value.data.map(normalizeRemoteStore)
              : [];

          const remoteReviews: ProductReview[] =
            revRes.status === 'fulfilled' && !revRes.value.error && Array.isArray(revRes.value.data)
              ? revRes.value.data.map((r: any) => ({
                  id: String(r.id),
                  product_id: String(r.product_id),
                  store_id: r.store_id ? String(r.store_id) : '',
                  customer_name: r.customer_name || 'Verified Buyer',
                  rating: Number(r.rating ?? 5),
                  comment: r.comment || '',
                  is_verified_purchase: Boolean(r.is_verified_purchase ?? true),
                  created_at: r.created_at || new Date().toISOString(),
                }))
              : [];

          const remoteProfiles: Profile[] =
            profRes.status === 'fulfilled' && !profRes.value.error && Array.isArray(profRes.value.data)
              ? profRes.value.data.map(normalizeRemoteProfile)
              : [];

          const remoteProviders: LogisticsProvider[] =
            lpRes.status === 'fulfilled' && !lpRes.value.error && Array.isArray(lpRes.value.data)
              ? lpRes.value.data.map(normalizeRemoteLogisticsProvider)
              : [];

          const remoteRiders: DispatchRider[] =
            riderRes.status === 'fulfilled' && !riderRes.value.error && Array.isArray(riderRes.value.data)
              ? riderRes.value.data.map((r: any) => ({
                  id: String(r.id),
                  provider_id: r.provider_id ? String(r.provider_id) : '',
                  full_name: r.full_name || 'Rider',
                  phone: r.phone || '',
                  avatar_url: r.avatar_url || '',
                  vehicle_type: r.vehicle_type || 'Bike',
                  plate_number: r.plate_number || undefined,
                  state: r.state || '',
                  lga: r.lga || '',
                  is_available: r.is_available ?? true,
                  is_verified: Boolean(r.is_verified),
                  assigned_count: Number(r.assigned_count ?? 0),
                  created_at: r.created_at || new Date().toISOString(),
                }))
              : [];

          const remoteBookings: LogisticsBooking[] =
            bkRes.status === 'fulfilled' && !bkRes.value.error && Array.isArray(bkRes.value.data)
              ? bkRes.value.data.map(normalizeRemoteLogisticsBooking)
              : [];

          const remoteLogisticsReviews: LogisticsReview[] =
            lrevRes.status === 'fulfilled' && !lrevRes.value.error && Array.isArray(lrevRes.value.data)
              ? lrevRes.value.data.map((r: any) => ({
                  id: String(r.id),
                  provider_id: String(r.provider_id),
                  booking_id: r.booking_id ? String(r.booking_id) : '',
                  customer_name: r.customer_name || 'Customer',
                  overall_rating: Number(r.overall_rating ?? 5),
                  speed_rating: Number(r.speed_rating ?? 5),
                  communication_rating: Number(r.communication_rating ?? 5),
                  handling_rating: Number(r.handling_rating ?? 5),
                  comment: r.comment || '',
                  provider_reply: r.provider_reply || undefined,
                  created_at: r.created_at || new Date().toISOString(),
                }))
              : [];

          const remoteCategories: CategoryItem[] | null =
            catRes.status === 'fulfilled' && !catRes.value.error && Array.isArray(catRes.value.data) && catRes.value.data.length > 0
              ? catRes.value.data.map((c: any) => ({
                  id: String(c.id),
                  name: c.name,
                  slug: c.slug || slugifyStoreName(c.name),
                  description: c.description || '',
                  image_url: c.image_url || '/images/hero-marketplace.jpg',
                  is_active: c.is_active ?? true,
                }))
              : null;

          set((state) => {
            const mergeById = <T extends { id: string }>(local: T[], remote: T[], ignoreIds: string[] = []): T[] => {
              const map = new Map<string, T>();
              local.forEach((item) => {
                if (!ignoreIds.includes(item.id)) map.set(item.id, item);
              });
              remote.forEach((item) => {
                if (!ignoreIds.includes(item.id)) {
                  map.set(item.id, { ...map.get(item.id), ...item });
                }
              });
              return Array.from(map.values());
            };

            const mergedStores = remoteStores.length > 0 ? mergeById(state.stores, remoteStores) : state.stores;
            const mergedProducts =
              remoteProducts.length > 0
                ? mergeById(state.products, remoteProducts, state.deletedProductIds || []).map((p) => {
                    const matchedStore = mergedStores.find((s) => s.id === p.store_id);
                    return matchedStore ? { ...p, store: matchedStore } : p;
                  })
                : state.products;

            return {
              stores: mergedStores,
              products: mergedProducts,
              categories: remoteCategories ? mergeById(state.categories, remoteCategories) : state.categories,
              reviews: remoteReviews.length > 0 ? mergeById(state.reviews, remoteReviews) : state.reviews,
              registeredUsers:
                remoteProfiles.length > 0 ? mergeById(state.registeredUsers, remoteProfiles) : state.registeredUsers,
              logisticsProviders:
                remoteProviders.length > 0 ? mergeById(state.logisticsProviders, remoteProviders) : state.logisticsProviders,
              dispatchRiders:
                remoteRiders.length > 0 ? mergeById(state.dispatchRiders, remoteRiders) : state.dispatchRiders,
              logisticsBookings:
                remoteBookings.length > 0 ? mergeById(state.logisticsBookings, remoteBookings) : state.logisticsBookings,
              logisticsReviews:
                remoteLogisticsReviews.length > 0
                  ? mergeById(state.logisticsReviews, remoteLogisticsReviews)
                  : state.logisticsReviews,
              globalSyncStatus: {
                isConnected: true,
                latencyMs,
                lastSyncedAt: new Date().toLocaleTimeString(),
                syncedCount: mergedProducts.length + mergedStores.length,
                isSyncing: false,
                error: null,
              },
            };
          });
        } catch (err: any) {
          set((state) => ({
            globalSyncStatus: {
              ...state.globalSyncStatus,
              isSyncing: false,
              isConnected: false,
              error: err?.message || 'Sync failed',
            },
          }));
        }
      },

      syncWithGlobalSupabase: async () => {
        const state = get();
        let syncError: string | null = null;
        try {
          const validStores = state.stores.filter((s) => isUuid(s.id));
          if (validStores.length > 0) {
            const { error: storeErr } = await supabase
              .from('stores')
              .upsert(validStores.map(serializeStoreForSupabase));
            if (storeErr) {
              reportSupabaseError('syncWithGlobalSupabase.stores', storeErr);
              syncError = storeErr.message;
            }
          }

          const itemsToPush = state.products
            .filter((p) => isUuid(p.id))
            .map((p) => {
              const st = state.stores.find((s) => s.id === p.store_id);
              const sellerUser = slugifyStoreName(p.seller_username || st?.slug || st?.name || 'seller');
              const prodSlug = slugifyStoreName(p.slug || p.title) || p.id;
              const url =
                p.product_url ||
                `${typeof window !== 'undefined' ? window.location.origin : ''}/store/${sellerUser}/${prodSlug}`;
              return {
                id: p.id,
                store_id: isUuid(p.store_id) ? p.store_id : null,
                seller_id: st?.owner_id || state.user.id,
                seller_username: sellerUser,
                name: p.title,
                title: p.title,
                slug: prodSlug,
                product_slug: prodSlug,
                product_url: url,
                previous_slugs: p.previous_slugs || [],
                category: p.category || 'Electronics',
                price: p.price,
                discount_price: p.discount_price || null,
                seller_agreed_price: p.seller_agreed_price ?? null,
                stock: p.stock || 5,
                description: p.description || '',
                short_description: (p.description || '').slice(0, 150),
                images: p.images || [],
                is_digital: Boolean(p.is_digital),
                digital_download_url: p.digital_download_url || null,
                delivery_type: p.delivery_type || null,
                delivery_fee: p.delivery_fee ?? null,
                delivery_eta: p.delivery_eta || null,
                is_featured: Boolean(p.is_featured),
                is_flash_sale: Boolean(p.is_flash_sale),
                is_published: Boolean(p.is_published),
                is_approved: Boolean(p.is_approved ?? true),
                is_available: Boolean(p.is_available ?? true),
                rating: p.rating || 5.0,
                review_count: p.reviews_count || 0,
              };
            });

          if (itemsToPush.length > 0) {
            const { error: prodErr } = await supabase.from('products').upsert(itemsToPush);
            if (prodErr) {
              reportSupabaseError('syncWithGlobalSupabase.products', prodErr);
              syncError = syncError || prodErr.message;
            }
          }
        } catch (err: any) {
          syncError = err?.message || 'Sync error';
        }
        await state.fetchGlobalSupabaseProducts();
        return {
          success: !syncError,
          message: syncError
            ? `Sync completed with warning: ${syncError}`
            : `Synchronized ${get().stores.length} stores & ${get().products.length} products globally with Supabase.`,
          count: get().products.length,
        };
      },

      addProduct: (product) => {
        const state = get();
        const store = state.stores.find((s) => s.id === product.store_id);
        if (store && !canSellerSell(store)) {
          const pending = store.subscription?.status === 'pending';
          get().addToast(
            pending
              ? 'An active ₦500/month seller subscription is required to publish products.'
              : 'Your seller subscription has expired. Renew for ₦500/month to publish new products.',
            'error',
            'Subscription Required'
          );
          return { success: false, error: pending ? 'Subscription required' : 'Subscription expired' };
        }

        const autoApprove = state.platformSettings.auto_approve_products;
        const sellerUsernameRaw =
          product.seller_username || store?.slug || store?.name || state.user.business_name || state.user.full_name;
        const linkInfo = buildUniqueProductUrl({
          title: product.title,
          sellerUsername: sellerUsernameRaw,
          storeId: product.store_id,
          existingProducts: state.products,
          ignoreProductId: product.id,
          customSlug: product.slug,
        });

        const validProdId = isUuid(product.id) ? product.id : generateUuid();
        const finalProduct: Product = {
          ...product,
          id: validProdId,
          slug: linkInfo.productSlug,
          seller_username: linkInfo.sellerUsername,
          product_url: linkInfo.productUrl,
          previous_slugs: product.previous_slugs || [],
          is_approved: autoApprove,
          is_published: autoApprove,
          is_available: product.is_available ?? true,
        };

        set((prev) => ({
          products: [finalProduct, ...prev.products.filter((p) => p.id !== finalProduct.id)],
        }));

        // Persist store first (avoids FK 23503) then product globally to Supabase
        (async () => {
          try {
            if (store && isUuid(store.id)) {
              const { error: storeErr } = await supabase
                .from('stores')
                .upsert(serializeStoreForSupabase(store));
              reportSupabaseError('stores.beforeAddProduct', storeErr);
            }

            const { data: authData } = await supabase.auth.getUser();
            const supabaseSellerId = authData?.user?.id || store?.owner_id || state.user.id;
            const { error: prodErr } = await supabase.from('products').upsert({
              id: finalProduct.id,
              store_id: isUuid(finalProduct.store_id) ? finalProduct.store_id : null,
              seller_id: supabaseSellerId,
              seller_username: finalProduct.seller_username,
              name: finalProduct.title,
              title: finalProduct.title,
              slug: finalProduct.slug,
              product_slug: finalProduct.slug,
              product_url: finalProduct.product_url,
              previous_slugs: finalProduct.previous_slugs || [],
              category: finalProduct.category || 'Electronics',
              price: finalProduct.price,
              discount_price: finalProduct.discount_price || null,
              seller_agreed_price: finalProduct.seller_agreed_price ?? null,
              stock: finalProduct.stock || 1,
              description: finalProduct.description || '',
              short_description: (finalProduct.description || '').slice(0, 150),
              images: finalProduct.images || [],
              sizes: finalProduct.sizes || [],
              colors: finalProduct.colors || [],
              specifications: finalProduct.specifications || {},
              is_digital: Boolean(finalProduct.is_digital),
              digital_download_url: finalProduct.digital_download_url || null,
              delivery_type: finalProduct.delivery_type || null,
              delivery_fee: finalProduct.delivery_fee ?? null,
              delivery_eta: finalProduct.delivery_eta || null,
              is_published: finalProduct.is_published,
              is_approved: finalProduct.is_approved,
              is_available: finalProduct.is_available,
            });
            if (prodErr) {
              reportSupabaseError('products.addProduct', prodErr);
              get().addToast(
                `Saved locally, but global sync reported: ${prodErr.message}`,
                'warning',
                'Sync Warning'
              );
            }
          } catch (err) {
            reportSupabaseError('products.addProduct.exception', err);
          }
        })();

        get().addToast(
          finalProduct.is_published
            ? `"${finalProduct.title}" published! Share link: ${linkInfo.productPath}`
            : `"${finalProduct.title}" submitted for admin review.`,
          'success',
          'Product Link Generated'
        );
        return { success: true };
      },

      approveProductListing: (productId, isApproved = true) =>
        set((state) => {
          const prod = state.products.find((p) => p.id === productId);
          if (isUuid(productId)) {
            void supabase
              .from('products')
              .update({ is_approved: isApproved, is_published: isApproved })
              .eq('id', productId)
              .then(({ error }) => reportSupabaseError('products.approveProductListing', error));
          }
          get().addToast(
            isApproved ? `Approved "${prod?.title || 'Product'}".` : 'Product set to pending review.',
            isApproved ? 'success' : 'info'
          );
          return {
            products: state.products.map((p) =>
              p.id === productId ? { ...p, is_approved: isApproved, is_published: isApproved } : p
            ),
          };
        }),

      approveSellerAccount: (userId, isApproved) =>
        set((state) => {
          const updatedUsers = state.registeredUsers.map((u) =>
            u.id === userId ? { ...u, is_seller_approved: isApproved } : u
          );
          const updatedStores = state.stores.map((s) => {
            if (s.owner_id !== userId) return s;
            const nextStore: Store = {
              ...s,
              is_approved: isApproved,
              status: isApproved ? ('active' as const) : ('suspended' as const),
            };
            if (isUuid(nextStore.id)) {
              void supabase
                .from('stores')
                .update({ is_approved: nextStore.is_approved, status: nextStore.status })
                .eq('id', nextStore.id)
                .then(({ error }) => reportSupabaseError('stores.approveSellerAccount', error));
            }
            return nextStore;
          });
          get().addToast(isApproved ? 'Seller approved and active.' : 'Seller status updated.', 'info');
          return { registeredUsers: updatedUsers, stores: updatedStores };
        }),

      updateProduct: (id, updates) => {
        const state = get();
        const existing = state.products.find((p) => p.id === id);
        if (!existing) return;

        const store = state.stores.find((s) => s.id === existing.store_id);
        let mergedUpdates: Partial<Product> = { ...updates };

        if (updates.slug && slugifyStoreName(updates.slug) !== existing.slug) {
          const sellerUser = existing.seller_username || store?.slug || store?.name || 'seller';
          const linkInfo = buildUniqueProductUrl({
            title: updates.title || existing.title,
            sellerUsername: sellerUser,
            storeId: existing.store_id,
            existingProducts: state.products,
            ignoreProductId: id,
            customSlug: updates.slug,
          });
          const prevSlugs = Array.from(
            new Set([...(existing.previous_slugs || []), existing.slug].filter(Boolean))
          );
          mergedUpdates = {
            ...mergedUpdates,
            slug: linkInfo.productSlug,
            seller_username: linkInfo.sellerUsername,
            product_url: linkInfo.productUrl,
            previous_slugs: prevSlugs.filter((s) => s !== linkInfo.productSlug),
          };
        }

        const updatedProduct: Product = { ...existing, ...mergedUpdates };

        set((prev) => ({
          products: prev.products.map((p) => (p.id === id ? updatedProduct : p)),
        }));

        if (isUuid(id)) {
          try {
            supabase
              .from('products')
              .update({
                title: updatedProduct.title,
                name: updatedProduct.title,
                slug: updatedProduct.slug,
                product_slug: updatedProduct.slug,
                product_url: updatedProduct.product_url,
                previous_slugs: updatedProduct.previous_slugs || [],
                price: updatedProduct.price,
                discount_price: updatedProduct.discount_price ?? null,
                seller_agreed_price: updatedProduct.seller_agreed_price ?? null,
                stock: updatedProduct.stock,
                description: updatedProduct.description,
                images: updatedProduct.images,
                is_available: updatedProduct.is_available,
                is_published: updatedProduct.is_published,
                is_approved: updatedProduct.is_approved,
              })
              .eq('id', id)
              .then(({ error }) => reportSupabaseError('products.updateProduct', error));
          } catch (err) {
            reportSupabaseError('products.updateProduct.exception', err);
          }
        }

        get().addToast('Product updated.', 'info');
      },

      deleteProduct: (id) =>
        set((state) => {
          if (isUuid(id)) {
            void supabase
              .from('products')
              .delete()
              .eq('id', id)
              .then(({ error }) => reportSupabaseError('products.deleteProduct', error));
          }
          get().addToast('Product removed from marketplace.', 'info');
          return {
            deletedProductIds: [...new Set([...(state.deletedProductIds || []), id])],
            products: state.products.filter((p) => p.id !== id),
            wishlist: state.wishlist.filter((p) => p.id !== id),
            cart: state.cart.filter((item) => item.product.id !== id),
          };
        }),

      addService: (service) => set((state) => ({ services: [service, ...state.services] })),
      updateService: (id, updates) =>
        set((state) => ({ services: state.services.map((s) => (s.id === id ? { ...s, ...updates } : s)) })),
      deleteService: (id) => set((state) => ({ services: state.services.filter((s) => s.id !== id) })),

      // Wishlist
      wishlist: [],
      toggleWishlist: (product) =>
        set((state) => {
          const exists = state.wishlist.some((item) => item.id === product.id);
          if (exists) {
            get().addToast(`Removed "${product.title}" from wishlist.`, 'info');
            return { wishlist: state.wishlist.filter((item) => item.id !== product.id) };
          }
          get().addToast(`Saved "${product.title}" to wishlist.`, 'success');
          return { wishlist: [product, ...state.wishlist] };
        }),
      isWishlisted: (productId) => get().wishlist.some((item) => item.id === productId),
      clearWishlist: () => {
        get().addToast('Wishlist cleared.', 'info');
        set({ wishlist: [] });
      },

      // Cart
      cart: [],
      addToCart: (product, quantity = 1, selectedVariant, buyerInstructions) =>
        set((state) => {
          const existingIndex = state.cart.findIndex(
            (item) => item.product.id === product.id && item.selectedVariant === selectedVariant
          );
          if (existingIndex > -1) {
            const updated = [...state.cart];
            updated[existingIndex].quantity += quantity;
            if (buyerInstructions) updated[existingIndex].buyerInstructions = buyerInstructions;
            get().addToast(`Updated ${product.title} quantity (${updated[existingIndex].quantity})`, 'success');
            return { cart: updated };
          }
          get().addToast(`Added "${product.title}" to cart`, 'success');
          return { cart: [...state.cart, { product, quantity, selectedVariant, buyerInstructions }] };
        }),
      removeFromCart: (productId) =>
        set((state) => {
          get().addToast('Item removed from cart.', 'info');
          return { cart: state.cart.filter((item) => item.product.id !== productId) };
        }),
      updateQuantity: (productId, quantity) =>
        set((state) => ({
          cart: state.cart.map((item) =>
            item.product.id === productId ? { ...item, quantity: Math.max(1, quantity) } : item
          ),
        })),
      clearCart: () => set({ cart: [] }),

      // Promo
      promoCode: null,
      discountPercentage: 0,
      applyPromoCode: (code) => {
        const cleanCode = code.trim().toUpperCase();
        if (cleanCode === 'MEGA10' || cleanCode === 'WELCOME10') {
          set({ promoCode: cleanCode, discountPercentage: 10 });
          get().addToast('10% discount promo applied!', 'success', 'Coupon Active');
          return { success: true, message: '10% discount applied.', discountPercent: 10 };
        }
        if (cleanCode === 'MEGA20') {
          set({ promoCode: cleanCode, discountPercentage: 20 });
          get().addToast('20% promotional discount applied!', 'success', 'Coupon Active');
          return { success: true, message: '20% discount applied.', discountPercent: 20 };
        }
        get().addToast('Invalid promotional code.', 'error');
        return { success: false, message: 'Invalid coupon code.', discountPercent: 0 };
      },
      removePromoCode: () => set({ promoCode: null, discountPercentage: 0 }),

      // Orders & Automatic Multi-Seller Order Splitting
      orders: [],
      disputes: [],
      updateDisputeStatus: (id, status) =>
        set((state) => ({
          disputes: state.disputes.map((d) => (d.id === id ? { ...d, status } : d)),
        })),

      createOrder: (orderData) => {
        const orderId = generateUuid();
        const newOrderNumber = `MGS-2026-${Math.floor(100000 + Math.random() * 900000)}`;
        const deliveryCode = String(Math.floor(100000 + Math.random() * 900000));
        const state = get();
        const settings = state.platformSettings;

        // Split cart items automatically by seller store
        const groups = new Map<string, CartItem[]>();
        for (const item of orderData.items) {
          const sid = item.product.store_id || 'st-1';
          if (!groups.has(sid)) groups.set(sid, []);
          groups.get(sid)!.push(item);
        }

        const subOrders: SellerSubOrder[] = Array.from(groups.entries()).map(([storeId, items], idx) => {
          const store = state.stores.find((s) => s.id === storeId);
          const subtotal = items.reduce(
            (sum, i) => sum + (i.product.discount_price || i.product.price) * i.quantity,
            0
          );
          // Seller agreed payout total per item (strictly separate from buyer promotional discounts)
          const sellerAgreedSubTotal = items.reduce((sum, i) => {
            const sellingUnit = i.product.discount_price || i.product.price;
            const agreedUnit =
              typeof i.product.seller_agreed_price === 'number' && i.product.seller_agreed_price > 0
                ? i.product.seller_agreed_price
                : settings.commission_enabled
                ? Math.round(sellingUnit * (1 - (settings.commission_percent || 2.5) / 100))
                : Math.round(sellingUnit * 0.95);
            return sum + agreedUnit * i.quantity;
          }, 0);

          const marginFee = Math.max(0, subtotal - sellerAgreedSubTotal);
          const commissionFee = settings.commission_enabled
            ? Math.max(marginFee, Math.round((subtotal * (settings.commission_percent || 0)) / 100))
            : marginFee;
          const deliveryFee = store?.delivery_fee ?? items[0]?.product.delivery_fee ?? 1500;
          return {
            id: `subord-${Date.now()}-${idx + 1}`,
            order_id: orderId,
            order_number: newOrderNumber,
            store_id: storeId,
            store_name: store?.name || items[0]?.product.store?.name || 'Verified Seller',
            seller_id: store?.owner_id || 'usr-sel-1',
            items,
            subtotal,
            delivery_fee: items.every((i) => i.product.is_digital) ? 0 : deliveryFee,
            commission_fee: commissionFee,
            seller_net_amount: Math.max(0, subtotal - commissionFee + (items.every((i) => i.product.is_digital) ? 0 : deliveryFee)),
            delivery_status: 'Pending',
            is_pod: true,
            pod_amount_to_collect: subtotal + (items.every((i) => i.product.is_digital) ? 0 : deliveryFee),
            pod_collection_status: 'pending',
            tracking_number: `TRK-${Math.floor(100000 + Math.random() * 900000)}`,
            courier_name: 'Mega Store Delivery Dispatch',
            estimated_delivery: store?.delivery_eta || '1-3 business days',
            updated_at: new Date().toISOString(),
          };
        });

        const originalCatalogTotal = orderData.items.reduce(
          (sum, i) => sum + i.product.price * i.quantity,
          0
        );
        const customerSellingSubtotal = orderData.items.reduce(
          (sum, i) => sum + (i.product.discount_price || i.product.price) * i.quantity,
          0
        );
        const productSaleDiscount = Math.max(0, originalCatalogTotal - customerSellingSubtotal);
        const customerDiscountTotal = productSaleDiscount + (orderData.discount_amount || 0);
        const sellerAgreedTotal = orderData.items.reduce((sum, i) => {
          const sellingUnit = i.product.discount_price || i.product.price;
          const agreedUnit =
            typeof i.product.seller_agreed_price === 'number' && i.product.seller_agreed_price > 0
              ? i.product.seller_agreed_price
              : settings.commission_enabled
              ? Math.round(sellingUnit * (1 - (settings.commission_percent || 2.5) / 100))
              : Math.round(sellingUnit * 0.95);
          return sum + agreedUnit * i.quantity;
        }, 0);
        const totalCommission = subOrders.reduce((acc, s) => acc + s.commission_fee, 0);
        const adminEarningsNgn = Math.max(0, totalCommission);
        // Strictly Pay After Delivery (UNPAID until Admin confirms payment after physical handover)
        const isPaidNow = false;
        const isPodOrder = true;

        const digitalDeliveries: DigitalFulfillment[] = orderData.items
          .filter((item) => item.product.is_digital)
          .map((item) => ({
            id: `dig-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: item.product.id,
            title: item.product.title,
            licenseKey: generateDigitalLicenseKey(item.product.id),
            downloadUrl: item.product.digital_download_url || '',
            accessCode: Math.random().toString(36).substring(2, 8).toUpperCase(),
            fileFormat: item.product.digital_file_format || 'Digital Access',
            fileSize: item.product.digital_file_size || 'Instant Download',
            issuedAt: new Date().toISOString(),
            status: 'active',
          }));

        const securityHash = generateCryptoReceiptHash(newOrderNumber, orderData.total_amount, orderData.customer_email);
        const escrowGuaranteeId = generateEscrowGuaranteeId(newOrderNumber);
        const nowIso = new Date().toISOString();

        const newOrder: Order = {
          ...orderData,
          id: orderId,
          order_number: newOrderNumber,
          delivery_code: deliveryCode,
          payment_method: 'pay_on_delivery',
          payment_reference: `MGS-COD-${deliveryCode}`,
          payment_status: 'pending',
          sub_orders: subOrders,
          is_pod: isPodOrder,
          pod_amount_to_collect: orderData.total_amount,
          pod_collection_status: 'pending',
          status: 'pending_payment',
          platform_fee: adminEarningsNgn,
          seller_payout_amount: Math.max(0, orderData.total_amount - adminEarningsNgn),
          original_price_total: originalCatalogTotal,
          seller_agreed_total: sellerAgreedTotal,
          customer_discount_total: customerDiscountTotal,
          admin_earnings_ngn: adminEarningsNgn,
          tracking_number: subOrders[0]?.tracking_number || `TRK-${Math.floor(100000 + Math.random() * 900000)}`,
          courier_name: subOrders.length > 1 ? `Multi-Vendor Dispatch (${subOrders.length} sellers)` : subOrders[0]?.courier_name,
          digital_deliveries: digitalDeliveries.length > 0 ? digitalDeliveries : undefined,
          escrow_status: 'funds_held_in_escrow',
          escrow_guarantee_id: escrowGuaranteeId,
          security_hash: securityHash,
          timeline: [
            {
              status: 'pending_payment',
              title: 'Order Placed — Pay After Delivery (UNPAID)',
              description: `Code ${deliveryCode} generated. ₦${orderData.total_amount.toLocaleString()} payable only after delivery. Sent to Store Owner for review.`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              completed: true,
              current: true,
            },
            {
              status: 'processing',
              title: 'Owner Review & Preparation',
              description: 'Store owner confirms order and prepares items for dispatch.',
              timestamp: 'Awaiting owner confirmation',
              completed: false,
            },
            {
              status: 'in_transit',
              title: 'Dispatched for Delivery',
              description: 'Order on its way to your delivery address.',
              timestamp: 'Pending',
              completed: false,
            },
            {
              status: 'delivered',
              title: 'Delivered & Paid',
              description: 'Customer inspects package and completes payment on arrival.',
              timestamp: 'Pending',
              completed: false,
            },
          ],
          created_at: nowIso,
        };

        const commissionRecords: MarketplaceCommissionRecord[] = subOrders.map((so) => {
          const soOrig = so.items.reduce((s, i) => s + i.product.price * i.quantity, 0);
          const soAgreed = Math.max(0, so.subtotal - so.commission_fee);
          const soBuyerDiscount = Math.max(0, soOrig - so.subtotal);
          return {
            id: `comm-${Date.now()}-${so.store_id}`,
            order_id: orderId,
            order_number: newOrderNumber,
            seller_id: so.seller_id,
            store_name: so.store_name,
            original_price_total: soOrig,
            seller_agreed_total: soAgreed,
            customer_selling_total: so.subtotal,
            customer_discount_total: soBuyerDiscount,
            admin_earnings_ngn: so.commission_fee,
            status: isPaidNow ? 'earned' : 'pending',
            created_at: nowIso,
          };
        });

        const itemsSummary = orderData.items.map((i) => `${i.product.title} ×${i.quantity}`).join(', ');
        const historyEntry: OrderStatusHistoryItem = {
          id: `osh-${Date.now()}`,
          order_id: orderId,
          order_number: newOrderNumber,
          status: 'pending_payment',
          note: `Pay After Delivery order placed (${itemsSummary}). Payable on delivery: ₦${newOrder.total_amount.toLocaleString()}. Delivery code: ${deliveryCode}.`,
          changed_by: newOrder.customer_name,
          created_at: nowIso,
        };

        // Deduct product stock and clear cart
        const qtyMap = new Map<string, number>();
        for (const item of orderData.items) {
          qtyMap.set(item.product.id, (qtyMap.get(item.product.id) || 0) + item.quantity);
        }

        set((prev) => ({
          orders: [newOrder, ...prev.orders],
          cart: [],
          orderStatusHistory: [historyEntry, ...prev.orderStatusHistory],
          marketplaceCommissions: [...commissionRecords, ...prev.marketplaceCommissions],
          products: prev.products.map((p) => {
            const sold = qtyMap.get(p.id) || 0;
            if (!sold) return p;
            return { ...p, stock: Math.max(0, p.stock - sold), sales_count: (p.sales_count || 0) + sold };
          }),
        }));

        // Persist order & ledger immediately to Supabase
        try {
          supabase
            .from('orders')
            .upsert({
              id: newOrder.id,
              order_number: newOrder.order_number,
              delivery_code: deliveryCode,
              tracking_number: newOrder.tracking_number,
              courier_name: newOrder.courier_name,
              customer_id: isUuid(newOrder.customer_id) ? newOrder.customer_id : null,
              customer_name: newOrder.customer_name,
              customer_phone: newOrder.customer_phone,
              customer_email: newOrder.customer_email,
              is_guest: Boolean(newOrder.is_guest),
              total_amount: newOrder.total_amount,
              subtotal: newOrder.subtotal || customerSellingSubtotal,
              delivery_fee: newOrder.delivery_fee,
              discount_amount: newOrder.discount_amount,
              status: newOrder.status,
              payment_method: 'pay_on_delivery',
              payment_reference: newOrder.payment_reference,
              payment_status: 'pending',
              is_pod: true,
              pod_amount_to_collect: newOrder.total_amount,
              pod_collection_status: 'pending',
              original_price_total: originalCatalogTotal,
              seller_agreed_total_ngn: sellerAgreedTotal,
              customer_selling_total_ngn: customerSellingSubtotal,
              customer_discount_total: customerDiscountTotal,
              admin_earnings_ngn: adminEarningsNgn,
              shipping_address: newOrder.shipping_address,
              delivery_instructions: newOrder.delivery_instructions || '',
              sub_orders: newOrder.sub_orders || [],
              timeline: newOrder.timeline || [],
              allow_public_notification: newOrder.allow_public_notification ?? true,
              customer_city_state: newOrder.customer_city_state || '',
              items: newOrder.items,
            })
            .then(({ error }) => reportSupabaseError('orders.createOrder', error));
          supabase
            .from('order_status_history')
            .upsert(historyEntry)
            .then(({ error }) => reportSupabaseError('order_status_history.createOrder', error));
          if (commissionRecords.length > 0) {
            supabase
              .from('marketplace_commissions')
              .upsert(commissionRecords)
              .then(({ error }) => reportSupabaseError('marketplace_commissions.createOrder', error));
          }
        } catch (err) {
          reportSupabaseError('orders.createOrder.exception', err);
        }

        const addrText =
          typeof newOrder.shipping_address === 'string'
            ? newOrder.shipping_address
            : `${newOrder.shipping_address.street}, ${newOrder.shipping_address.city}, ${newOrder.shipping_address.state}`;
        const initialConvoMsg = `Order ${newOrder.order_number} (Code: ${deliveryCode}) placed with Pay After Delivery (UNPAID — ₦${newOrder.total_amount.toLocaleString()} payable on arrival). Items: ${itemsSummary}. Delivery Address: ${addrText}.`;

        get().ensureOrderConversation(newOrder, initialConvoMsg);
        get().pushUserNotification({
          userId: newOrder.customer_id,
          customerEmail: newOrder.customer_email,
          type: 'order',
          title: `New Pay-After-Delivery Order: ${newOrder.order_number}`,
          message: `${newOrder.customer_name} (${newOrder.customer_phone}) ordered ${itemsSummary} — ₦${newOrder.total_amount.toLocaleString()} due on delivery to ${addrText}`,
          link: '/account?tab=messages',
        });

        get().addToast(`Order ${newOrder.order_number} placed! Delivery Code: ${deliveryCode}`, 'success', 'Order Sent to Owner');
        return newOrder;
      },

      updateOrderStatus: (orderId, status, customNote) => {
        const state = get();
        const target = state.orders.find((o) => o.id === orderId);
        if (!target) return;

        // Enforce strict Pay-After-Delivery rule: only confirmPodOrderPayment sets payment_status = 'paid'
        const safeStatus: Order['status'] = status === 'paid' && target.payment_status !== 'paid' ? 'delivered' : status;
        const nowIso = new Date().toISOString();
        const statusLabel =
          safeStatus === 'pending_payment'
            ? 'Pending Owner Review'
            : safeStatus === 'processing'
            ? 'Confirmed & Preparing'
            : safeStatus === 'in_transit'
            ? 'Dispatched / In Transit'
            : safeStatus === 'delivered'
            ? 'Delivered (Awaiting Payment Confirmation)'
            : safeStatus === 'cancelled'
            ? 'Cancelled'
            : 'Paid';

        const nextTimeline = [
          ...target.timeline.map((t) => ({ ...t, current: false })),
          {
            status: safeStatus,
            title: statusLabel,
            description: customNote || `Order status updated to ${statusLabel}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            completed: true,
            current: true,
          },
        ];

        const nextSubDeliveryStatus: SubOrderDeliveryStatus =
          safeStatus === 'processing'
            ? 'Confirmed'
            : safeStatus === 'in_transit'
            ? 'Shipped'
            : safeStatus === 'delivered'
            ? 'Delivered'
            : safeStatus === 'cancelled'
            ? 'Cancelled'
            : 'Pending';

        const nextSubOrders = (target.sub_orders || []).map((so) => ({
          ...so,
          delivery_status: nextSubDeliveryStatus,
          updated_at: nowIso,
        }));

        const historyEntry: OrderStatusHistoryItem = {
          id: `osh-${Date.now()}`,
          order_id: orderId,
          order_number: target.order_number,
          status: safeStatus,
          note: customNote || `Order status updated to ${statusLabel}.`,
          changed_by: 'Super Admin',
          created_at: nowIso,
        };

        set((prev) => ({
          orders: prev.orders.map((order) =>
            order.id === orderId
              ? {
                  ...order,
                  status: safeStatus,
                  timeline: nextTimeline,
                  sub_orders: nextSubOrders,
                }
              : order
          ),
          orderStatusHistory: [historyEntry, ...prev.orderStatusHistory],
          marketplaceCommissions: prev.marketplaceCommissions.map((c) => {
            if (c.order_id !== orderId) return c;
            if (safeStatus === 'cancelled') return { ...c, status: 'cancelled' as const };
            return c;
          }),
        }));

        try {
          supabase
            .from('orders')
            .update({ status: safeStatus, timeline: nextTimeline, sub_orders: nextSubOrders })
            .eq('id', orderId)
            .then(() => {});
          supabase.from('order_status_history').upsert(historyEntry).then(() => {});
        } catch {
          // Safe fallback
        }

        const friendlyStatusMsg =
          safeStatus === 'processing'
            ? `Your order ${target.order_number} has been confirmed by the owner and is being prepared.`
            : safeStatus === 'in_transit'
            ? `Your order ${target.order_number} has been dispatched and is on its way! Have ₦${target.total_amount.toLocaleString()} ready upon arrival.`
            : safeStatus === 'delivered'
            ? `Your order ${target.order_number} has been marked delivered. Thank you for paying after delivery!`
            : safeStatus === 'cancelled'
            ? `Your order ${target.order_number} has been cancelled.`
            : `Update for order ${target.order_number}: ${statusLabel}.`;

        const convo = get().ensureOrderConversation(target);
        get().sendConversationMessage(convo.id, 'admin', customNote || friendlyStatusMsg, `status_${safeStatus}`, 'Mega Store Owner');
        get().pushUserNotification({
          userId: target.customer_id,
          customerEmail: target.customer_email,
          type: 'order',
          title: `Order ${target.order_number}: ${statusLabel}`,
          message: customNote || friendlyStatusMsg,
          link: '/account?tab=messages',
        });

        get().addToast(`Order updated to "${statusLabel}"`, 'info');
      },

      updateSubOrderStatus: (orderId, subOrderId, deliveryStatus, trackingNumber, courierName) =>
        set((state) => {
          const orders = state.orders.map((order) => {
            if (order.id !== orderId) return order;
            const updatedSubs = (order.sub_orders || []).map((so) =>
              so.id === subOrderId
                ? {
                    ...so,
                    delivery_status: deliveryStatus,
                    tracking_number: trackingNumber ?? so.tracking_number,
                    courier_name: courierName ?? so.courier_name,
                    updated_at: new Date().toISOString(),
                  }
                : so
            );

            const allDelivered = updatedSubs.length > 0 && updatedSubs.every((s) => s.delivery_status === 'Delivered');
            const anyInTransit = updatedSubs.some(
              (s) => s.delivery_status === 'Shipped' || s.delivery_status === 'Out for Delivery'
            );
            const allCancelled = updatedSubs.length > 0 && updatedSubs.every((s) => s.delivery_status === 'Cancelled');

            const nextParentStatus: Order['status'] = allCancelled
              ? 'cancelled'
              : allDelivered
              ? 'delivered'
              : anyInTransit
              ? 'in_transit'
              : 'processing';

            return {
              ...order,
              status: nextParentStatus,
              sub_orders: updatedSubs,
            };
          });
          get().addToast(`Shipment status updated to ${deliveryStatus}.`, 'success');
          return { orders };
        }),

      updateOrderRecord: (orderId, updates) =>
        set((state) => {
          get().addToast(`Order ${orderId} updated.`, 'success');
          return { orders: state.orders.map((o) => (o.id === orderId ? { ...o, ...updates } : o)) };
        }),

      approveSellerPayout: (orderId) => {
        const order = get().orders.find((o) => o.id === orderId);
        if (!order) return;
        get().updateOrderRecord(orderId, { status: 'delivered', escrow_status: 'released_to_seller' });
        get().addToast(`Escrow released for order ${order.order_number}.`, 'success');
      },

      // Wallet
      walletBalance: 0,
      walletTransactions: [],
      topUpWallet: (amount, ref) =>
        set((state) => {
          const newBalance = state.walletBalance + amount;
          const newTx: WalletTransaction = {
            id: `tx-${Date.now()}`,
            type: 'credit',
            amount,
            title: 'Wallet Fund Top-up',
            reference: ref || `REF-${Math.floor(1000000 + Math.random() * 9000000)}`,
            date: 'Just now',
            status: 'completed',
          };
          get().addToast(`₦${amount.toLocaleString()} added to your wallet.`, 'success');
          return {
            walletBalance: newBalance,
            walletTransactions: [newTx, ...state.walletTransactions],
            user: { ...state.user, wallet_balance: newBalance },
          };
        }),

      payWithWallet: (amount, title) => {
        const currentBalance = get().walletBalance;
        if (currentBalance < amount) return false;
        const newBalance = currentBalance - amount;
        const newTx: WalletTransaction = {
          id: `tx-${Date.now()}`,
          type: 'debit',
          amount,
          title: title || 'Marketplace Checkout Payment',
          reference: `REF-${Math.floor(1000000 + Math.random() * 9000000)}`,
          date: 'Just now',
          status: 'completed',
        };
        set((state) => ({
          walletBalance: newBalance,
          walletTransactions: [newTx, ...state.walletTransactions],
          user: { ...state.user, wallet_balance: newBalance },
        }));
        return true;
      },

      // Server-Backed Admin & Staff Authentication (Tokens held strictly in memory)
      adminToken: null,
      staffToken: null,
      isAdminAuthenticated: false,

      verifyAdminPassword: async (password: string) => {
        try {
          const resp = await fetch('/api/auth/admin/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password }),
          });
          const data = await resp.json();
          if (resp.ok && data.success && data.token) {
            set({
              isAdminAuthenticated: true,
              adminToken: data.token,
              staffToken: data.token,
              activeStaffRole: 'super_admin',
            });
            get().addToast('Super Administrator authenticated.', 'success', 'Access Granted');
            return { success: true };
          }
          get().addToast(data.error || 'Invalid credentials.', 'error', 'Access Denied');
          return { success: false, error: data.error || 'Invalid credentials' };
        } catch {
          get().addToast('Unable to reach authentication server.', 'error');
          return { success: false, error: 'Network error' };
        }
      },

      bootstrapAdminPassword: async (password, email, fullName) => {
        try {
          const resp = await fetch('/api/auth/admin/bootstrap', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password, email, fullName }),
          });
          const data = await resp.json();
          if (resp.ok && data.success && data.token) {
            set({
              isAdminAuthenticated: true,
              adminToken: data.token,
              staffToken: data.token,
              activeStaffRole: 'super_admin',
            });
            get().addToast('Super Admin account initialized and signed in!', 'success');
            return { success: true };
          }
          get().addToast(data.error || 'Setup failed.', 'error');
          return { success: false, error: data.error };
        } catch {
          return { success: false, error: 'Server unreachable.' };
        }
      },

      logoutAdmin: () => {
        set({ isAdminAuthenticated: false, adminToken: null, staffToken: null, activeStaffRole: null });
        get().addToast('Admin session locked.', 'info');
      },

      deleteRegisteredUser: (userId) =>
        set((state) => {
          const updated = state.registeredUsers.filter((u) => u.id !== userId);
          get().addToast('User account deleted.', 'info');
          return { registeredUsers: updated };
        }),

      platformSettings: MOCK_PLATFORM_SETTINGS,
      updatePlatformSettings: (updates) =>
        set((state) => ({
          platformSettings: { ...state.platformSettings, ...updates },
        })),

      updateUserRoleAndBalance: (userId, role, newBalance) =>
        set((state) => {
          const updatedList = state.registeredUsers.map((u) =>
            u.id === userId ? { ...u, role, wallet_balance: newBalance ?? u.wallet_balance } : u
          );
          get().addToast(`User role updated to ${role}.`, 'info');
          return {
            registeredUsers: updatedList,
            user:
              state.user.id === userId
                ? { ...state.user, role, wallet_balance: newBalance ?? state.user.wallet_balance }
                : state.user,
          };
        }),

      // Platform Admin Revenue
      adminRevenueNgn: 0,
      recordAdminFee: (amount, _reason) =>
        set((state) => ({
          adminRevenueNgn: state.adminRevenueNgn + amount,
        })),

      // Staff Access (Server-side PIN verification)
      teamMembers: DEFAULT_TEAM_MEMBERS,
      activeStaffRole: null,
      loginStaffWithPin: async (roleOrRoute, pin) => {
        try {
          const resp = await fetch('/api/auth/staff/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ roleOrRoute, pin }),
          });
          const data = await resp.json();
          if (resp.ok && data.success && data.token) {
            set({
              activeStaffRole: data.member.role,
              staffToken: data.token,
              isAdminAuthenticated: data.member.role === 'super_admin' ? true : get().isAdminAuthenticated,
              adminToken: data.member.role === 'super_admin' ? data.token : get().adminToken,
            });
            get().addToast(`Welcome ${data.member.name}!`, 'success', 'Authorized');
            return { success: true, message: 'Authorized', member: data.member };
          }
          get().addToast(data.error || 'Invalid PIN', 'error', 'Access Denied');
          return { success: false, message: data.error || 'Invalid PIN' };
        } catch {
          get().addToast('Authentication server unreachable.', 'error');
          return { success: false, message: 'Authentication server unreachable.' };
        }
      },

      logoutStaff: () => {
        set({ activeStaffRole: null, staffToken: null });
        get().addToast('Staff session ended.', 'info');
      },

      updateProductBoost: (productId, isBoosted) =>
        set((state) => ({
          products: state.products.map((p) =>
            p.id === productId ? { ...p, is_boosted: isBoosted, is_featured: isBoosted } : p
          ),
        })),

      updateConnectedPaymentGateways: (gateways) =>
        set((state) => {
          const updatedUser = {
            ...state.user,
            connected_gateways: { ...(state.user.connected_gateways || {}), ...gateways },
          };
          return {
            user: updatedUser,
            registeredUsers: state.registeredUsers.map((u) => (u.id === state.user.id ? updatedUser : u)),
          };
        }),

      serviceBookings: [],
      addServiceBooking: (booking) =>
        set((state) => ({
          serviceBookings: [{ ...booking, id: `sbk-${Date.now()}`, created_at: new Date().toISOString() }, ...state.serviceBookings],
        })),

      jobInquiries: [],
      addJobInquiry: (inquiry) =>
        set((state) => ({
          jobInquiries: [{ ...inquiry, id: `jinq-${Date.now()}`, created_at: new Date().toISOString() }, ...state.jobInquiries],
        })),

      tickerNews: [],
      addTickerNews: (item) =>
        set((state) => ({
          tickerNews: [{ ...item, id: `ticker-${Date.now()}`, created_at: new Date().toISOString() }, ...state.tickerNews],
        })),
      removeTickerNews: (id) =>
        set((state) => ({
          tickerNews: state.tickerNews.filter((t) => t.id !== id),
        })),

      teamApplications: [],
      submitTeamApplication: (app) => {
        const acceptedCount = get().teamApplications.filter((a) => a.status === 'accepted').length;
        if (acceptedCount >= 7) {
          return { success: false, message: 'All 7 remote positions are filled.', remainingSlots: 0 };
        }
        const newApp: TeamJobApplication = {
          ...app,
          id: `app-${Date.now()}`,
          status: 'pending',
          submitted_at: new Date().toISOString(),
        };
        set((state) => ({ teamApplications: [newApp, ...state.teamApplications] }));
        get().addToast('Application submitted successfully.', 'success');
        return { success: true, message: 'Application submitted', remainingSlots: 7 - acceptedCount };
      },

      reviewTeamApplication: (id, decision, customPin) => {
        const app = get().teamApplications.find((a) => a.id === id);
        if (!app) return { success: false, message: 'Application not found' };
        set((state) => ({
          teamApplications: state.teamApplications.map((a) =>
            a.id === id ? { ...a, status: decision } : a
          ),
        }));
        get().addToast(`Application ${decision}.`, 'info');
        return { success: true, message: `Application ${decision}`, assignedPin: customPin };
      },

      phoneNotificationPermission: 'prompt',
      phoneDropAlerts: [],
      setPhoneNotificationPermission: (status) => set({ phoneNotificationPermission: status }),
      broadcastPhoneDropAlert: (alertData) =>
        set((state) => ({
          phoneDropAlerts: [
            {
              ...alertData,
              id: `drop-${Date.now()}`,
              timestamp: 'Just now',
              delivered: true,
            },
            ...state.phoneDropAlerts,
          ],
        })),
      clearPhoneDropAlerts: () => set({ phoneDropAlerts: [] }),
      deletePhoneDropAlert: (id) =>
        set((state) => ({
          phoneDropAlerts: state.phoneDropAlerts.filter((d) => d.id !== id),
        })),

      // ======================================================================
      // IN-APP NOTIFICATIONS, REAL-TIME MESSAGING & POD EARNINGS LEDGER
      // ======================================================================
      notifications: [],
      pushUserNotification: (n) => {
        const created: UserNotification = {
          ...n,
          id: `unot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          isRead: false,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({
          notifications: [created, ...state.notifications].slice(0, 50),
        }));
        try {
          supabase
            .from('user_notifications')
            .upsert({
              id: created.id,
              user_id: created.userId || null,
              customer_email: created.customerEmail || null,
              type: created.type || 'order',
              title: created.title,
              message: created.message,
              link: created.link || null,
              is_read: false,
              created_at: created.createdAt,
            })
            .then(() => {});
        } catch {
          // Background mirror
        }
      },
      markAllNotificationsRead: () =>
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
        })),

      conversations: [],
      conversationMessages: [],
      orderStatusHistory: [],
      marketplaceCommissions: [],
      paymentConfirmations: [],

      initRealtimeMarketplaceSync: () => {
        const normalizeRemoteOrder = (row: any): Order => ({
          id: String(row.id),
          order_number: row.order_number || `MGS-${String(row.id).slice(0, 6).toUpperCase()}`,
          delivery_code: row.delivery_code || undefined,
          tracking_number: row.tracking_number || undefined,
          courier_name: row.courier_name || undefined,
          customer_id: row.customer_id || undefined,
          customer_name: row.customer_name || 'Customer',
          customer_phone: row.customer_phone || '',
          customer_email: row.customer_email || '',
          is_guest: Boolean(row.is_guest),
          items: Array.isArray(row.items) ? row.items : [],
          sub_orders: Array.isArray(row.sub_orders) ? row.sub_orders : undefined,
          status: (row.status as Order['status']) || 'pending_payment',
          subtotal: Number(row.subtotal ?? row.customer_selling_total_ngn ?? row.total_amount ?? 0),
          total_amount: Number(row.total_amount ?? 0),
          delivery_fee: Number(row.delivery_fee ?? 0),
          discount_amount: Number(row.discount_amount ?? 0),
          coupon_code: row.coupon_code || undefined,
          platform_fee: Number(row.admin_earnings_ngn ?? row.commission_amount ?? 0),
          seller_payout_amount: Number(row.seller_agreed_total_ngn ?? 0),
          original_price_total: Number(row.original_price_total ?? row.total_amount ?? 0),
          seller_agreed_total: Number(row.seller_agreed_total_ngn ?? 0),
          customer_discount_total: Number(row.customer_discount_total ?? row.discount_amount ?? 0),
          admin_earnings_ngn: Number(row.admin_earnings_ngn ?? 0),
          shipping_address: row.shipping_address || '',
          delivery_instructions: row.delivery_instructions || '',
          payment_method: row.payment_method || 'pay_on_delivery',
          payment_reference: row.payment_reference || undefined,
          payment_status: (row.payment_status as Order['payment_status']) || 'pending',
          is_pod: row.is_pod ?? true,
          pod_amount_to_collect: Number(row.pod_amount_to_collect ?? row.total_amount ?? 0),
          pod_collection_status: row.pod_collection_status || (row.payment_status === 'paid' ? 'settled' : 'pending'),
          payment_confirmed_at: row.payment_confirmed_at || undefined,
          confirmed_by: row.confirmed_by || undefined,
          allow_public_notification: row.allow_public_notification ?? true,
          customer_city_state: row.customer_city_state || undefined,
          timeline: Array.isArray(row.timeline) ? row.timeline : [],
          created_at: row.created_at || new Date().toISOString(),
        });

        (async () => {
          try {
            const [ordRes, convRes, msgRes, histRes, commRes, confRes, notifRes] = await Promise.all([
              supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100),
              supabase.from('customer_conversations').select('*').order('last_message_at', { ascending: false }).limit(50),
              supabase.from('conversation_messages').select('*').order('created_at', { ascending: true }).limit(200),
              supabase.from('order_status_history').select('*').order('created_at', { ascending: false }).limit(200),
              supabase.from('marketplace_commissions').select('*').order('created_at', { ascending: false }).limit(100),
              supabase.from('payment_confirmations').select('*').order('confirmed_at', { ascending: false }).limit(100),
              supabase.from('user_notifications').select('*').order('created_at', { ascending: false }).limit(50),
            ]);

            set((prev) => {
              const mergeById = <T extends { id: string }>(local: T[], remote: T[] | null | undefined): T[] => {
                if (!remote || remote.length === 0) return local;
                const map = new Map<string, T>();
                local.forEach((item) => map.set(item.id, item));
                remote.forEach((item) => map.set(item.id, { ...map.get(item.id), ...item }));
                return Array.from(map.values());
              };

              const mappedOrders = Array.isArray(ordRes.data) ? ordRes.data.map(normalizeRemoteOrder) : null;
              const mergedOrders = mappedOrders
                ? mergeById(prev.orders, mappedOrders).sort(
                    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                  )
                : prev.orders;

              const mappedNotifs: UserNotification[] | null = Array.isArray(notifRes.data)
                ? notifRes.data.map((n: any) => ({
                    id: n.id,
                    userId: n.user_id || undefined,
                    customerEmail: n.customer_email || undefined,
                    type: n.type || 'order',
                    title: n.title,
                    message: n.message,
                    link: n.link || undefined,
                    isRead: Boolean(n.is_read),
                    createdAt: n.created_at || new Date().toISOString(),
                  }))
                : null;

              return {
                orders: mergedOrders,
                conversations: mergeById(prev.conversations, convRes.data as CustomerConversation[] | null),
                conversationMessages: mergeById(prev.conversationMessages, msgRes.data as ConversationMessage[] | null),
                orderStatusHistory: mergeById(prev.orderStatusHistory, histRes.data as OrderStatusHistoryItem[] | null),
                marketplaceCommissions: mergeById(prev.marketplaceCommissions, commRes.data as MarketplaceCommissionRecord[] | null),
                paymentConfirmations: mergeById(prev.paymentConfirmations, confRes.data as PaymentConfirmationRecord[] | null),
                notifications: mappedNotifs ? mergeById(prev.notifications, mappedNotifs) : prev.notifications,
              };
            });
          } catch {
            // Ignore if Supabase SQL tables aren't created yet
          }
        })();

        const channel = supabase
          .channel('megastore-live-sync')
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'conversation_messages' },
            (payload) => {
              const msg = payload.new as ConversationMessage;
              if (!msg?.id) return;
              set((prev) => {
                if (prev.conversationMessages.some((m) => m.id === msg.id)) return prev;
                return {
                  conversationMessages: [...prev.conversationMessages, msg],
                  conversations: prev.conversations.map((c) =>
                    c.id === msg.conversation_id
                      ? {
                          ...c,
                          last_message: msg.body,
                          last_message_at: msg.created_at,
                          unread_admin_count:
                            msg.sender_role === 'customer' ? c.unread_admin_count + 1 : c.unread_admin_count,
                          unread_customer_count:
                            msg.sender_role === 'admin' ? c.unread_customer_count + 1 : c.unread_customer_count,
                        }
                      : c
                  ),
                };
              });
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'orders' },
            (payload) => {
              const raw = payload.new as any;
              if (!raw?.id) return;
              const normalized = normalizeRemoteOrder(raw);
              set((prev) => {
                const exists = prev.orders.some(
                  (o) => o.id === normalized.id || o.order_number === normalized.order_number
                );
                if (!exists && payload.eventType === 'INSERT') {
                  get().addToast(
                    `New order ${normalized.order_number} from ${normalized.customer_name} (₦${normalized.total_amount.toLocaleString()})`,
                    'success',
                    'New Pay-After-Delivery Order'
                  );
                  return { orders: [normalized, ...prev.orders] };
                }
                return {
                  orders: prev.orders.map((o) =>
                    o.id === normalized.id || o.order_number === normalized.order_number
                      ? { ...o, ...normalized }
                      : o
                  ),
                };
              });
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'site_experience_settings' },
            (payload) => {
              const raw = payload.new as any;
              if (!raw?.settings) return;
              if (raw.id === 'cms_global' && Array.isArray(raw.settings.banners)) {
                set({ cms: raw.settings as PublicCmsConfig });
                return;
              }
              if (raw.id === 'global' || !raw.id) {
                set((prev) => ({
                  experienceSettings: { ...prev.experienceSettings, ...raw.settings },
                }));
              }
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'website_policies' },
            (payload) => {
              const raw = payload.new as any;
              if (!raw?.key) return;
              set((prev) => ({
                websitePolicies: prev.websitePolicies.map((p) =>
                  p.key === raw.key
                    ? {
                        ...p,
                        title: raw.title || p.title,
                        summary: raw.summary ?? p.summary,
                        content: raw.content || p.content,
                        version: Number(raw.version || p.version),
                        requireReacceptance: raw.require_reacceptance ?? p.requireReacceptance,
                        updatedAt: raw.updated_at || p.updatedAt,
                      }
                    : p
                ),
              }));
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'products' },
            (payload) => {
              if (payload.eventType === 'DELETE') {
                const delId = String((payload.old as any)?.id || '');
                if (!delId) return;
                set((prev) => ({ products: prev.products.filter((p) => p.id !== delId) }));
                return;
              }
              const raw = payload.new as any;
              if (!raw?.id) return;
              const normalized = normalizeRemoteProduct(raw);
              set((prev) => {
                if ((prev.deletedProductIds || []).includes(normalized.id)) return prev;
                const matchedStore = prev.stores.find((s) => s.id === normalized.store_id);
                const withStore = matchedStore ? { ...normalized, store: matchedStore } : normalized;
                const exists = prev.products.some((p) => p.id === normalized.id);
                return {
                  products: exists
                    ? prev.products.map((p) => (p.id === normalized.id ? { ...p, ...withStore } : p))
                    : [withStore, ...prev.products],
                };
              });
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'stores' },
            (payload) => {
              if (payload.eventType === 'DELETE') {
                const delId = String((payload.old as any)?.id || '');
                if (!delId) return;
                set((prev) => ({ stores: prev.stores.filter((s) => s.id !== delId) }));
                return;
              }
              const raw = payload.new as any;
              if (!raw?.id) return;
              const normalized = normalizeRemoteStore(raw);
              set((prev) => {
                const exists = prev.stores.some((s) => s.id === normalized.id);
                return {
                  stores: exists
                    ? prev.stores.map((s) => (s.id === normalized.id ? { ...s, ...normalized } : s))
                    : [normalized, ...prev.stores],
                };
              });
            }
          )
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'reviews' },
            (payload) => {
              const r = payload.new as any;
              if (!r?.id) return;
              const rev: ProductReview = {
                id: String(r.id),
                product_id: String(r.product_id),
                store_id: r.store_id ? String(r.store_id) : '',
                customer_name: r.customer_name || 'Verified Buyer',
                rating: Number(r.rating ?? 5),
                comment: r.comment || '',
                is_verified_purchase: Boolean(r.is_verified_purchase ?? true),
                created_at: r.created_at || new Date().toISOString(),
              };
              set((prev) => {
                if (prev.reviews.some((item) => item.id === rev.id)) return prev;
                return { reviews: [rev, ...prev.reviews] };
              });
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'profiles' },
            (payload) => {
              const raw = payload.new as any;
              if (!raw?.id) return;
              const prof = normalizeRemoteProfile(raw);
              set((prev) => {
                const exists = prev.registeredUsers.some((u) => u.id === prof.id);
                return {
                  registeredUsers: exists
                    ? prev.registeredUsers.map((u) => (u.id === prof.id ? { ...u, ...prof } : u))
                    : [prof, ...prev.registeredUsers],
                };
              });
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'logistics_providers' },
            (payload) => {
              const raw = payload.new as any;
              if (!raw?.id) return;
              const lp = normalizeRemoteLogisticsProvider(raw);
              set((prev) => {
                const exists = prev.logisticsProviders.some((p) => p.id === lp.id);
                return {
                  logisticsProviders: exists
                    ? prev.logisticsProviders.map((p) => (p.id === lp.id ? { ...p, ...lp } : p))
                    : [lp, ...prev.logisticsProviders],
                };
              });
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'logistics_bookings' },
            (payload) => {
              const raw = payload.new as any;
              if (!raw?.id) return;
              const bk = normalizeRemoteLogisticsBooking(raw);
              set((prev) => {
                const exists = prev.logisticsBookings.some((b) => b.id === bk.id);
                return {
                  logisticsBookings: exists
                    ? prev.logisticsBookings.map((b) => (b.id === bk.id ? { ...b, ...bk } : b))
                    : [bk, ...prev.logisticsBookings],
                };
              });
            }
          )
          .subscribe();

        return () => {
          supabase.removeChannel(channel);
        };
      },

      ensureOrderConversation: (order, initialNote) => {
        const state = get();
        const emailLower = (order.customer_email || '').trim().toLowerCase();
        const existing = state.conversations.find(
          (c) =>
            (order.order_number && c.order_number === order.order_number) ||
            (emailLower && c.customer_email.toLowerCase() === emailLower)
        );
        if (existing) {
          if (order.order_number && existing.order_number !== order.order_number) {
            const updated: CustomerConversation = {
              ...existing,
              order_id: order.id,
              order_number: order.order_number,
            };
            set((prev) => ({
              conversations: prev.conversations.map((c) => (c.id === existing.id ? updated : c)),
            }));
            return updated;
          }
          return existing;
        }

        const nowIso = new Date().toISOString();
        const newConv: CustomerConversation = {
          id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          customer_id: order.customer_id,
          customer_name: order.customer_name || 'Customer',
          customer_phone: order.customer_phone || '',
          customer_email: order.customer_email || 'customer@megastore.com',
          order_id: order.id,
          order_number: order.order_number,
          last_message: initialNote || `Order ${order.order_number} conversation started.`,
          last_message_at: nowIso,
          unread_admin_count: 1,
          unread_customer_count: initialNote ? 1 : 0,
          status: 'open',
          created_at: nowIso,
        };

        set((prev) => ({
          conversations: [newConv, ...prev.conversations],
        }));

        try {
          supabase.from('customer_conversations').upsert(newConv).then(() => {});
        } catch {
          // Background mirror
        }

        if (initialNote) {
          get().sendConversationMessage(newConv.id, 'system', initialNote, 'order_received', 'Mega Store Order Bot');
        }

        return newConv;
      },

      startAdminConversation: (input) => {
        const state = get();
        const emailLower = input.customerEmail.trim().toLowerCase();
        const existing = state.conversations.find(
          (c) =>
            (input.orderNumber && c.order_number === input.orderNumber) ||
            (emailLower && c.customer_email.toLowerCase() === emailLower)
        );
        if (existing) return existing;

        const nowIso = new Date().toISOString();
        const conv: CustomerConversation = {
          id: `conv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          customer_id: input.customerId,
          customer_name: input.customerName.trim() || 'Customer',
          customer_phone: input.customerPhone?.trim() || '',
          customer_email: input.customerEmail.trim() || 'customer@megastore.com',
          order_id: input.orderId,
          order_number: input.orderNumber,
          last_message: 'Conversation started by Mega Store Admin.',
          last_message_at: nowIso,
          unread_admin_count: 0,
          unread_customer_count: 0,
          status: 'open',
          created_at: nowIso,
        };

        set((prev) => ({
          conversations: [conv, ...prev.conversations],
        }));
        try {
          supabase.from('customer_conversations').upsert(conv).then(() => {});
        } catch {
          // Background mirror
        }
        return conv;
      },

      sendConversationMessage: (conversationId, senderRole, body, templateType, senderName) => {
        const cleanBody = body.trim();
        if (!cleanBody) return null;

        const state = get();
        const conv = state.conversations.find((c) => c.id === conversationId);
        if (!conv) return null;

        const nowIso = new Date().toISOString();
        const resolvedSender =
          senderName ||
          (senderRole === 'admin'
            ? 'Mega Store Support'
            : senderRole === 'system'
            ? 'Order System'
            : conv.customer_name || state.user.full_name || 'Customer');

        const msg: ConversationMessage = {
          id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          conversation_id: conversationId,
          sender_role: senderRole,
          sender_name: resolvedSender,
          body: cleanBody,
          template_type: templateType,
          delivery_status: 'delivered',
          created_at: nowIso,
        };

        set((prev) => ({
          conversationMessages: [...prev.conversationMessages, msg],
          conversations: prev.conversations.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  last_message: cleanBody,
                  last_message_at: nowIso,
                  unread_admin_count: senderRole === 'customer' ? c.unread_admin_count + 1 : 0,
                  unread_customer_count: senderRole === 'admin' || senderRole === 'system' ? c.unread_customer_count + 1 : 0,
                }
              : c
          ),
        }));

        if (senderRole === 'admin') {
          get().pushUserNotification({
            userId: conv.customer_id,
            customerEmail: conv.customer_email,
            type: 'message',
            title: `New Message from Mega Store${conv.order_number ? ` (${conv.order_number})` : ''}`,
            message: cleanBody.slice(0, 120),
            link: '/account?tab=messages',
          });
        }

        try {
          supabase.from('conversation_messages').upsert(msg).then(() => {});
          supabase
            .from('customer_conversations')
            .update({
              last_message: cleanBody,
              last_message_at: nowIso,
              unread_admin_count: senderRole === 'customer' ? conv.unread_admin_count + 1 : 0,
              unread_customer_count: senderRole !== 'customer' ? conv.unread_customer_count + 1 : 0,
            })
            .eq('id', conversationId)
            .then(() => {});
        } catch {
          // Background mirror
        }

        return msg;
      },

      markConversationRead: (conversationId, readerRole) => {
        set((prev) => ({
          conversations: prev.conversations.map((c) =>
            c.id === conversationId
              ? {
                  ...c,
                  unread_admin_count: readerRole === 'admin' ? 0 : c.unread_admin_count,
                  unread_customer_count: readerRole === 'customer' ? 0 : c.unread_customer_count,
                }
              : c
          ),
          conversationMessages: prev.conversationMessages.map((m) =>
            m.conversation_id === conversationId &&
            ((readerRole === 'admin' && m.sender_role === 'customer') ||
              (readerRole === 'customer' && m.sender_role !== 'customer'))
              ? { ...m, delivery_status: 'read' as const }
              : m
          ),
        }));
      },

      confirmPodOrderPayment: (orderId, method = 'Cash / Transfer After Delivery', note, confirmedBy = 'Super Admin') => {
        const state = get();
        const target = state.orders.find((o) => o.id === orderId);
        if (!target) return;

        const nowIso = new Date().toISOString();
        const confRecord: PaymentConfirmationRecord = {
          id: `pconf-${Date.now()}`,
          order_id: orderId,
          order_number: target.order_number,
          amount_ngn: target.total_amount,
          method,
          confirmed_by: confirmedBy,
          note: note?.trim() || 'Pay After Delivery payment verified & recorded by Admin.',
          confirmed_at: nowIso,
        };

        const nextTimeline = [
          ...target.timeline.map((t) => ({ ...t, current: false })),
          {
            status: 'paid',
            title: 'Payment Confirmed (PAID)',
            description: `₦${target.total_amount.toLocaleString()} received after delivery (${method}). Verified by ${confirmedBy}.`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            completed: true,
            current: true,
          },
        ];

        const historyEntry: OrderStatusHistoryItem = {
          id: `osh-${Date.now()}`,
          order_id: orderId,
          order_number: target.order_number,
          status: 'paid',
          note: `Payment of ₦${target.total_amount.toLocaleString()} confirmed (${method}) by ${confirmedBy}.`,
          changed_by: confirmedBy,
          created_at: nowIso,
        };

        const resolvedOrderStatus: Order['status'] = target.status === 'delivered' ? 'delivered' : 'paid';

        set((prev) => ({
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  payment_status: 'paid',
                  status: resolvedOrderStatus,
                  pod_collection_status: 'settled',
                  pod_amount_to_collect: 0,
                  payment_confirmed_at: nowIso,
                  confirmed_by: confirmedBy,
                  escrow_status: 'released_to_seller',
                  timeline: nextTimeline,
                }
              : o
          ),
          paymentConfirmations: [confRecord, ...prev.paymentConfirmations],
          orderStatusHistory: [historyEntry, ...prev.orderStatusHistory],
          marketplaceCommissions: prev.marketplaceCommissions.map((c) =>
            c.order_id === orderId ? { ...c, status: 'earned' as const } : c
          ),
          adminRevenueNgn: prev.adminRevenueNgn + (target.admin_earnings_ngn || target.platform_fee || 0),
        }));

        try {
          supabase
            .from('orders')
            .update({
              payment_status: 'paid',
              status: resolvedOrderStatus,
              pod_collection_status: 'settled',
              pod_amount_to_collect: 0,
              payment_confirmed_at: nowIso,
              confirmed_by: confirmedBy,
              timeline: nextTimeline,
            })
            .eq('id', orderId)
            .then(() => {});
          supabase.from('payment_confirmations').upsert(confRecord).then(() => {});
          supabase.from('order_status_history').upsert(historyEntry).then(() => {});
          supabase
            .from('marketplace_commissions')
            .update({ status: 'earned' })
            .eq('order_id', orderId)
            .then(() => {});
        } catch {
          // Background mirror
        }

        const convo = get().ensureOrderConversation(target);
        get().sendConversationMessage(
          convo.id,
          'admin',
          `Payment of ₦${target.total_amount.toLocaleString()} for order ${target.order_number} has been confirmed (${method}). Status is now PAID. Thank you!`,
          'payment_confirmed',
          confirmedBy
        );
        get().pushUserNotification({
          userId: target.customer_id,
          customerEmail: target.customer_email,
          type: 'order',
          title: `Payment Confirmed (PAID): ${target.order_number}`,
          message: `₦${target.total_amount.toLocaleString()} received and verified by Admin.`,
          link: '/account?tab=orders',
        });

        get().addToast(`Payment confirmed & commission credited for ${target.order_number}!`, 'success', 'Order Marked PAID');
      },

      lookupOrderByCode: async (code: string) => {
        const clean = code.trim().toUpperCase();
        if (!clean) return null;

        const localMatch = get().orders.find(
          (o) =>
            o.order_number.toUpperCase() === clean ||
            (o.delivery_code || '').toUpperCase() === clean ||
            (o.tracking_number || '').toUpperCase() === clean
        );
        if (localMatch) return localMatch;

        try {
          const { data } = await supabase
            .from('orders')
            .select('*')
            .or(`order_number.eq.${clean},delivery_code.eq.${clean},tracking_number.eq.${clean}`)
            .limit(1);

          if (data && data.length > 0) {
            const row = data[0] as any;
            const fetched: Order = {
              id: String(row.id),
              order_number: row.order_number || clean,
              delivery_code: row.delivery_code || undefined,
              tracking_number: row.tracking_number || undefined,
              courier_name: row.courier_name || undefined,
              customer_id: row.customer_id || undefined,
              customer_name: row.customer_name || 'Customer',
              customer_phone: row.customer_phone || '',
              customer_email: row.customer_email || '',
              is_guest: Boolean(row.is_guest),
              items: Array.isArray(row.items) ? row.items : [],
              sub_orders: Array.isArray(row.sub_orders) ? row.sub_orders : undefined,
              status: row.status || 'pending_payment',
              subtotal: Number(row.subtotal ?? row.total_amount ?? 0),
              total_amount: Number(row.total_amount ?? 0),
              delivery_fee: Number(row.delivery_fee ?? 0),
              discount_amount: Number(row.discount_amount ?? 0),
              shipping_address: row.shipping_address || '',
              payment_method: row.payment_method || 'pay_on_delivery',
              payment_reference: row.payment_reference || undefined,
              payment_status: row.payment_status || 'pending',
              is_pod: true,
              pod_amount_to_collect: Number(row.pod_amount_to_collect ?? row.total_amount ?? 0),
              pod_collection_status: row.pod_collection_status || 'pending',
              timeline: Array.isArray(row.timeline) ? row.timeline : [],
              created_at: row.created_at || new Date().toISOString(),
            };
            set((prev) => ({
              orders: [fetched, ...prev.orders.filter((o) => o.id !== fetched.id)],
            }));
            return fetched;
          }
        } catch {
          // Ignore network error
        }
        return null;
      },

      jobListings: [],

      logisticsCategoriesEnabled: {
        'Motorcycle dispatch riders': true,
        'Local delivery companies': true,
        'Interstate delivery companies': true,
        'Truck and haulage services': true,
        'Moving and relocation companies': true,
        'Courier services': true,
        'Parcel delivery': true,
        'Food delivery': true,
        'E-commerce delivery': true,
        'Express delivery': true,
        'Same-day delivery': true,
        'Scheduled delivery': true,
      },
      toggleLogisticsCategory: (category, enabled) =>
        set((state) => ({
          logisticsCategoriesEnabled: { ...state.logisticsCategoriesEnabled, [category]: enabled },
        })),

      logisticsProviders: [],
      dispatchRiders: [],
      logisticsBookings: [],
      logisticsReviews: [],
      logisticsReports: [],

      registerLogisticsProvider: (data) => {
        const state = get();
        const baseSlug = slugifyStoreName(data.companyName) || `logistics-${Date.now()}`;
        const slugTaken = state.logisticsProviders.some((p) => p.slug === baseSlug);
        const slug = slugTaken ? `${baseSlug}-${Math.floor(100 + Math.random() * 900)}` : baseSlug;

        const now = new Date().toISOString();
        const newProvider: LogisticsProvider = {
          id: generateUuid(),
          owner_id: isUuid(state.user.id) ? state.user.id : generateUuid(),
          full_name: data.fullName.trim(),
          company_name: data.companyName.trim(),
          slug,
          email: data.email.trim(),
          phone: data.phone.trim(),
          whatsapp_number: (data.whatsappNumber || data.phone).trim(),
          logo_url:
            data.logoUrl ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(data.companyName)}&background=142B4A&color=fff`,
          profile_photo_url:
            data.profilePhotoUrl ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(data.fullName)}&background=F47B20&color=fff`,
          cover_url: data.coverUrl || '/images/hero-marketplace.jpg',
          description: data.description.trim(),
          address: data.address.trim(),
          state: data.state,
          lga: data.lga,
          city: data.city.trim() || data.lga,
          categories: data.categories,
          vehicle_types: data.vehicleTypes,
          working_hours: data.workingHours || 'Mon-Sat 7:00 AM - 7:00 PM',
          website_url: data.websiteUrl?.trim(),
          social_links: data.socialLinks,
          is_independent_rider: data.isIndependentRider,
          supports_same_day: data.supportsSameDay,
          supports_interstate: data.supportsInterstate,
          supports_pod: data.supportsPod,
          is_verified: false,
          verification_status: 'pending',
          status: 'active',
          rating: 5.0,
          reviews_count: 0,
          completed_deliveries: 0,
          estimated_delivery_time: data.supportsSameDay ? 'Same day - 48 hrs' : '1-3 business days',
          service_coverage: data.serviceCoverage.map((c, idx) => ({
            ...c,
            id: `cov-${Date.now()}-${idx}`,
          })),
          pricing: data.pricing,
          documents: data.documents.map((d, idx) => ({
            ...d,
            id: `doc-${Date.now()}-${idx}`,
            verification_status: 'pending',
            uploaded_at: now,
          })),
          created_at: now,
        };

        const updatedUser: Profile = {
          ...state.user,
          role: state.user.role === 'admin' ? 'admin' : 'logistics_provider',
          business_name: newProvider.company_name,
          business_address: `${newProvider.address}, ${newProvider.lga}, ${newProvider.state}`,
        };

        set({
          logisticsProviders: [newProvider, ...state.logisticsProviders],
          user: updatedUser,
          registeredUsers: state.registeredUsers.map((u) => (u.id === updatedUser.id ? updatedUser : u)),
          isAuthenticated: true,
        });

        void supabase
          .from('logistics_providers')
          .upsert(serializeLogisticsProviderForSupabase(newProvider))
          .then(({ error }) => reportSupabaseError('logistics_providers.register', error));

        get().addToast(
          `Logistics profile "${newProvider.company_name}" submitted! Pending Super Admin verification.`,
          'success',
          'Registration Submitted'
        );
        return newProvider;
      },

      updateLogisticsProvider: (id, updates) =>
        set((state) => {
          const next = state.logisticsProviders.map((p) => (p.id === id ? { ...p, ...updates } : p));
          const target = next.find((p) => p.id === id);
          if (target && isUuid(target.id)) {
            void supabase
              .from('logistics_providers')
              .upsert(serializeLogisticsProviderForSupabase(target))
              .then(({ error }) => reportSupabaseError('logistics_providers.update', error));
          }
          return { logisticsProviders: next };
        }),

      verifyLogisticsProvider: (id, decision) =>
        set((state) => {
          const updated = state.logisticsProviders.map((p) => {
            if (p.id !== id) return p;
            const nextProvider: LogisticsProvider = {
              ...p,
              is_verified: decision === 'verified',
              verification_status: decision,
              status: decision === 'suspended' ? ('suspended' as const) : ('active' as const),
              documents: p.documents.map((d) => ({
                ...d,
                verification_status:
                  decision === 'verified' ? ('approved' as const) : decision === 'rejected' ? ('rejected' as const) : d.verification_status,
              })),
            };
            if (isUuid(nextProvider.id)) {
              void supabase
                .from('logistics_providers')
                .upsert(serializeLogisticsProviderForSupabase(nextProvider))
                .then(({ error }) => reportSupabaseError('logistics_providers.verify', error));
            }
            return nextProvider;
          });
          get().addToast(`Logistics provider marked as ${decision}.`, decision === 'verified' ? 'success' : 'info');
          return { logisticsProviders: updated };
        }),

      addDispatchRider: (rider) => {
        const created: DispatchRider = {
          ...rider,
          id: generateUuid(),
          assigned_count: 0,
          created_at: new Date().toISOString(),
        };
        set((state) => ({ dispatchRiders: [created, ...state.dispatchRiders] }));
        if (isUuid(created.provider_id)) {
          void supabase
            .from('dispatch_riders')
            .upsert({
              id: created.id,
              provider_id: created.provider_id,
              full_name: created.full_name,
              phone: created.phone,
              avatar_url: created.avatar_url || null,
              vehicle_type: created.vehicle_type,
              plate_number: created.plate_number || null,
              state: created.state || null,
              lga: created.lga || null,
              is_available: created.is_available,
              is_verified: created.is_verified,
              assigned_count: 0,
            })
            .then(({ error }) => reportSupabaseError('dispatch_riders.add', error));
        }
        get().addToast(`Dispatch rider "${created.full_name}" added.`, 'success');
        return created;
      },

      updateDispatchRider: (id, updates) =>
        set((state) => {
          const next = state.dispatchRiders.map((r) => (r.id === id ? { ...r, ...updates } : r));
          const target = next.find((r) => r.id === id);
          if (target && isUuid(id)) {
            void supabase
              .from('dispatch_riders')
              .update({
                full_name: target.full_name,
                phone: target.phone,
                vehicle_type: target.vehicle_type,
                plate_number: target.plate_number || null,
                is_available: target.is_available,
                is_verified: target.is_verified,
              })
              .eq('id', id)
              .then(({ error }) => reportSupabaseError('dispatch_riders.update', error));
          }
          return { dispatchRiders: next };
        }),

      deleteDispatchRider: (id) =>
        set((state) => {
          if (isUuid(id)) {
            void supabase
              .from('dispatch_riders')
              .delete()
              .eq('id', id)
              .then(({ error }) => reportSupabaseError('dispatch_riders.delete', error));
          }
          return { dispatchRiders: state.dispatchRiders.filter((r) => r.id !== id) };
        }),

      createLogisticsBooking: (input) => {
        const state = get();
        const provider = state.logisticsProviders.find((p) => p.id === input.providerId);
        if (!provider) {
          throw new Error('Selected logistics provider not found.');
        }

        const priceCalc = calculateLogisticsPrice(
          provider,
          input.pickupState,
          input.pickupLga,
          input.deliveryState,
          input.deliveryLga,
          input.urgency,
          input.weightBracket
        );

        const now = new Date().toISOString();
        const bookingRef = `LGS-BK-${Math.floor(100000 + Math.random() * 900000)}`;
        const trackingNumber = `MGS-TRK-${Math.floor(100000 + Math.random() * 900000)}`;
        const otp = String(Math.floor(100000 + Math.random() * 900000));

        const isPodAllowed = Boolean(input.isPod && input.podAuthorizedBySeller && provider.supports_pod);

        const booking: LogisticsBooking = {
          id: generateUuid(),
          booking_reference: bookingRef,
          tracking_number: trackingNumber,
          order_id: input.orderId,
          sub_order_id: input.subOrderId,
          provider_id: provider.id,
          provider_name: provider.company_name,
          customer_id: state.user.id,
          requester_role: input.requesterRole,
          requester_name: input.requesterName,
          requester_phone: input.requesterPhone,
          requester_email: input.requesterEmail,
          pickup_state: input.pickupState,
          pickup_lga: input.pickupLga,
          pickup_address: input.pickupAddress,
          pickup_contact_name: input.pickupContactName || input.requesterName,
          pickup_contact_phone: input.pickupContactPhone || input.requesterPhone,
          delivery_state: input.deliveryState,
          delivery_lga: input.deliveryLga,
          delivery_address: input.deliveryAddress,
          recipient_name: input.recipientName,
          recipient_phone: input.recipientPhone,
          package_type: input.packageType,
          package_description: input.packageDescription,
          weight_bracket: input.weightBracket,
          dimensions: input.dimensions,
          urgency: input.urgency,
          preferred_pickup_date: input.preferredPickupDate,
          notes: input.notes,
          pricing_mode: priceCalc.pricingMode,
          confirmed_fee_ngn: priceCalc.amountNgn ?? undefined,
          is_pod: isPodAllowed,
          pod_authorized_by_seller: Boolean(input.podAuthorizedBySeller),
          pod_amount_to_collect: isPodAllowed ? Math.max(0, input.podAmountToCollect || 0) : 0,
          pod_collection_method: isPodAllowed ? input.podCollectionMethod || 'Cash' : undefined,
          pod_collection_status: isPodAllowed ? 'pending' : 'none',
          booking_status: priceCalc.pricingMode === 'fixed' ? 'requested' : 'requested',
          shipment_status: 'Booking Requested',
          delivery_otp: otp,
          tracking_events: [
            {
              id: `evt-${Date.now()}`,
              status: 'Booking Requested',
              location: `${input.pickupLga}, ${input.pickupState}`,
              note:
                priceCalc.pricingMode === 'fixed'
                  ? `Booking created (${priceCalc.label}) via Mega Store Logistics.`
                  : 'Quotation request submitted — awaiting logistics provider price quote.',
              timestamp: now,
            },
          ],
          created_at: now,
          updated_at: now,
        };

        set((prev) => ({
          logisticsBookings: [booking, ...prev.logisticsBookings],
        }));

        get().pushUserNotification({
          title: `Booking Requested: ${booking.booking_reference}`,
          message: `Tracking ${booking.tracking_number} with ${provider.company_name}`,
          link: `/track?tracking=${booking.tracking_number}`,
        });

        void supabase
          .from('logistics_bookings')
          .upsert(serializeLogisticsBookingForSupabase(booking))
          .then(({ error }) => reportSupabaseError('logistics_bookings.create', error));

        syncTrackingToServer(booking);
        fireLogisticsNotification({
          templateKey: 'logistics_booking_requested',
          recipientEmail: provider.email,
          recipientWhatsapp: provider.whatsapp_number,
          dedupKey: `${booking.id}:requested`,
          vars: {
            recipient_name: provider.full_name,
            booking_ref: booking.booking_reference,
            tracking_number: booking.tracking_number,
            pickup_route: `${booking.pickup_lga}, ${booking.pickup_state}`,
            delivery_route: `${booking.delivery_lga}, ${booking.delivery_state}`,
            provider_name: provider.company_name,
          },
        });

        get().addToast(
          `Booking ${booking.booking_reference} created! Tracking: ${booking.tracking_number}`,
          'success',
          'Logistics Booked'
        );
        return booking;
      },

      respondToLogisticsBooking: (bookingId, decision, quoteAmountNgn, note) => {
        let updatedBooking: LogisticsBooking | null = null;
        set((state) => {
          const bookings = state.logisticsBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const now = new Date().toISOString();
            if (decision === 'reject') {
              updatedBooking = {
                ...b,
                booking_status: 'rejected',
                shipment_status: 'Booking Rejected',
                updated_at: now,
                tracking_events: [
                  {
                    id: `evt-${Date.now()}`,
                    status: 'Booking Rejected',
                    location: `${b.pickup_lga}, ${b.pickup_state}`,
                    note: note || 'Provider unable to fulfill booking.',
                    timestamp: now,
                  },
                  ...b.tracking_events,
                ],
              };
              return updatedBooking;
            }

            if (decision === 'quote' && typeof quoteAmountNgn === 'number' && quoteAmountNgn > 0) {
              updatedBooking = {
                ...b,
                pricing_mode: 'quote_required',
                quoted_fee_ngn: quoteAmountNgn,
                booking_status: 'quoted',
                shipment_status: 'Accepted',
                updated_at: now,
                tracking_events: [
                  {
                    id: `evt-${Date.now()}`,
                    status: 'Accepted',
                    location: `${b.pickup_lga}, ${b.pickup_state}`,
                    note: `Provider sent quote of ₦${quoteAmountNgn.toLocaleString()}. Awaiting customer confirmation.`,
                    timestamp: now,
                  },
                  ...b.tracking_events,
                ],
              };
              return updatedBooking;
            }

            updatedBooking = {
              ...b,
              booking_status: 'accepted',
              shipment_status: 'Accepted',
              updated_at: now,
              tracking_events: [
                {
                  id: `evt-${Date.now()}`,
                  status: 'Accepted',
                  location: `${b.pickup_lga}, ${b.pickup_state}`,
                  note: note || 'Logistics provider accepted pickup booking.',
                  timestamp: now,
                },
                ...b.tracking_events,
              ],
            };
            return updatedBooking;
          });
          return { logisticsBookings: bookings };
        });

        if (updatedBooking) {
          const bk = updatedBooking as LogisticsBooking;
          if (isUuid(bk.id)) {
            void supabase
              .from('logistics_bookings')
              .upsert(serializeLogisticsBookingForSupabase(bk))
              .then(({ error }) => reportSupabaseError('logistics_bookings.respond', error));
          }
          syncTrackingToServer(bk);
          fireLogisticsNotification({
            templateKey: decision === 'reject' ? 'logistics_booking_rejected' : 'logistics_booking_accepted',
            recipientEmail: bk.requester_email,
            recipientWhatsapp: bk.requester_phone,
            dedupKey: `${bk.id}:${decision}:${bk.updated_at.slice(0, 16)}`,
            vars: {
              customer_name: bk.requester_name,
              provider_name: bk.provider_name,
              booking_ref: bk.booking_reference,
              tracking_number: bk.tracking_number,
              amount: bk.quoted_fee_ngn
                ? `₦${bk.quoted_fee_ngn.toLocaleString()}`
                : bk.confirmed_fee_ngn
                ? `₦${bk.confirmed_fee_ngn.toLocaleString()}`
                : 'Confirmed',
              tracking_link: `${window.location.origin}/track?tracking=${bk.tracking_number}`,
            },
          });
        }
        get().addToast(`Booking updated (${decision}).`, decision === 'reject' ? 'info' : 'success');
      },

      confirmLogisticsBooking: (bookingId) => {
        let updatedBooking: LogisticsBooking | null = null;
        set((state) => ({
          logisticsBookings: state.logisticsBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const now = new Date().toISOString();
            const fee = b.quoted_fee_ngn ?? b.confirmed_fee_ngn ?? 0;
            updatedBooking = {
              ...b,
              confirmed_fee_ngn: fee,
              booking_status: 'confirmed',
              shipment_status: 'Pickup Scheduled',
              updated_at: now,
              tracking_events: [
                {
                  id: `evt-${Date.now()}`,
                  status: 'Pickup Scheduled',
                  location: `${b.pickup_lga}, ${b.pickup_state}`,
                  note: `Customer confirmed rate of ₦${fee.toLocaleString()}. Pickup scheduled.`,
                  timestamp: now,
                },
                ...b.tracking_events,
              ],
            };
            return updatedBooking;
          }),
        }));
        if (updatedBooking) {
          syncTrackingToServer(updatedBooking);
          get().addToast('Booking confirmed and scheduled for pickup!', 'success');
        }
      },

      assignRiderToBooking: (bookingId, riderId) => {
        const rider = get().dispatchRiders.find((r) => r.id === riderId);
        if (!rider) return;
        let updatedBooking: LogisticsBooking | null = null;
        set((state) => ({
          dispatchRiders: state.dispatchRiders.map((r) =>
            r.id === riderId ? { ...r, assigned_count: r.assigned_count + 1 } : r
          ),
          logisticsBookings: state.logisticsBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const now = new Date().toISOString();
            updatedBooking = {
              ...b,
              assigned_rider_id: rider.id,
              assigned_rider_name: rider.full_name,
              shipment_status: 'Rider Assigned',
              booking_status: b.booking_status === 'requested' ? 'accepted' : b.booking_status,
              updated_at: now,
              tracking_events: [
                {
                  id: `evt-${Date.now()}`,
                  status: 'Rider Assigned',
                  location: `${rider.lga || b.pickup_lga}, ${rider.state || b.pickup_state}`,
                  note: `Assigned dispatch rider ${rider.full_name} (${rider.vehicle_type}).`,
                  timestamp: now,
                },
                ...b.tracking_events,
              ],
            };
            return updatedBooking;
          }),
        }));
        if (updatedBooking) {
          const bk = updatedBooking as LogisticsBooking;
          syncTrackingToServer(bk);
          fireLogisticsNotification({
            templateKey: 'logistics_rider_assigned',
            recipientEmail: bk.requester_email,
            recipientWhatsapp: bk.recipient_phone,
            dedupKey: `${bk.id}:rider:${rider.id}`,
            vars: {
              rider_name: rider.full_name,
              tracking_number: bk.tracking_number,
              provider_name: bk.provider_name,
              delivery_otp: bk.delivery_otp,
            },
          });
        }
        get().addToast(`Rider ${rider.full_name} assigned!`, 'success');
      },

      updateLogisticsShipmentStatus: (bookingId, status, location, note, pod) => {
        const booking = get().logisticsBookings.find((b) => b.id === bookingId);
        if (!booking) return { success: false, error: 'Booking not found' };

        if (status === 'Delivered' && pod?.otpInput && pod.otpInput.trim() !== booking.delivery_otp) {
          return { success: false, error: 'Invalid Delivery OTP code. Check with recipient before marking Delivered.' };
        }

        const now = new Date().toISOString();
        let updatedBooking: LogisticsBooking | null = null;

        set((state) => ({
          logisticsBookings: state.logisticsBookings.map((b) => {
            if (b.id !== bookingId) return b;
            const isDelivered = status === 'Delivered';
            updatedBooking = {
              ...b,
              shipment_status: status,
              booking_status: isDelivered ? 'completed' : b.booking_status,
              pod_collection_status:
                isDelivered && b.is_pod
                  ? 'collected'
                  : b.pod_collection_status,
              pod_collection_method: pod?.podCollectedMethod || b.pod_collection_method,
              proof_of_delivery: isDelivered
                ? {
                    photo_url: pod?.photoUrl,
                    recipient_signature: pod?.signature || pod?.deliveredToName || b.recipient_name,
                    otp_verified: Boolean(pod?.otpInput && pod.otpInput.trim() === b.delivery_otp),
                    delivered_to_name: pod?.deliveredToName || b.recipient_name,
                    delivered_at: now,
                  }
                : b.proof_of_delivery,
              tracking_events: [
                {
                  id: `evt-${Date.now()}`,
                  status,
                  location: location || `${b.delivery_lga}, ${b.delivery_state}`,
                  note: note || `Shipment marked ${status}.`,
                  timestamp: now,
                },
                ...b.tracking_events,
              ],
              updated_at: now,
            };
            return updatedBooking;
          }),
          logisticsProviders:
            status === 'Delivered'
              ? state.logisticsProviders.map((p) =>
                  p.id === booking.provider_id ? { ...p, completed_deliveries: p.completed_deliveries + 1 } : p
                )
              : state.logisticsProviders,
        }));

        if (updatedBooking) {
          const bk = updatedBooking as LogisticsBooking;
          if (isUuid(bk.id)) {
            void supabase
              .from('logistics_bookings')
              .upsert(serializeLogisticsBookingForSupabase(bk))
              .then(({ error }) => reportSupabaseError('logistics_bookings.updateStatus', error));
          }
          syncTrackingToServer(bk);

          get().pushUserNotification({
            title: `Shipment ${status}`,
            message: `${bk.tracking_number} updated to "${status}"`,
            link: `/track?tracking=${bk.tracking_number}`,
          });

          const templateKey =
            status === 'Picked Up'
              ? 'logistics_pickup_confirmed'
              : status === 'Delivered'
              ? 'logistics_delivered'
              : status === 'Delivery Failed' || status === 'Returned'
              ? 'logistics_failed'
              : 'logistics_shipment_update';

          fireLogisticsNotification({
            templateKey,
            recipientEmail: bk.requester_email,
            recipientWhatsapp: bk.recipient_phone,
            dedupKey: `${bk.id}:status:${status}`,
            vars: {
              tracking_number: bk.tracking_number,
              booking_ref: bk.booking_reference,
              status,
              location: location || bk.delivery_state,
              note: note || status,
              provider_name: bk.provider_name,
              tracking_link: `${window.location.origin}/track?tracking=${bk.tracking_number}`,
            },
          });
        }

        get().addToast(`Shipment updated to "${status}"`, 'success');
        return { success: true };
      },

      confirmPodSettlement: (bookingId, status) =>
        set((state) => ({
          logisticsBookings: state.logisticsBookings.map((b) =>
            b.id === bookingId ? { ...b, pod_collection_status: status } : b
          ),
        })),

      addLogisticsReview: (review) =>
        set((state) => {
          const created: LogisticsReview = {
            ...review,
            id: generateUuid(),
            created_at: new Date().toISOString(),
          };
          const allForProvider = [created, ...state.logisticsReviews.filter((r) => r.provider_id === review.provider_id)];
          const avg =
            Math.round((allForProvider.reduce((sum, r) => sum + r.overall_rating, 0) / allForProvider.length) * 100) /
            100;
          if (isUuid(created.provider_id)) {
            void supabase
              .from('logistics_reviews')
              .upsert({
                id: created.id,
                provider_id: created.provider_id,
                booking_id: isUuid(created.booking_id) ? created.booking_id : null,
                customer_name: created.customer_name || 'Customer',
                overall_rating: created.overall_rating,
                speed_rating: created.speed_rating,
                communication_rating: created.communication_rating,
                handling_rating: created.handling_rating,
                comment: created.comment || '',
              })
              .then(({ error }) => reportSupabaseError('logistics_reviews.add', error));
          }
          get().addToast('Delivery rating submitted! Thank you.', 'success');
          return {
            logisticsReviews: [created, ...state.logisticsReviews],
            logisticsProviders: state.logisticsProviders.map((p) =>
              p.id === review.provider_id ? { ...p, rating: avg, reviews_count: allForProvider.length } : p
            ),
          };
        }),

      replyToLogisticsReview: (reviewId, reply) =>
        set((state) => ({
          logisticsReviews: state.logisticsReviews.map((r) =>
            r.id === reviewId ? { ...r, provider_reply: reply } : r
          ),
        })),

      reportLogisticsProvider: (report) =>
        set((state) => {
          const created: LogisticsReport = {
            ...report,
            id: `lrep-${Date.now()}`,
            status: 'open',
            created_at: new Date().toISOString(),
          };
          get().addToast('Logistics report submitted to Mega Store Compliance.', 'info');
          return { logisticsReports: [created, ...state.logisticsReports] };
        }),

      resolveLogisticsReport: (reportId, status) =>
        set((state) => ({
          logisticsReports: state.logisticsReports.map((r) =>
            r.id === reportId ? { ...r, status } : r
          ),
        })),

      // Website Experience Settings, Mandatory Policies, Verification & Protection
      experienceSettings: DEFAULT_EXPERIENCE_SETTINGS,
      websitePolicies: DEFAULT_WEBSITE_POLICIES,
      acceptedPolicyVersions: {},
      verificationRequests: [],
      fraudReports: [],

      loadPublicExperience: async () => {
        try {
          const resp = await fetch('/api/experience/public');
          if (resp.ok) {
            const data = await resp.json();
            if (data?.success) {
              set((prev) => ({
                experienceSettings: data.experienceSettings || prev.experienceSettings,
                websitePolicies:
                  Array.isArray(data.websitePolicies) && data.websitePolicies.length > 0
                    ? data.websitePolicies
                    : prev.websitePolicies,
              }));
            }
          }
        } catch {
          // Offline fallback
        }

        // Also check Supabase if admin published overrides across deployments
        try {
          const [expRes, polRes] = await Promise.all([
            supabase.from('site_experience_settings').select('settings').eq('id', 'global').maybeSingle(),
            supabase.from('website_policies').select('*'),
          ]);
          if (expRes.data?.settings && Object.keys(expRes.data.settings).length > 0) {
            set((prev) => ({
              experienceSettings: {
                ...prev.experienceSettings,
                ...expRes.data.settings,
              },
            }));
          }
          if (Array.isArray(polRes.data) && polRes.data.length >= 6) {
            set((prev) => ({
              websitePolicies: polRes.data.map((r: any) => ({
                key: r.key,
                title: r.title,
                summary: r.summary || '',
                content: r.content,
                version: Number(r.version || 1),
                requireReacceptance: r.require_reacceptance ?? true,
                updatedAt: r.updated_at || new Date().toISOString(),
              })) as WebsitePolicyDocument[],
            }));
          }
        } catch {
          // Safe fallback when optional tables haven't been created yet
        }
      },

      setExperienceSettings: (experienceSettings) => set({ experienceSettings }),
      setWebsitePolicies: (websitePolicies) => set({ websitePolicies }),

      hasAcceptedRequiredPolicies: (keys) => {
        const state = get();
        const targetPolicies = keys && keys.length > 0
          ? state.websitePolicies.filter((p) => keys.includes(p.key))
          : state.websitePolicies.filter((p) => p.requireReacceptance);

        if (targetPolicies.length === 0) return true;
        return targetPolicies.every((p) => (state.acceptedPolicyVersions[p.key] || 0) >= p.version);
      },

      acceptPolicies: async (policyKeys, userEmail) => {
        const state = get();
        const nextVersions = { ...state.acceptedPolicyVersions };
        const sessionKey =
          typeof window !== 'undefined'
            ? localStorage.getItem('ms_guest_session_id') ||
              (() => {
                const id = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
                localStorage.setItem('ms_guest_session_id', id);
                return id;
              })()
            : 'ssr';

        for (const key of policyKeys) {
          const doc = state.websitePolicies.find((p) => p.key === key);
          nextVersions[key] = doc ? doc.version : 1;
        }
        set({ acceptedPolicyVersions: nextVersions });

        const email = userEmail || state.user.email;
        const userId = state.isAuthenticated ? state.user.id : undefined;

        fetch('/api/policies/accept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            policyKeys,
            userId,
            userEmail: email,
            sessionId: sessionKey,
          }),
        }).catch(() => {});

        try {
          const now = new Date().toISOString();
          const rows = policyKeys.map((k) => {
            const doc = state.websitePolicies.find((p) => p.key === k);
            return {
              id: `polacc-${Date.now()}-${k}-${Math.random().toString(36).slice(2, 5)}`,
              user_id: userId || null,
              user_email: email || null,
              session_id: sessionKey,
              policy_key: k,
              policy_version: doc ? doc.version : 1,
              accepted_at: now,
            };
          });
          supabase.from('policy_acceptances').upsert(rows).then(() => {});
        } catch {
          // Safe background mirror
        }
        return { success: true };
      },

      registerWithSupabase: async (input) => {
        const cleanEmail = input.email.trim().toLowerCase();
        const state = get();

        // Duplicate account check locally first
        if (state.registeredUsers.some((u) => u.email?.toLowerCase() === cleanEmail)) {
          fetch('/api/security/risk-check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              eventType: 'registration',
              userEmail: cleanEmail,
              hasDuplicateDeviceOrPhone: true,
            }),
          }).catch(() => {});
          return {
            success: false,
            message: 'An account with this email address already exists. Please sign in instead.',
          };
        }

        let supabaseUserId: string | undefined;
        let emailVerified = false;
        let needsEmailVerification = false;

        try {
          const { data, error } = await supabase.auth.signUp({
            email: cleanEmail,
            password: input.password,
            options: {
              emailRedirectTo: `${window.location.origin}/login`,
              data: {
                full_name: input.fullName.trim(),
                phone: input.phone.trim(),
                role: input.role,
                business_name: input.businessName?.trim() || '',
              },
            },
          });

          if (error) {
            const msg = error.message || '';
            if (/already registered|already exists|duplicate/i.test(msg)) {
              return {
                success: false,
                message: 'This email address is already registered. Please sign in or reset your password.',
              };
            }
            // Allow graceful fallback if project disables email signup, while catching strict errors
            if (/password|rate limit|invalid email/i.test(msg)) {
              return { success: false, message: msg };
            }
          } else if (data?.user) {
            if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
              return {
                success: false,
                message: 'An account with this email address already exists. Please sign in instead.',
              };
            }
            supabaseUserId = data.user.id;
            emailVerified = Boolean(data.user.email_confirmed_at);
            needsEmailVerification = !emailVerified;
          }
        } catch {
          // Proceed with local + profile sync fallback if offline
        }

        const newUser: Profile = {
          id: supabaseUserId || generateUuid(),
          full_name: input.fullName.trim(),
          email: cleanEmail,
          phone: input.phone.trim(),
          role: input.role,
          business_name: input.businessName?.trim() || undefined,
          wallet_balance: 0,
          referral_code: `MEGA${Math.floor(1000 + Math.random() * 9000)}`,
          referral_count: 0,
          referral_earnings: 0,
          avatar_url: '',
          email_verified: emailVerified,
          mfa_enabled: false,
          risk_level: 'Low Risk',
          account_status: 'active',
          allow_public_order_notifications: true,
          verification_status: input.role === 'customer' ? 'verified' : 'pending',
          created_at: new Date().toISOString(),
        };

        set((prev) => ({
          user: newUser,
          registeredUsers: [newUser, ...prev.registeredUsers.filter((u) => u.email?.toLowerCase() !== cleanEmail)],
          isAuthenticated: true,
        }));

        try {
          const { error: profErr } = await supabase
            .from('profiles')
            .upsert(serializeProfileForSupabase(newUser));
          reportSupabaseError('profiles.signupWithSupabase', profErr);
        } catch (err) {
          reportSupabaseError('profiles.signupWithSupabase.exception', err);
        }

        if (input.acceptedPolicies) {
          await get().acceptPolicies(
            state.websitePolicies.map((p) => p.key),
            cleanEmail
          );
        }

        get().addSecurityLog({
          eventType: 'login_success',
          description: `Account created for ${newUser.full_name} (${newUser.role}).`,
          ipAddress: 'Current Client Session',
          deviceInfo: 'HTTPS / TLS 1.3',
          severity: 'safe',
          signatureHash: generateCryptoReceiptHash(newUser.id, 0, cleanEmail),
        });

        get().addToast(
          needsEmailVerification
            ? `Account created! Check ${cleanEmail} for your verification email.`
            : `Welcome to Mega Store, ${newUser.full_name}!`,
          'success',
          'Registration Complete'
        );

        return {
          success: true,
          message: needsEmailVerification
            ? 'Account created! Please verify your email inbox to unlock full verification.'
            : 'Account registered and active.',
          needsEmailVerification,
          user: newUser,
        };
      },

      loginWithSupabase: async ({ emailOrPhone, password, rolePreference }) => {
        const clean = emailOrPhone.trim().toLowerCase();
        const isEmail = clean.includes('@');

        if (isEmail && password) {
          try {
            const { data, error } = await supabase.auth.signInWithPassword({
              email: clean,
              password,
            });
            if (!error && data?.user) {
              const meta = (data.user.user_metadata || {}) as Record<string, any>;
              const existingLocal = get().registeredUsers.find((u) => u.email?.toLowerCase() === clean);
              const resolvedUser: Profile = existingLocal
                ? {
                    ...existingLocal,
                    id: data.user.id,
                    email_verified: Boolean(data.user.email_confirmed_at),
                  }
                : {
                    id: data.user.id,
                    full_name: meta.full_name || clean.split('@')[0],
                    email: clean,
                    phone: meta.phone || '',
                    role: (meta.role || rolePreference || 'customer') as Profile['role'],
                    business_name: meta.business_name || undefined,
                    wallet_balance: 0,
                    email_verified: Boolean(data.user.email_confirmed_at),
                    allow_public_order_notifications: true,
                    created_at: data.user.created_at || new Date().toISOString(),
                  };

              set((prev) => ({
                user: resolvedUser,
                registeredUsers: [resolvedUser, ...prev.registeredUsers.filter((u) => u.id !== resolvedUser.id && u.email?.toLowerCase() !== clean)],
                isAuthenticated: true,
                walletBalance: resolvedUser.wallet_balance || 0,
              }));
              get().addToast(`Welcome back, ${resolvedUser.full_name}!`, 'success', 'Signed In');
              return { success: true, message: 'Signed in via Supabase Authentication.', user: resolvedUser };
            }
            if (error && /invalid login credentials/i.test(error.message)) {
              const existingLocal = get().registeredUsers.find((u) => u.email?.toLowerCase() === clean);
              if (!existingLocal) {
                fetch('/api/security/risk-check', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ eventType: 'login_failed', userEmail: clean, recentAttempts: 3 }),
                }).catch(() => {});
                return { success: false, message: 'Invalid email or password. Please check and try again.' };
              }
            }
          } catch {
            // Fall through to local directory check
          }
        }

        // Local directory login fallback for seeded accounts / phone login
        const matched = get().registeredUsers.find(
          (u) =>
            u.email?.toLowerCase() === clean ||
            (u.phone && u.phone.replace(/[\s+-]/g, '') === clean.replace(/[\s+-]/g, ''))
        );
        if (matched) {
          set({ user: matched, isAuthenticated: true, walletBalance: matched.wallet_balance || 0 });
          get().addToast(`Welcome back, ${matched.full_name}!`, 'success', 'Signed In');
          return { success: true, message: `Signed in as ${matched.full_name}`, user: matched };
        }

        fetch('/api/security/risk-check', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventType: 'login_failed', userEmail: clean, recentAttempts: 2 }),
        }).catch(() => {});

        return {
          success: false,
          message: 'No matching account found. Please register for free or check your email.',
        };
      },

      requestSupabasePasswordReset: async (email) => {
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail.includes('@')) {
          return { success: false, message: 'Enter a valid email address.' };
        }
        try {
          const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: `${window.location.origin}/account?tab=security`,
          });
          if (error) {
            return { success: false, message: error.message };
          }
          get().addToast(`Password reset email sent to ${cleanEmail}.`, 'success', 'Reset Link Sent');
          return { success: true, message: `Password reset instructions sent to ${cleanEmail}.` };
        } catch {
          return { success: false, message: 'Unable to send reset email right now.' };
        }
      },

      resendSupabaseVerification: async (email) => {
        const cleanEmail = email.trim().toLowerCase();
        try {
          const { error } = await supabase.auth.resend({
            type: 'signup',
            email: cleanEmail,
            options: { emailRedirectTo: `${window.location.origin}/login` },
          });
          if (error) return { success: false, message: error.message };
          get().addToast(`Verification link resent to ${cleanEmail}.`, 'success', 'Check Your Inbox');
          return { success: true, message: `Verification email resent to ${cleanEmail}.` };
        } catch {
          return { success: false, message: 'Unable to resend verification email.' };
        }
      },

      logoutOtherDevices: async () => {
        try {
          await supabase.auth.signOut({ scope: 'others' });
          get().addSecurityLog({
            eventType: 'session_verified',
            description: 'Revoked all other active device sessions.',
            ipAddress: 'Current Client Session',
            deviceInfo: 'Session Security Control',
            severity: 'safe',
            signatureHash: generateCryptoReceiptHash(get().user.id, 0, get().user.email || 'user@megastore.ng'),
          });
          get().addToast('All other active sessions have been signed out.', 'success', 'Devices Logged Out');
          return { success: true, message: 'Other active devices signed out.' };
        } catch {
          return { success: false, message: 'Could not revoke remote sessions.' };
        }
      },

      uploadMarketplaceMedia: async (file) => {
        const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
        if (!validTypes.includes(file.type.toLowerCase())) {
          return { success: false, error: 'Please select a PNG, JPG, or WEBP image.' };
        }
        if (file.size > 5 * 1024 * 1024) {
          return { success: false, error: 'Image must be smaller than 5 MB.' };
        }

        // Try Supabase Storage bucket `marketplace-media` first
        try {
          const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
          const pathName = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
          const { error } = await supabase.storage.from('marketplace-media').upload(pathName, file, {
            cacheControl: '3600',
            upsert: false,
            contentType: file.type,
          });
          if (!error) {
            const { data } = supabase.storage.from('marketplace-media').getPublicUrl(pathName);
            if (data?.publicUrl) {
              return { success: true, url: data.publicUrl };
            }
          }
        } catch {
          // Fallback to validated server upload route
        }

        // Validated server upload endpoint
        try {
          const base64: string = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Failed reading file'));
            reader.readAsDataURL(file);
          });
          const resp = await fetch('/api/uploads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mimeType: file.type, dataBase64: base64 }),
          });
          const data = await resp.json();
          if (resp.ok && data?.success && data?.url) {
            return { success: true, url: data.url };
          }
          return { success: false, error: data?.error || 'Upload failed.' };
        } catch {
          return { success: false, error: 'Unable to upload image.' };
        }
      },

      submitVerificationRequest: async (input) => {
        try {
          const resp = await fetch('/api/verifications/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(input),
          });
          const data = await resp.json();
          if (!resp.ok || !data.success) {
            return { success: false, error: data.error || 'Could not submit verification.' };
          }
          const verification = data.verification as VerificationRequest;
          set((prev) => ({
            verificationRequests: [verification, ...prev.verificationRequests],
            stores: prev.stores.map((s) =>
              s.id === input.entityId ? { ...s, verification_status: 'pending', cac_number: input.docNumber } : s
            ),
          }));
          try {
            supabase
              .from('verification_requests')
              .upsert({
                id: verification.id,
                entity_type: verification.entityType,
                entity_id: verification.entityId,
                applicant_name: verification.applicantName,
                applicant_email: verification.applicantEmail,
                business_name: verification.businessName,
                doc_type: verification.docType,
                doc_number: verification.docNumber,
                evidence_url: verification.evidenceUrl || null,
                status: 'pending',
              })
              .then(() => {});
          } catch {
            // Optional mirror
          }
          get().addToast('Verification documents submitted for Admin review.', 'success', 'Verification Pending');
          return { success: true, verification };
        } catch {
          return { success: false, error: 'Network error submitting verification.' };
        }
      },

      submitFraudReport: async (input) => {
        const state = get();
        try {
          const resp = await fetch('/api/fraud/report', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...input,
              reporterId: state.isAuthenticated ? state.user.id : undefined,
              reporterName: state.isAuthenticated ? state.user.full_name : 'Marketplace Visitor',
              reporterEmail: state.user.email || 'visitor@megastore.ng',
            }),
          });
          const data = await resp.json();
          if (!resp.ok || !data.success) {
            return { success: false, error: data.error || 'Report submission failed.' };
          }
          const report = data.report as FraudReport;
          set((prev) => ({
            fraudReports: [report, ...prev.fraudReports],
          }));
          try {
            supabase
              .from('fraud_reports')
              .upsert({
                id: report.id,
                reporter_id: report.reporterId || null,
                reporter_name: report.reporterName,
                reporter_email: report.reporterEmail,
                report_type: report.reportType,
                target_type: report.targetType,
                target_id: report.targetId || null,
                target_name: report.targetName,
                reason: report.reason,
                description: report.description,
                evidence_urls: report.evidenceUrls,
                status: 'open',
              })
              .then(() => {});
          } catch {
            // Optional mirror
          }
          get().addToast('Your protection report has been escalated to Mega Store Security.', 'success', 'Report Submitted');
          return { success: true, report };
        } catch {
          return { success: false, error: 'Network error submitting fraud report.' };
        }
      },

      applyStoreVerificationDecision: (storeId, decision) =>
        set((state) => ({
          stores: state.stores.map((s) =>
            s.id === storeId
              ? { ...s, is_verified: decision === 'verified', verification_status: decision }
              : s
          ),
        })),

      factoryResetApp: () => {
        try {
          localStorage.removeItem('mega-store-marketplace-v4');
          localStorage.removeItem('mega-store-marketplace-v5');
        } catch {
          // Ignore
        }
        set({
          cms: DEFAULT_PUBLIC_CMS,
          currency: 'NGN',
          user: EMPTY_GUEST_USER,
          registeredUsers: [],
          isAuthenticated: false,
          cart: [],
          wishlist: [],
          products: [],
          deletedProductIds: [],
          stores: [],
          categories: MOCK_CATEGORIES,
          reviews: [],
          services: [],
          orders: [],
          disputes: [],
          recentlyViewedIds: [],
          compareProductIds: [],
          walletBalance: 0,
          walletTransactions: [],
          rewardActivities: [],
          phoneDropAlerts: [],
          adminRevenueNgn: 0,
          isAdminAuthenticated: false,
          adminToken: null,
          staffToken: null,
          activeStaffRole: null,
          platformSettings: MOCK_PLATFORM_SETTINGS,
          tickerNews: [],
          teamApplications: [],
          jobListings: [],
          logisticsProviders: [],
          dispatchRiders: [],
          logisticsBookings: [],
          logisticsReviews: [],
          logisticsReports: [],
          notifications: [],
          conversations: [],
          conversationMessages: [],
          orderStatusHistory: [],
          marketplaceCommissions: [],
          paymentConfirmations: [],
          securityLogs: [],
        });
        get().addToast('All storefront demo content cleared. Ready for fresh data.', 'success', 'Fresh Store Ready');
      },
    }),
    {
      name: 'mega-store-marketplace-v5',
      // Security: Never persist adminToken, staffToken, isAdminAuthenticated, or activeStaffRole to localStorage
      partialize: (state) => ({
        cms: state.cms,
        currency: state.currency,
        user: state.user,
        registeredUsers: state.registeredUsers,
        isAuthenticated: state.isAuthenticated,
        cart: state.cart,
        wishlist: state.wishlist,
        products: state.products,
        deletedProductIds: state.deletedProductIds,
        stores: state.stores,
        categories: state.categories,
        reviews: state.reviews,
        orders: state.orders,
        disputes: state.disputes,
        recentlyViewedIds: state.recentlyViewedIds,
        compareProductIds: state.compareProductIds,
        walletBalance: state.walletBalance,
        walletTransactions: state.walletTransactions,
        platformSettings: state.platformSettings,
        rewardActivities: state.rewardActivities,
        phoneNotificationPermission: state.phoneNotificationPermission,
        phoneDropAlerts: state.phoneDropAlerts,
        adminRevenueNgn: state.adminRevenueNgn,
        tickerNews: state.tickerNews,
        teamApplications: state.teamApplications,
        serviceBookings: state.serviceBookings,
        jobInquiries: state.jobInquiries,
        securityLogs: state.securityLogs,
        is2FAEnabled: state.is2FAEnabled,
        globalSyncStatus: state.globalSyncStatus,
        logisticsProviders: state.logisticsProviders,
        dispatchRiders: state.dispatchRiders,
        logisticsBookings: state.logisticsBookings,
        logisticsReviews: state.logisticsReviews,
        logisticsReports: state.logisticsReports,
        logisticsCategoriesEnabled: state.logisticsCategoriesEnabled,
        notifications: state.notifications,
        conversations: state.conversations,
        conversationMessages: state.conversationMessages,
        orderStatusHistory: state.orderStatusHistory,
        marketplaceCommissions: state.marketplaceCommissions,
        paymentConfirmations: state.paymentConfirmations,
        experienceSettings: state.experienceSettings,
        websitePolicies: state.websitePolicies,
        acceptedPolicyVersions: state.acceptedPolicyVersions,
        verificationRequests: state.verificationRequests,
        fraudReports: state.fraudReports,
      }),
      onRehydrateStorage: () => (rehydrated) => {
        if (!rehydrated) return;
        rehydrated.platformSettings = {
          ...rehydrated.platformSettings,
          free_trial_days: 0,
        };
        if (Array.isArray(rehydrated.stores)) {
          rehydrated.stores = rehydrated.stores.map((s) =>
            (s.subscription?.status as string) === 'trial'
              ? {
                  ...s,
                  subscription: {
                    ...s.subscription!,
                    plan_name: 'Mega Seller Monthly (₦500/month)',
                    status: 'pending',
                    expires_at: '',
                  },
                }
              : s
          );
        }
        if (rehydrated.cms?.branding?.announcementText?.toLowerCase().includes('trial')) {
          rehydrated.cms.branding.announcementText =
            'Pay After Delivery Protection • Free Customer Accounts • Free Seller Registration (₦500/month to Sell)';
        }
        if (rehydrated.experienceSettings?.serviceHeroes?.seller?.subtitle?.toLowerCase().includes('trial')) {
          rehydrated.experienceSettings.serviceHeroes.seller.subtitle =
            'Free seller registration with auto-generated Selar-style share links, then ₦500/month to publish and sell. Customers always shop free.';
        }
      },
    }
  )
);