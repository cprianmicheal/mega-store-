export interface DigitalFulfillment {
  id: string;
  productId: string;
  title: string;
  licenseKey: string;
  downloadUrl: string;
  accessCode: string;
  fileFormat: string;
  fileSize: string;
  issuedAt: string;
  status: 'active' | 'revoked';
}

export interface SecurityActivityLog {
  id: string;
  timestamp: string;
  eventType:
    | 'login_success'
    | 'session_verified'
    | 'db_sync_verified'
    | 'escrow_lock'
    | 'order_crypto_hash'
    | '2fa_challenge'
    | 'payout_auth'
    | 'digital_license_generated';
  description: string;
  ipAddress: string;
  deviceInfo: string;
  severity: 'safe' | 'notice' | 'warning';
  signatureHash: string;
}

export type UserRole = 'customer' | 'seller' | 'logistics_provider' | 'service_provider' | 'admin';

export type CurrencyCode =
  | 'NGN'
  | 'USD'
  | 'GBP'
  | 'EUR'
  | 'GHS'
  | 'KES'
  | 'ZAR'
  | 'CAD'
  | 'AED'
  | 'JPY'
  | 'CNY';

export interface CurrencyConfig {
  code: CurrencyCode;
  symbol: string;
  name: string;
  rateAgainstNGN: number;
  flag: string;
}

export interface BankAccountDetails {
  bank_name: string;
  account_number: string;
  account_name: string;
  is_verified?: boolean;
}

export interface RewardActivity {
  id: string;
  user_id: string;
  type:
    | 'referral_signup'
    | 'referral_order_commission'
    | 'sales_payout'
    | 'cashback'
    | 'daily_streak'
    | 'vip_milestone';
  title: string;
  description: string;
  amount: number;
  status: 'available' | 'claimed' | 'pending';
  date: string;
  reference?: string;
}

export interface ConnectedPaymentGateways {
  paystack_enabled?: boolean;
  paystack_subaccount_code?: string;
  monnify_enabled?: boolean;
  monnify_subaccount_code?: string;
  bank_transfer_enabled?: boolean;
  bank_name?: string;
  account_number?: string;
  account_name?: string;
  primary_gateway?: 'paystack' | 'monnify' | 'bank_transfer';
  is_verified?: boolean;
}

export interface ServiceBookingMessage {
  id: string;
  service_id: string;
  service_title: string;
  provider_name: string;
  provider_phone?: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  preferred_date: string;
  service_address: string;
  service_notes: string;
  estimated_fee: number;
  status: 'pending' | 'accepted' | 'contacted' | 'completed';
  created_at: string;
}

export interface JobInquiryMessage {
  id: string;
  job_id: string;
  job_title: string;
  poster_name: string;
  poster_contact?: string;
  applicant_name: string;
  applicant_phone: string;
  applicant_email: string;
  resume_notes: string;
  portfolio_url?: string;
  status: 'new' | 'reviewed' | 'contacted';
  created_at: string;
}

export interface Profile {
  id: string;
  email?: string;
  full_name: string;
  avatar_url?: string;
  role: UserRole;
  phone?: string;
  wallet_balance?: number;
  referral_code?: string;
  referred_by?: string;
  referral_count?: number;
  referral_earnings?: number;
  sales_earnings?: number;
  cashback_earnings?: number;
  claimed_rewards?: number;
  daily_streak?: number;
  last_daily_claim?: string;
  business_name?: string;
  business_address?: string;
  paystack_subaccount_code?: string;
  bank_details?: BankAccountDetails;
  connected_gateways?: ConnectedPaymentGateways;
  delivery_address?: string;
  is_seller_approved?: boolean;
  email_verified?: boolean;
  mfa_enabled?: boolean;
  risk_level?: SecurityRiskLevel;
  account_status?: 'active' | 'restricted' | 'suspended';
  allow_public_order_notifications?: boolean;
  verification_status?: 'unverified' | 'pending' | 'verified' | 'rejected';
  created_at: string;
}

export interface SellerSubscription {
  id: string;
  seller_id: string;
  store_id: string;
  plan_name: string;
  monthly_fee_ngn: number;
  status: 'pending' | 'active' | 'expired' | 'suspended';
  auto_renew: boolean;
  trial_started_at?: string;
  trial_ends_at?: string;
  expires_at: string;
  next_renewal_at?: string;
  last_paid_at?: string;
  revoked_at?: string;
  revoked_reason?: string;
  payment_history: Array<{
    id: string;
    reference: string;
    amount_ngn: number;
    gateway: string;
    status: 'paid' | 'failed' | 'manual' | 'revoked' | 'pending';
    note?: string;
    paid_at: string;
  }>;
}

export interface Store {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string;
  logo_url?: string;
  cover_url?: string;
  contact_email?: string;
  contact_phone?: string;
  whatsapp_number?: string;
  categories?: string[];
  delivery_fee?: number;
  delivery_eta?: string;
  delivery_locations?: string[];
  is_verified: boolean;
  is_approved?: boolean;
  verification_status?: 'pending' | 'verified' | 'rejected';
  cac_number?: string;
  rating?: number;
  reviews_count?: number;
  followers_count?: number;
  location?: string;
  status: 'active' | 'suspended' | 'pending';
  brand_color?: string;
  featured_category?: string;
  subscription?: SellerSubscription;
  created_at: string;
}

export interface ProductReview {
  id: string;
  product_id: string;
  store_id: string;
  customer_name: string;
  rating: number;
  comment: string;
  is_verified_purchase: boolean;
  created_at: string;
}

export interface Product {
  id: string;
  store_id: string;
  category_id?: string;
  category?: string;
  title: string;
  slug: string;
  description: string;
  price: number;
  currency?: CurrencyCode;
  discount_price?: number;
  stock: number;
  images: string[];
  sizes?: string[];
  colors?: string[];
  is_published: boolean;
  is_approved?: boolean;
  is_available?: boolean;
  is_featured?: boolean;
  is_boosted?: boolean;
  is_new_arrival?: boolean;
  paid_admin_fee?: number;
  is_flash_sale?: boolean;
  flash_sale_end?: string;
  rating?: number;
  reviews_count?: number;
  sales_count?: number;
  specifications?: Record<string, string>;
  tags?: string[];
  store?: Store;
  delivery_type?: 'doorstep' | 'pickup' | 'nationwide' | 'instant_digital';
  delivery_fee?: number;
  delivery_eta?: string;
  delivery_notes?: string;
  website_url?: string;
  listing_type?: 'product' | 'service' | 'job' | 'business_listing' | 'sales_agent';
  contact_whatsapp?: string;
  is_digital?: boolean;
  digital_download_url?: string;
  digital_license_type?:
    | 'single_license'
    | 'commercial_license'
    | 'lifetime_access'
    | 'instant_download'
    | 'api_credential';
  digital_file_size?: string;
  digital_file_format?: string;
  digital_access_instructions?: string;
  seller_username?: string;
  product_url?: string;
  previous_slugs?: string[];
  seller_agreed_price?: number;
  created_at: string;
}

export interface ServiceItem {
  id: string;
  provider_name: string;
  provider_avatar: string;
  title: string;
  category: string;
  description: string;
  price: number;
  pricing_unit: string;
  location: string;
  rating: number;
  reviews_count: number;
  is_verified: boolean;
  image: string;
  available_days: string[];
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedVariant?: string;
  selectedSize?: string;
  selectedColor?: string;
  buyerInstructions?: string;
}

export type SubOrderDeliveryStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export interface SellerSubOrder {
  id: string;
  order_id: string;
  order_number: string;
  store_id: string;
  store_name: string;
  seller_id: string;
  items: CartItem[];
  subtotal: number;
  delivery_fee: number;
  commission_fee: number;
  seller_net_amount: number;
  delivery_status: SubOrderDeliveryStatus;
  delivery_mode?: 'seller' | 'logistics_provider';
  logistics_booking_id?: string;
  logistics_provider_id?: string;
  is_pod?: boolean;
  pod_authorized_by_seller?: boolean;
  pod_amount_to_collect?: number;
  pod_collection_method?: 'Cash' | 'POS' | 'Verified Transfer';
  pod_collection_status?: 'none' | 'pending' | 'collected' | 'settled' | 'disputed';
  tracking_number?: string;
  courier_name?: string;
  estimated_delivery?: string;
  updated_at: string;
}

export interface OrderTimelineItem {
  status: string;
  title: string;
  description: string;
  timestamp: string;
  completed: boolean;
  current?: boolean;
}

export interface OrderAddress {
  street: string;
  city: string;
  lga?: string;
  state: string;
  instructions?: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id?: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  is_guest?: boolean;
  items: CartItem[];
  sub_orders?: SellerSubOrder[];
  status: 'pending_payment' | 'paid' | 'processing' | 'in_transit' | 'delivered' | 'cancelled';
  subtotal?: number;
  total_amount: number;
  delivery_fee: number;
  discount_amount: number;
  coupon_code?: string;
  platform_fee?: number;
  seller_payout_amount?: number;
  shipping_address: string | OrderAddress;
  delivery_instructions?: string;
  payment_method: 'paystack' | 'monnify' | 'wallet' | 'bank_transfer' | 'pay_on_delivery' | string;
  payment_reference?: string;
  payment_status: 'paid' | 'pending' | 'failed';
  delivery_mode?: 'seller' | 'logistics_provider';
  logistics_booking_id?: string;
  logistics_provider_id?: string;
  is_pod?: boolean;
  pod_amount_to_collect?: number;
  pod_collection_status?: 'none' | 'pending' | 'collected' | 'settled' | 'disputed';
  tracking_number?: string;
  courier_name?: string;
  delivery_code?: string;
  timeline: OrderTimelineItem[];
  digital_deliveries?: DigitalFulfillment[];
  escrow_status?: 'funds_held_in_escrow' | 'released_to_seller' | 'refunded';
  escrow_guarantee_id?: string;
  security_hash?: string;
  anti_fraud_score?: number;
  original_price_total?: number;
  seller_agreed_total?: number;
  customer_discount_total?: number;
  admin_earnings_ngn?: number;
  payment_confirmed_at?: string;
  confirmed_by?: string;
  allow_public_notification?: boolean;
  customer_city_state?: string;
  created_at: string;
}

export interface WalletTransaction {
  id: string;
  type: 'credit' | 'debit';
  amount: number;
  title: string;
  description?: string;
  reference: string;
  date: string;
  created_at?: string;
  status: 'completed' | 'pending';
}

export interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  status: 'open' | 'in_progress' | 'resolved';
  date: string;
  messages: { sender: 'user' | 'support'; text: string; time: string }[];
}

export interface Dispute {
  id: string;
  order_number: string;
  customer_name: string;
  store_name: string;
  reason: string;
  status: 'open' | 'reviewing' | 'resolved';
  amount: number;
  date: string;
}

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  title?: string;
  message: string;
  type: ToastType;
  duration?: number;
}

export interface PlatformSettings {
  subscription_price_ngn: number;
  free_trial_days: number;
  commission_enabled: boolean;
  commission_percent: number;
  base_platform_fee: number;
  listing_fee_ngn: number;
  payout_fee_ngn: number;
  high_value_threshold: number;
  high_value_fee_percent: number;
  auto_approve_first_time_sellers: boolean;
  auto_approve_products: boolean;
  admin_whatsapp_number: string;
  official_drop_phone?: string;
  admin_avatar_url: string;
  admin_name: string;
  admin_email: string;
  platform_location?: string;
  supabase_url?: string;
  supabase_anon_key?: string;
  paystack_public_key?: string;
}

export interface TeamMemberAccount {
  id: string;
  role: 'super_admin' | 'bookkeeper' | 'money_checker' | 'ad_manager';
  name: string;
  email: string;
  phone?: string;
  hasPin?: boolean;
  avatar_url?: string;
  route: string;
  status: 'active' | 'suspended';
  last_active?: string;
  description: string;
}

export interface TeamJobApplication {
  id: string;
  applicant_name: string;
  email: string;
  whatsapp: string;
  desired_role: 'bookkeeper' | 'money_checker' | 'ad_manager' | 'customer_support' | 'sales_agent';
  experience_summary: string;
  remote_readiness: string;
  portfolio_url?: string;
  status: 'pending' | 'accepted' | 'rejected';
  submitted_at: string;
  assigned_pin?: string;
}

export interface VideoAdvertisement {
  id: string;
  title: string;
  description: string;
  video_url: string;
  poster_url?: string;
  creator_name: string;
  creator_id?: string;
  duration_days: number;
  status: 'active' | 'scheduled' | 'completed' | 'paused';
  target_url?: string;
  social_media_link?: string;
  start_date: string;
  end_date: string;
  views_count: number;
  clicks_count: number;
  daily_auto_post: boolean;
  budget?: number;
  currency?: CurrencyCode;
  created_at: string;
}

export interface TickerNewsItem {
  id: string;
  title: string;
  content: string;
  category: 'announcement' | 'deals' | 'flash_update' | 'financial';
  is_active: boolean;
  created_at: string;
}

export interface PhoneDropAlert {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  recipientPhone: string;
  channel: 'SMS' | 'WHATSAPP' | 'PUSH';
  productTitle?: string;
  productPrice?: number;
  productSlug?: string;
  productImage?: string;
  locationTag?: string;
  delivered: boolean;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  is_active: boolean;
}

export interface PublicCmsConfig {
  themeName: string;
  colors: {
    primary: string;
    secondary: string;
    headerBg: string;
    footerBg: string;
    background: string;
    text: string;
    buttonBg: string;
    navBg: string;
    promoBg: string;
  };
  branding: {
    siteName: string;
    tagline: string;
    logoUrl: string;
    faviconUrl: string;
    announcementText: string;
    announcementLink: string;
    showAnnouncement: boolean;
    supportEmail: string;
    supportPhone: string;
    footerAbout: string;
    footerAddress: string;
    footerCopyright: string;
  };
  banners: Array<{
    id: string;
    title: string;
    subtitle: string;
    ctaText: string;
    ctaLink: string;
    imageUrl: string;
    badgeText?: string;
    startDate?: string;
    endDate?: string;
    isActive: boolean;
    position: number;
  }>;
  campaigns: Array<{
    id: string;
    festival: string;
    headline: string;
    description: string;
    bannerImageUrl: string;
    accentColor: string;
    ctaText: string;
    ctaLink: string;
    startDate?: string;
    endDate?: string;
    isActive: boolean;
  }>;
  sections: Array<{
    id: string;
    type: string;
    title: string;
    subtitle?: string;
    isVisible: boolean;
    position: number;
    bgColor?: string;
  }>;
  savedThemePresets?: Array<{ id: string; name: string; colors: PublicCmsConfig['colors'] }>;
  updatedAt?: string;
}

export interface PublicPaymentGateway {
  provider: 'paystack' | 'monnify' | 'bank_transfer';
  displayName: string;
  isDefault: boolean;
  publicKey: string;
  contractCode?: string;
  publicInstructions?: {
    instructionsText?: string;
    bankLabel?: string;
  };
}

// ============================================================================
// NATIONAL LOGISTICS, DISPATCH & DELIVERY SYSTEM TYPES
// ============================================================================
export interface LogisticsDocument {
  id: string;
  doc_type: 'CAC / Business Registration' | 'Valid Government ID' | 'Vehicle Registration & Plate' | 'Goods-in-Transit Insurance / Permit';
  doc_number?: string;
  file_url?: string;
  verification_status: 'pending' | 'approved' | 'rejected';
  uploaded_at: string;
}

export interface LogisticsCoverage {
  id: string;
  coverage_scope: 'within_city' | 'within_state' | 'interstate' | 'nationwide';
  origin_state: string;
  origin_lga?: string;
  destination_state?: string;
  destination_lga?: string;
  estimated_eta: string;
  is_active: boolean;
}

export interface InterstateRouteRate {
  id: string;
  origin_state: string;
  destination_state: string;
  price_ngn: number;
  estimated_eta: string;
}

export interface LogisticsPricing {
  within_city_price?: number;
  within_state_price?: number;
  per_km_rate?: number;
  per_kg_rate?: number;
  express_fee?: number;
  same_day_fee?: number;
  scheduled_fee?: number;
  interstate_routes: InterstateRouteRate[];
}

export interface LogisticsProvider {
  id: string;
  owner_id: string;
  full_name: string;
  company_name: string;
  slug: string;
  email: string;
  phone: string;
  whatsapp_number: string;
  logo_url?: string;
  profile_photo_url?: string;
  cover_url?: string;
  description: string;
  address: string;
  state: string;
  lga: string;
  city: string;
  categories: string[];
  vehicle_types: string[];
  working_hours: string;
  website_url?: string;
  social_links?: {
    instagram?: string;
    facebook?: string;
    x?: string;
  };
  is_independent_rider: boolean;
  supports_same_day: boolean;
  supports_interstate: boolean;
  supports_pod: boolean;
  is_verified: boolean;
  verification_status: 'pending' | 'verified' | 'rejected' | 'suspended';
  status: 'active' | 'suspended' | 'pending';
  rating: number;
  reviews_count: number;
  completed_deliveries: number;
  estimated_delivery_time: string;
  service_coverage: LogisticsCoverage[];
  pricing: LogisticsPricing;
  documents: LogisticsDocument[];
  created_at: string;
}

export interface DispatchRider {
  id: string;
  provider_id: string;
  full_name: string;
  phone: string;
  avatar_url?: string;
  vehicle_type: string;
  plate_number: string;
  state: string;
  lga: string;
  is_available: boolean;
  is_verified: boolean;
  assigned_count: number;
  created_at: string;
}

export interface LogisticsTrackingEvent {
  id: string;
  status: string;
  location: string;
  note: string;
  timestamp: string;
}

export interface ProofOfDelivery {
  photo_url?: string;
  recipient_signature?: string;
  otp_verified: boolean;
  delivered_to_name?: string;
  delivered_at: string;
}

export interface LogisticsBooking {
  id: string;
  booking_reference: string;
  tracking_number: string;
  order_id?: string;
  sub_order_id?: string;
  provider_id: string;
  provider_name: string;
  customer_id?: string;
  requester_role: 'customer' | 'seller';
  requester_name: string;
  requester_phone: string;
  requester_email?: string;
  pickup_state: string;
  pickup_lga: string;
  pickup_address: string;
  pickup_contact_name?: string;
  pickup_contact_phone?: string;
  delivery_state: string;
  delivery_lga: string;
  delivery_address: string;
  recipient_name: string;
  recipient_phone: string;
  package_type: string;
  package_description: string;
  weight_bracket: string;
  dimensions?: string;
  urgency: 'Standard' | 'Express' | 'Same-Day' | 'Scheduled';
  preferred_pickup_date: string;
  notes?: string;
  pricing_mode: 'fixed' | 'quote_required';
  quoted_fee_ngn?: number;
  confirmed_fee_ngn?: number;
  is_pod: boolean;
  pod_authorized_by_seller: boolean;
  pod_amount_to_collect: number;
  pod_collection_method?: 'Cash' | 'POS' | 'Verified Transfer';
  pod_collection_status: 'none' | 'pending' | 'collected' | 'settled' | 'disputed';
  booking_status: 'requested' | 'quoted' | 'accepted' | 'confirmed' | 'rejected' | 'cancelled' | 'completed';
  shipment_status: string;
  assigned_rider_id?: string;
  assigned_rider_name?: string;
  delivery_otp: string;
  proof_of_delivery?: ProofOfDelivery;
  tracking_events: LogisticsTrackingEvent[];
  created_at: string;
  updated_at: string;
}

export interface LogisticsReview {
  id: string;
  provider_id: string;
  booking_id: string;
  customer_name: string;
  overall_rating: number;
  speed_rating: number;
  communication_rating: number;
  handling_rating: number;
  comment: string;
  provider_reply?: string;
  created_at: string;
}

export interface LogisticsReport {
  id: string;
  provider_id: string;
  provider_name: string;
  booking_id?: string;
  reporter_name: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewing' | 'resolved';
  created_at: string;
}

export interface UserNotification {
  id: string;
  userId?: string;
  customerEmail?: string;
  type?: 'order' | 'message' | 'logistics' | 'system';
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface CustomerConversation {
  id: string;
  customer_id?: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  order_id?: string;
  order_number?: string;
  last_message: string;
  last_message_at: string;
  unread_admin_count: number;
  unread_customer_count: number;
  status: 'open' | 'resolved';
  created_at: string;
}

export interface ConversationMessage {
  id: string;
  conversation_id: string;
  sender_role: 'admin' | 'customer' | 'system';
  sender_name: string;
  body: string;
  template_type?: string;
  delivery_status: 'sent' | 'delivered' | 'read';
  created_at: string;
}

export interface OrderStatusHistoryItem {
  id: string;
  order_id: string;
  order_number: string;
  status: string;
  note: string;
  changed_by: string;
  created_at: string;
}

export interface MarketplaceCommissionRecord {
  id: string;
  order_id: string;
  order_number: string;
  seller_id: string;
  store_name: string;
  original_price_total: number;
  seller_agreed_total: number;
  customer_selling_total: number;
  customer_discount_total: number;
  admin_earnings_ngn: number;
  status: 'pending' | 'earned' | 'cancelled';
  created_at: string;
}

export interface PaymentConfirmationRecord {
  id: string;
  order_id: string;
  order_number: string;
  amount_ngn: number;
  method: string;
  confirmed_by: string;
  note?: string;
  confirmed_at: string;
}

export interface JobListing {
  id: string;
  title: string;
  company_name: string;
  location: string;
  employment_type: 'Full-Time' | 'Part-Time' | 'Remote' | 'Commission / Agent';
  compensation: string;
  description: string;
  requirements: string[];
  posted_at: string;
}

export type SecurityRiskLevel = 'Low Risk' | 'Medium Risk' | 'High Risk' | 'Critical Risk';

export interface ServiceHeroEntry {
  key: 'customer' | 'seller' | 'logistics' | 'services' | 'registration';
  label: string;
  imageUrl: string;
  title: string;
  subtitle: string;
  ctaText: string;
  updatedAt: string;
}

export interface UploadedMediaItem {
  id: string;
  label: string;
  url: string;
  assignedTo?: ServiceHeroEntry['key'] | 'loading_logo' | 'general';
  createdAt: string;
}

export interface WebsiteExperienceSettings {
  loadingScreen: {
    enabled: boolean;
    logoUrl: string;
    message: string;
    subMessage: string;
    rotationSpeedSec: number;
    minDurationMs: number;
    maxDurationMs: number;
    showOncePerSession: boolean;
    ringColor: string;
    backgroundColor: string;
  };
  serviceHeroes: Record<ServiceHeroEntry['key'], ServiceHeroEntry>;
  uploadedMediaRegistry: UploadedMediaItem[];
  registrationPage: {
    headline: string;
    subheadline: string;
    defaultRole: 'customer' | 'seller' | 'logistics_provider' | 'service_provider';
    enabledRoles: Array<'customer' | 'seller' | 'logistics_provider' | 'service_provider'>;
    requireEmailVerification: boolean;
    showBenefitsList: boolean;
  };
  liveOrderNotifications: {
    enabled: boolean;
    pauseGlobalFeed: boolean;
    position: 'bottom-left' | 'bottom-right';
    displayDurationMs: number;
    intervalMs: number;
    requireCustomerConsent: boolean;
    hidePiiStrictly: boolean;
  };
  updatedAt: string;
}

export interface WebsitePolicyDocument {
  key:
    | 'general_terms'
    | 'privacy_policy'
    | 'buyer_policy'
    | 'seller_policy'
    | 'logistics_policy'
    | 'refund_policy';
  title: string;
  summary: string;
  content: string;
  version: number;
  requireReacceptance: boolean;
  updatedAt: string;
}

export interface PolicyAcceptanceRecord {
  id: string;
  userId?: string;
  userEmail?: string;
  sessionId?: string;
  policyKey: string;
  policyVersion: number;
  acceptedAt: string;
}

export interface VerificationRequest {
  id: string;
  entityType: 'seller' | 'logistics_provider' | 'service_provider';
  entityId: string;
  applicantName: string;
  applicantEmail: string;
  businessName: string;
  docType: string;
  docNumber: string;
  evidenceUrl?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewNotes?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface FraudReport {
  id: string;
  reporterId?: string;
  reporterName: string;
  reporterEmail: string;
  reportType: 'seller' | 'buyer' | 'product' | 'payment' | 'delivery';
  targetType: string;
  targetId?: string;
  targetName: string;
  reason: string;
  description: string;
  evidenceUrls: string[];
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  resolutionNotes?: string;
  createdAt: string;
}

export interface FraudAlert {
  id: string;
  userId?: string;
  userEmail?: string;
  eventType: string;
  riskLevel: SecurityRiskLevel;
  score: number;
  summary: string;
  metadata?: Record<string, any>;
  status: 'flagged' | 'reviewed' | 'restricted' | 'suspended' | 'resolved';
  reviewedBy?: string;
  createdAt: string;
}

// ============================================================================
// MEGA STORE SOCIAL MEDIA ADVERTISING & CAMPAIGN BOOKING SYSTEM
// ============================================================================

export type AdPlatform = 'facebook' | 'instagram' | 'tiktok' | 'whatsapp' | 'multi_platform';

export type AdPromotionType =
  | 'mega_store_product'
  | 'external_product_link'
  | 'business_website'
  | 'whatsapp_link'
  | 'social_media_page'
  | 'service_promotion';

export type AdCampaignStatus =
  | 'new_booking'
  | 'under_review'
  | 'awaiting_payment'
  | 'awaiting_customer_approval'
  | 'approved'
  | 'ready_to_launch'
  | 'campaign_running'
  | 'paused'
  | 'completed'
  | 'rejected';

export interface AdPricingSettings {
  id: string;
  currency: 'NGN';
  platformDailyFees: Record<AdPlatform, number>;
  dailyBudgetOptions: number[];
  minCampaignDays: number;
  maxCampaignDays: number;
  defaultServiceChargeNgn: number;
  discountEnabled: boolean;
  discountPercent: number;
  discountLabel: string;
  pricingNote: string;
  updatedBy?: string;
  updatedAt: string;
}

export interface AdPackage {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  platforms: AdPlatform[];
  dailyManagementFeeNgn: number;
  suggestedDailyAdSpendNgn: number;
  minDurationDays: number;
  serviceChargeNgn: number;
  discountPercent: number;
  features: string[];
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdMediaItem {
  id: string;
  bookingId: string;
  customerId?: string;
  mediaKind: 'image' | 'video' | 'banner';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: 'supabase' | 'server_local';
  storagePath: string;
  publicUrl: string;
  caption?: string;
  isRevision: boolean;
  createdAt: string;
}

export interface AdQuote {
  id: string;
  bookingId: string;
  quoteNumber: string;
  version: number;
  dailyManagementFeeNgn: number;
  dailyAdBudgetNgn: number;
  durationDays: number;
  totalManagementFeeNgn: number;
  totalAdSpendNgn: number;
  additionalChargesNgn: number;
  additionalChargesNote?: string;
  discountAmountNgn: number;
  discountNote?: string;
  totalAmountNgn: number;
  currency: 'NGN';
  status: 'draft' | 'sent' | 'approved' | 'rejected' | 'superseded';
  adminNote?: string;
  customerNote?: string;
  sentAt?: string;
  respondedAt?: string;
  expiresAt?: string;
  createdAt: string;
}

export interface AdPayment {
  id: string;
  bookingId: string;
  quoteId?: string;
  customerId?: string;
  reference: string;
  gateway: string;
  amountNgn: number;
  currency: 'NGN';
  status: 'initialized' | 'verified' | 'failed' | 'refunded';
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface AdCampaign {
  id: string;
  bookingId: string;
  status: 'ready_to_launch' | 'campaign_running' | 'paused' | 'completed' | 'rejected';
  platforms: AdPlatform[];
  adAccountLabel?: string;
  externalCampaignRef?: string;
  launchedManuallyBy?: string;
  startDate?: string;
  endDate?: string;
  actualDailyBudgetNgn: number;
  progressNotes?: string;
  updatedAt: string;
  createdAt: string;
}

export interface AdCampaignReport {
  id: string;
  bookingId: string;
  campaignId?: string;
  customerId?: string;
  title: string;
  dataSource: 'manual_entry' | 'platform_import';
  impressions: number;
  reach: number;
  clicks: number;
  linkVisits: number;
  messagesReceived: number;
  leadsGenerated: number;
  amountSpentNgn: number;
  durationDays: number;
  otherMetrics?: Record<string, string | number>;
  summaryNote?: string;
  attachmentUrl?: string;
  isPublicShowcase: boolean;
  reportedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdNotification {
  id: string;
  bookingId?: string;
  recipientRole: 'customer' | 'admin';
  customerId?: string;
  recipientEmail?: string;
  eventType: string;
  title: string;
  message: string;
  channel: 'in_app' | 'email' | 'both';
  emailStatus?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdBooking {
  id: string;
  bookingReference: string;
  customerId?: string;
  customerName: string;
  email: string;
  phoneWhatsapp: string;
  businessName: string;
  promotionType: AdPromotionType;
  megaProductId?: string;
  megaProductTitle?: string;
  targetUrl?: string;
  itemName: string;
  packageId?: string;
  packageName?: string;
  platforms: AdPlatform[];
  objective: string;
  targetAudience: string;
  targetLocation: string;
  preferredDurationDays: number;
  preferredDailyBudgetNgn: number;
  estimatedTotalBudgetNgn: number;
  description: string;
  captionText: string;
  extraInstructions: string;
  status: AdCampaignStatus;
  paymentStatus: 'unpaid' | 'pending_verification' | 'paid' | 'refunded';
  mediaRevisionRequested: boolean;
  mediaRevisionNote?: string;
  adminNotes?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdBookingBundle extends AdBooking {
  media: AdMediaItem[];
  quotes: AdQuote[];
  payments: AdPayment[];
  campaign: AdCampaign | null;
  reports: AdCampaignReport[];
  notifications: AdNotification[];
}


