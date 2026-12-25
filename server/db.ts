import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { hashSecret, type RiskLevel } from './security';

export interface ServerSettlementBankAccount {
  id: string;
  bankName: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  isPrimary: boolean;
  verificationStatus: 'unverified' | 'verified' | 'failed';
  verifiedAt?: string;
  notes?: string;
  addedAt: string;
}

export interface ServerPaymentGateway {
  provider: 'paystack' | 'monnify' | 'bank_transfer';
  displayName: string;
  isActive: boolean;
  isDefault: boolean;
  publicKey: string;
  contractCode?: string;
  webhookUrl: string;
  publicInstructions?: {
    instructionsText?: string;
    bankLabel?: string;
  };
  lastTestedAt?: string;
  testStatus: 'untested' | 'connected' | 'not_configured' | 'failed';
  testMessage?: string;
}

export interface ServerTransactionLog {
  id: string;
  reference: string;
  provider: 'paystack' | 'monnify' | 'bank_transfer';
  purpose: 'order_checkout' | 'seller_subscription' | 'ad_campaign';
  amountNgn: number;
  status: 'initialized' | 'verified' | 'failed';
  email?: string;
  storeId?: string;
  sellerId?: string;
  orderNumber?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface ServerCmsColors {
  primary: string;
  secondary: string;
  headerBg: string;
  footerBg: string;
  background: string;
  text: string;
  buttonBg: string;
  navBg: string;
  promoBg: string;
}

export interface ServerHeroBanner {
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
}

export interface ServerFestivalCampaign {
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
}

export interface ServerHomepageSection {
  id: string;
  type:
    | 'hero_carousel'
    | 'categories_strip'
    | 'flash_sales'
    | 'trending_products'
    | 'recommended_products'
    | 'best_selling'
    | 'new_arrivals'
    | 'featured_sellers'
    | 'special_offers'
    | 'recently_viewed'
    | 'custom_promo';
  title: string;
  subtitle?: string;
  isVisible: boolean;
  position: number;
  bgColor?: string;
}

export interface ServerCmsPayload {
  themeName: string;
  colors: ServerCmsColors;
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
  banners: ServerHeroBanner[];
  campaigns: ServerFestivalCampaign[];
  sections: ServerHomepageSection[];
  savedThemePresets: Array<{ id: string; name: string; colors: ServerCmsColors }>;
  updatedAt: string;
}

export interface ServerNotificationTemplate {
  key: string;
  title: string;
  channel: 'whatsapp' | 'email' | 'both';
  subject: string;
  body: string;
  isActive: boolean;
  updatedAt: string;
}

export interface ServerNotificationLog {
  id: string;
  dedupKey?: string;
  sellerId?: string;
  recipient: string;
  channel: 'whatsapp' | 'email';
  type: string;
  message: string;
  status: 'sent' | 'failed' | 'not_configured' | 'skipped';
  providerResponse?: string;
  createdAt: string;
}

export interface ServerAuditLog {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  targetType?: string;
  targetId?: string;
  details: string;
  ip?: string;
  createdAt: string;
}

export interface ServerStaffAccount {
  id: string;
  name: string;
  role: 'super_admin' | 'bookkeeper' | 'money_checker' | 'ad_manager';
  route: string;
  pinHash: string | null;
  hasPin: boolean;
  updatedAt: string;
}

export interface ServerSubscriptionRecord {
  id: string;
  sellerId: string;
  storeId: string;
  storeName: string;
  sellerName: string;
  sellerEmail: string;
  sellerWhatsapp: string;
  monthlyFeeNgn: number;
  status: 'pending' | 'active' | 'expired' | 'suspended';
  autoRenew: boolean;
  trialEndsAt?: string;
  expiresAt: string;
  nextRenewalAt?: string;
  lastPaidAt?: string;
  revokedAt?: string;
  revokedReason?: string;
  paymentHistory: Array<{
    id: string;
    reference: string;
    amountNgn: number;
    gateway: string;
    status: 'paid' | 'failed' | 'manual' | 'revoked' | 'pending';
    note?: string;
    paidAt: string;
  }>;
}

export interface ServerLogisticsTrackingRecord {
  trackingNumber: string;
  bookingReference: string;
  providerName: string;
  status: string;
  pickupState: string;
  pickupLga: string;
  deliveryState: string;
  deliveryLga: string;
  riderName?: string;
  estimatedDelivery?: string;
  podConfirmed: boolean;
  podPhotoUrl?: string;
  podDeliveredAt?: string;
  events: Array<{
    status: string;
    location: string;
    note: string;
    timestamp: string;
  }>;
  updatedAt: string;
}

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

export interface ServerPolicyAcceptance {
  id: string;
  userId?: string;
  userEmail?: string;
  sessionId?: string;
  policyKey: string;
  policyVersion: number;
  acceptedAt: string;
  ip?: string;
}

export interface ServerVerificationRequest {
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

export interface ServerFraudReport {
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

export interface ServerFraudAlert {
  id: string;
  userId?: string;
  userEmail?: string;
  eventType: string;
  riskLevel: RiskLevel;
  score: number;
  summary: string;
  metadata?: Record<string, any>;
  status: 'flagged' | 'reviewed' | 'restricted' | 'suspended' | 'resolved';
  reviewedBy?: string;
  createdAt: string;
}

export interface ServerState {
  sessionSecret: string;
  adminPasswordHash: string | null;
  adminEmail: string;
  adminName: string;
  revenueSettings: {
    subscriptionPriceNgn: number;
    freeTrialDays: number;
    commissionEnabled: boolean;
    commissionPercent: number;
    autoApproveSellers: boolean;
    autoApproveProducts: boolean;
  };
  staffAccounts: ServerStaffAccount[];
  settlementBanks: ServerSettlementBankAccount[];
  settlementHistory: Array<{
    id: string;
    bankAccountId: string;
    bankLabel: string;
    reference: string;
    amountNgn: number;
    sourceType: string;
    status: 'recorded' | 'verified';
    createdAt: string;
  }>;
  paymentGateways: ServerPaymentGateway[];
  transactions: ServerTransactionLog[];
  subscriptions: ServerSubscriptionRecord[];
  cmsPublished: ServerCmsPayload;
  cmsDraft: ServerCmsPayload;
  cmsHistory: Array<{ versionId: string; savedAt: string; label: string; payload: ServerCmsPayload }>;
  experienceSettings: WebsiteExperienceSettings;
  websitePolicies: WebsitePolicyDocument[];
  policyAcceptances: ServerPolicyAcceptance[];
  verificationRequests: ServerVerificationRequest[];
  fraudReports: ServerFraudReport[];
  fraudAlerts: ServerFraudAlert[];
  notificationTemplates: ServerNotificationTemplate[];
  notificationLogs: ServerNotificationLog[];
  logisticsTrackings: ServerLogisticsTrackingRecord[];
  adPricing: ServerAdPricingSettings;
  adPackages: ServerAdPackage[];
  adBookings: ServerAdBooking[];
  adMedia: ServerAdMediaItem[];
  adQuotes: ServerAdQuote[];
  adPayments: ServerAdPayment[];
  adCampaigns: ServerAdCampaign[];
  adCampaignReports: ServerAdCampaignReport[];
  adNotifications: ServerAdNotification[];
  auditLogs: ServerAuditLog[];
}

export type ServerAdPlatform = 'facebook' | 'instagram' | 'tiktok' | 'whatsapp' | 'multi_platform';

export interface ServerAdPricingSettings {
  id: string;
  currency: 'NGN';
  platformDailyFees: Record<ServerAdPlatform, number>;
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

export interface ServerAdPackage {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  platforms: ServerAdPlatform[];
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

export interface ServerAdBooking {
  id: string;
  bookingReference: string;
  customerId?: string;
  customerName: string;
  email: string;
  phoneWhatsapp: string;
  businessName: string;
  promotionType:
    | 'mega_store_product'
    | 'external_product_link'
    | 'business_website'
    | 'whatsapp_link'
    | 'social_media_page'
    | 'service_promotion';
  megaProductId?: string;
  megaProductTitle?: string;
  targetUrl?: string;
  itemName: string;
  packageId?: string;
  packageName?: string;
  platforms: ServerAdPlatform[];
  objective: string;
  targetAudience: string;
  targetLocation: string;
  preferredDurationDays: number;
  preferredDailyBudgetNgn: number;
  estimatedTotalBudgetNgn: number;
  description: string;
  captionText: string;
  extraInstructions: string;
  status:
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
  paymentStatus: 'unpaid' | 'pending_verification' | 'paid' | 'refunded';
  mediaRevisionRequested: boolean;
  mediaRevisionNote?: string;
  adminNotes?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServerAdMediaItem {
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

export interface ServerAdQuote {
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

export interface ServerAdPayment {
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

export interface ServerAdCampaign {
  id: string;
  bookingId: string;
  status: 'ready_to_launch' | 'campaign_running' | 'paused' | 'completed' | 'rejected';
  platforms: ServerAdPlatform[];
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

export interface ServerAdCampaignReport {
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

export interface ServerAdNotification {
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

export function createDefaultAdPricing(): ServerAdPricingSettings {
  return {
    id: 'default',
    currency: 'NGN',
    // Editable admin defaults (0 = "Quote on review" until Super Admin sets their fee in Pricing Management)
    platformDailyFees: {
      facebook: 0,
      instagram: 0,
      tiktok: 0,
      whatsapp: 0,
      multi_platform: 0,
    },
    dailyBudgetOptions: [3000, 5000, 10000, 20000, 50000],
    minCampaignDays: 3,
    maxCampaignDays: 90,
    defaultServiceChargeNgn: 0,
    discountEnabled: false,
    discountPercent: 0,
    discountLabel: '',
    pricingNote:
      'Advertising management fees are billed separately from your actual social media ad spend. Final pricing is confirmed in your admin quotation before payment.',
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultAdPackages(): ServerAdPackage[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'adpkg-starter-social',
      name: 'Single Platform Boost',
      slug: 'single-platform-boost',
      tagline: 'For sellers testing one core channel',
      description:
        'Manual campaign setup and monitoring on your choice of Facebook, Instagram, TikTok, or WhatsApp.',
      platforms: ['facebook'],
      dailyManagementFeeNgn: 0,
      suggestedDailyAdSpendNgn: 5000,
      minDurationDays: 3,
      serviceChargeNgn: 0,
      discountPercent: 0,
      features: [
        'Creative review & caption polish',
        'Audience & location targeting setup',
        'Separate daily ad spend tracking',
        'End-of-campaign performance report',
      ],
      isFeatured: false,
      isActive: true,
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'adpkg-multi-growth',
      name: 'Multi-Platform Campaign',
      slug: 'multi-platform-campaign',
      tagline: 'For brands scaling across Meta, TikTok & WhatsApp',
      description:
        'Coordinated ads launched manually across Facebook, Instagram, TikTok, and WhatsApp direct chat funnels.',
      platforms: ['multi_platform', 'facebook', 'instagram', 'tiktok', 'whatsapp'],
      dailyManagementFeeNgn: 0,
      suggestedDailyAdSpendNgn: 15000,
      minDurationDays: 7,
      serviceChargeNgn: 0,
      discountPercent: 0,
      features: [
        'Multi-channel audience coordination',
        'Video reel & graphic creative review',
        'Mid-campaign status updates',
        'Detailed manual/imported report upload',
      ],
      isFeatured: true,
      isActive: true,
      sortOrder: 2,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'adpkg-whatsapp-sales',
      name: 'WhatsApp Direct Inquiry Ads',
      slug: 'whatsapp-direct-inquiry-ads',
      tagline: 'For merchants closing orders over chat',
      description:
        'Click-to-WhatsApp campaign setup directing local buyers straight to your business line or Mega Store listing.',
      platforms: ['whatsapp', 'instagram', 'facebook'],
      dailyManagementFeeNgn: 0,
      suggestedDailyAdSpendNgn: 8000,
      minDurationDays: 5,
      serviceChargeNgn: 0,
      discountPercent: 0,
      features: [
        'WhatsApp chat conversion link setup',
        'City & state buyer targeting',
        'Caption & call-to-action review',
        'Inquiry & reach summary report',
      ],
      isFeatured: false,
      isActive: true,
      sortOrder: 3,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

const DEFAULT_LOGO = 'https://i.ibb.co/zVdrDn6n/Mega-Store-Shopping-Logo.png';

export function createDefaultExperienceSettings(): WebsiteExperienceSettings {
  const now = new Date().toISOString();
  return {
    loadingScreen: {
      enabled: true,
      logoUrl: DEFAULT_LOGO,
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
        updatedAt: now,
      },
      seller: {
        key: 'seller',
        label: 'Seller Registration & Storefront',
        imageUrl: '/images/hero-seller.jpg',
        title: 'Launch Your Online Store in Minutes',
        subtitle: 'Free seller registration with auto-generated Selar-style share links, then ₦500/month to publish and sell. Customers always shop free.',
        ctaText: 'Open Your Free Seller Store',
        updatedAt: now,
      },
      logistics: {
        key: 'logistics',
        label: 'Logistics & Dispatch Riders',
        imageUrl: '/images/hero-logistics.jpg',
        title: 'Deliver Across All 36 Nigerian States & FCT Abuja',
        subtitle: 'Connect with verified dispatch riders, interstate courier fleets, and Pay on Delivery collection.',
        ctaText: 'Become a Verified Dispatch Partner',
        updatedAt: now,
      },
      services: {
        key: 'services',
        label: 'Services Marketplace & Providers',
        imageUrl: '/images/hero-services.jpg',
        title: 'Book Verified Technicians, Installers & Pros',
        subtitle: 'Hire vetted solar engineers, device repair specialists, and professional service teams.',
        ctaText: 'List or Book Verified Services',
        updatedAt: now,
      },
      registration: {
        key: 'registration',
        label: 'General Account Sign-Up Hero',
        imageUrl: '/images/hero-customer.jpg',
        title: 'One Trusted Account for Buyers, Sellers & Partners',
        subtitle: 'Sign up free, verify your email, and unlock dedicated dashboards tailored to your activity.',
        ctaText: 'Get Started Free',
        updatedAt: now,
      },
    },
    uploadedMediaRegistry: [
      { id: 'media-cust', label: 'Default Customer Shopping Hero', url: '/images/hero-customer.jpg', assignedTo: 'customer', createdAt: now },
      { id: 'media-sell', label: 'Default Seller Studio Hero', url: '/images/hero-seller.jpg', assignedTo: 'seller', createdAt: now },
      { id: 'media-log', label: 'Default Logistics Fleet Hero', url: '/images/hero-logistics.jpg', assignedTo: 'logistics', createdAt: now },
      { id: 'media-svc', label: 'Default Service Engineer Hero', url: '/images/hero-services.jpg', assignedTo: 'services', createdAt: now },
      { id: 'media-logo', label: 'Official Mega Store Logo', url: DEFAULT_LOGO, assignedTo: 'loading_logo', createdAt: now },
    ],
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
    updatedAt: now,
  };
}

export function createDefaultPolicies(): WebsitePolicyDocument[] {
  const now = new Date().toISOString();
  return [
    {
      key: 'general_terms',
      title: 'General Terms & Conditions',
      summary: 'Rules governing access, account integrity, lawful marketplace conduct, and cybersecurity compliance on Mega Store.',
      version: 1,
      requireReacceptance: true,
      updatedAt: now,
      content:
        '1. Platform Scope: Mega Store operates as a multi-vendor marketplace connecting buyers, verified sellers, dispatch logistics partners, and service providers across all 36 states of Nigeria and the FCT.\n\n2. Account Responsibility: Each individual may maintain authentic credentials. Automated bots, impersonation, duplicate spam accounts, and unauthorized scraping are strictly prohibited and monitored.\n\n3. Enforcement & Appeals: Accounts flagged for suspicious or abusive patterns may be temporarily restricted pending human administrator review. Permanent suspension applies strictly to verified fraud after administrative inspection.',
    },
    {
      key: 'privacy_policy',
      title: 'Privacy & Data Protection Policy',
      summary: 'How Mega Store protects personal data, enforces zero-PII public notifications, and respects consent choices.',
      version: 1,
      requireReacceptance: true,
      updatedAt: now,
      content:
        '1. Data Minimization: Mega Store collects only essential delivery, contact, and verification details required to fulfill orders and protect accounts.\n\n2. Public Order Alerts Privacy: Live website order notifications strictly display only first name (or anonymous label), city/state, and product name—never email addresses, phone numbers, or home street addresses. Buyers may opt out at checkout or in Account Security Settings anytime.\n\n3. Access & Security: Sensitive payment and admin logs are isolated server-side with salted cryptographic hashing and TLS encryption.',
    },
    {
      key: 'buyer_policy',
      title: 'Buyer & Pay-After-Delivery Policy',
      summary: 'Customer rights, Pay After Delivery verification codes, inspection before payment, and fraud reporting.',
      version: 1,
      requireReacceptance: true,
      updatedAt: now,
      content:
        '1. Pay After Delivery Guarantee: Buyers on Mega Store are not required to make online upfront payments or share card details at checkout. Payment is due only after physical receipt and inspection of the delivered item.\n\n2. Order & Delivery Verification Codes: Every order generates a unique Order Code and 6-digit Delivery Code so buyers can verify genuine status updates inside My Account and prevent impersonation scams.\n\n3. Fair Ordering: Repeated fake orders or deliberate refusal of confirmed dispatches without valid cause may trigger manual risk review.',
    },
    {
      key: 'seller_policy',
      title: 'Seller Verification & Listing Policy',
      summary: 'Store listing accuracy, ₦500/month subscription terms, truthful product representation, and verification badges.',
      version: 1,
      requireReacceptance: true,
      updatedAt: now,
      content:
        '1. Authentic Listings: Sellers must publish genuine product images, accurate prices, and truthful stock quantities. Counterfeit, stolen, or prohibited items are removed immediately.\n\n2. Seller Verification: Newly registered stores show "Verification Pending" until identity and business documents are reviewed and approved by Mega Store Super Admin. Verified badges cannot be self-assigned.\n\n3. Pricing & Subscription: Seller registration is permanently free with no free trial period. To publish products and actively sell on Mega Store, sellers maintain an active ₦500/month subscription renewed every 30 days. Seller payouts and admin commissions are tracked transparently in the verified settlement ledger.',
    },
    {
      key: 'logistics_policy',
      title: 'Logistics & Dispatch Partner Policy',
      summary: 'Dispatch rider accountability, interstate coverage integrity, OTP handoff verification, and POD settlement rules.',
      version: 1,
      requireReacceptance: true,
      updatedAt: now,
      content:
        '1. Verification Requirement: Independent dispatch riders and courier companies must submit valid identification and vehicle details for administrative review before earning the "Verified Logistics Provider" badge.\n\n2. Safe Parcel Handling & OTP: Partners must protect parcels from pickup to doorstep and verify recipient delivery codes where required.\n\n3. POD Remittance: Any Pay on Delivery collection handled by an authorized courier must be logged accurately and remitted without unauthorized deductions.',
    },
    {
      key: 'refund_policy',
      title: 'Refund, Dispute & Cancellation Policy',
      summary: 'How damaged, wrong, or unfulfilled orders are inspected, cancelled, or refunded with administrative oversight.',
      version: 1,
      requireReacceptance: true,
      updatedAt: now,
      content:
        '1. Inspection at Delivery: Under Pay After Delivery, buyers should inspect package condition and match items against their Order Code before settling payment.\n\n2. Order Cancellation: Unconfirmed orders may be cancelled cleanly before dispatch. Once dispatched, contact Mega Store Support or open a Protection Report in the Customer Protection Center.\n\n3. Dispute Resolution: Fraud reports, wrong-item claims, and delivery complaints submitted through the Fraud Reporting Center are reviewed by Mega Store administrators with evidence tracking.',
    },
  ];
}

const DEFAULT_CMS: ServerCmsPayload = {
  themeName: 'Mega Store Classic',
  colors: {
    primary: '#142B4A',
    secondary: '#F47B20',
    headerBg: '#FFFFFF',
    footerBg: '#142B4A',
    background: '#F3F5F8',
    text: '#17202B',
    buttonBg: '#F47B20',
    navBg: '#142B4A',
    promoBg: '#FFF7ED',
  },
  branding: {
    siteName: 'Mega Store',
    tagline: 'Verified Multi-Vendor Marketplace',
    logoUrl: DEFAULT_LOGO,
    faviconUrl: DEFAULT_LOGO,
    announcementText: 'Pay After Delivery Protection • Free Customer Accounts • Free Seller Registration (₦500/month to Sell)',
    announcementLink: '/sell',
    showAnnouncement: true,
    supportEmail: 'support@megamarket.com',
    supportPhone: '+234 704 409 544',
    footerAbout:
      'Mega Store connects verified independent merchants, logistics partners, and service pros across Nigeria with strict Pay After Delivery buyer protection.',
    footerAddress: 'Ankpa & Lagos Fulfilment Hubs, Nigeria',
    footerCopyright: 'Mega Store Multi-Vendor Marketplace. All rights reserved.',
  },
  banners: [
    {
      id: 'bnr-main-1',
      title: 'Shop Thousands of Verified Stores in One Cart',
      subtitle: 'Electronics, fashion, beauty, home & office essentials delivered nationwide with Pay After Delivery.',
      ctaText: 'Shop Featured Deals',
      ctaLink: '/explore',
      imageUrl: '/images/hero-marketplace.jpg',
      badgeText: 'Marketplace Deals',
      isActive: true,
      position: 1,
    },
    {
      id: 'bnr-tech-2',
      title: 'Pro Computing, Audio & Mobile Tech',
      subtitle: 'Compare specs across verified Nigerian tech stores with Pay After Delivery protection.',
      ctaText: 'Explore Electronics',
      ctaLink: '/explore?category=Electronics',
      imageUrl: '/images/promo-electronics.jpg',
      badgeText: 'Tech Spotlight',
      isActive: true,
      position: 2,
    },
    {
      id: 'bnr-fashion-3',
      title: 'Contemporary Fashion & Everyday Essentials',
      subtitle: 'Fresh arrivals from independent Nigerian boutiques and leathercraft ateliers.',
      ctaText: 'Browse Fashion',
      ctaLink: '/explore?category=Fashion',
      imageUrl: '/images/promo-fashion.jpg',
      badgeText: 'New Season',
      isActive: true,
      position: 3,
    },
  ],
  campaigns: [
    {
      id: 'cmp-seasonal-1',
      festival: 'Special Promotional Campaign',
      headline: 'Seasonal Mega Deals — Up to 35% Off Top Categories',
      description: 'Save across electronics, home essentials, and fashion from verified Mega Store merchants.',
      bannerImageUrl: '/images/promo-seasonal.jpg',
      accentColor: '#F47B20',
      ctaText: 'View Flash Offers',
      ctaLink: '/explore?flash=true',
      isActive: true,
    },
  ],
  sections: [
    { id: 'sec-hero', type: 'hero_carousel', title: 'Featured Promotions', isVisible: true, position: 1 },
    { id: 'sec-cats', type: 'categories_strip', title: 'Shop by Category', isVisible: true, position: 2 },
    { id: 'sec-flash', type: 'flash_sales', title: 'Flash Sales', subtitle: 'Limited-time merchant price drops', isVisible: true, position: 3 },
    { id: 'sec-trend', type: 'trending_products', title: 'Trending Across Mega Store', subtitle: 'High-demand items shoppers are viewing right now', isVisible: true, position: 4 },
    { id: 'sec-best', type: 'best_selling', title: 'Best-Selling Products', subtitle: 'Top-rated picks with verified buyer reviews', isVisible: true, position: 5 },
    { id: 'sec-new', type: 'new_arrivals', title: 'New Arrivals', subtitle: 'Freshly listed inventory from verified stores', isVisible: true, position: 6 },
    { id: 'sec-sellers', type: 'featured_sellers', title: 'Featured Verified Stores', subtitle: 'Visit dedicated seller storefronts directly', isVisible: true, position: 7 },
    { id: 'sec-offers', type: 'special_offers', title: 'Special Value Offers', subtitle: 'Curated seasonal bundles and multi-item savings', isVisible: true, position: 8 },
    { id: 'sec-rec', type: 'recommended_products', title: 'Recommended For You', subtitle: 'Popular items tailored to your browsing categories', isVisible: true, position: 9 },
    { id: 'sec-recent', type: 'recently_viewed', title: 'Recently Viewed', isVisible: true, position: 10 },
  ],
  savedThemePresets: [
    {
      id: 'preset-classic',
      name: 'Mega Store Classic (Navy & Orange)',
      colors: {
        primary: '#142B4A',
        secondary: '#F47B20',
        headerBg: '#FFFFFF',
        footerBg: '#142B4A',
        background: '#F3F5F8',
        text: '#17202B',
        buttonBg: '#F47B20',
        navBg: '#142B4A',
        promoBg: '#FFF7ED',
      },
    },
    {
      id: 'preset-blackfriday',
      name: 'Black Friday Dark Slate',
      colors: {
        primary: '#0F172A',
        secondary: '#F47B20',
        headerBg: '#FFFFFF',
        footerBg: '#0F172A',
        background: '#F1F5F9',
        text: '#0F172A',
        buttonBg: '#EA580C',
        navBg: '#0F172A',
        promoBg: '#FFF7ED',
      },
    },
  ],
  updatedAt: new Date().toISOString(),
};

const DEFAULT_TEMPLATES: ServerNotificationTemplate[] = [
  {
    key: 'reminder_3_days_before',
    title: '3 Days Before Subscription Expiry',
    channel: 'both',
    subject: 'Reminder: Your Mega Store seller subscription expires in 3 days',
    body:
      'Hello {{seller_name}}, your store "{{store_name}}" subscription expires on {{expiry_date}}. Renew for {{amount}} via {{renewal_link}} to keep uploading products and receiving orders without interruption. {{payment_instructions}}',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'reminder_on_expiry',
    title: 'On Subscription Expiration Date',
    channel: 'both',
    subject: 'Action Required: Your Mega Store seller subscription expires today',
    body:
      'Hello {{seller_name}}, your Mega Store plan for "{{store_name}}" expires today ({{expiry_date}}). Amount due: {{amount}}. Renew immediately at {{renewal_link}}. {{payment_instructions}}',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'reminder_3_days_after',
    title: '3 Days After Expiration',
    channel: 'both',
    subject: 'Your Mega Store store selling privileges are paused',
    body:
      'Hello {{seller_name}}, "{{store_name}}" expired on {{expiry_date}}. Your products and order history are safely preserved. Pay {{amount}} via {{renewal_link}} to restore selling immediately. {{payment_instructions}}',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'reminder_7_days_after',
    title: '7 Days After Expiration (Final Notice)',
    channel: 'both',
    subject: 'Final Reminder: Restore "{{store_name}}" on Mega Store',
    body:
      'Hello {{seller_name}}, it has been 7 days since "{{store_name}}" expired on {{expiry_date}}. Outstanding: {{amount}}. Renew securely at {{renewal_link}}. {{payment_instructions}}',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'subscription_renewed',
    title: 'Subscription Payment Confirmed',
    channel: 'both',
    subject: 'Payment Confirmed — "{{store_name}}" is Active!',
    body:
      'Thank you {{seller_name}}! Your {{amount}} subscription payment for "{{store_name}}" has been verified. Your store is active until {{expiry_date}}.',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'logistics_booking_requested',
    title: 'Logistics Booking Request Created',
    channel: 'both',
    subject: 'New Logistics Booking Request ({{booking_ref}})',
    body:
      'Hello {{recipient_name}}, booking {{booking_ref}} (Tracking: {{tracking_number}}) from {{pickup_route}} to {{delivery_route}} has been requested with {{provider_name}}.',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'logistics_booking_accepted',
    title: 'Logistics Booking Accepted / Quote Sent',
    channel: 'both',
    subject: 'Booking {{booking_ref}} Updated by {{provider_name}}',
    body:
      'Good news {{customer_name}}, {{provider_name}} accepted/quoted booking {{booking_ref}} ({{amount}}). Tracking: {{tracking_number}}. Track live: {{tracking_link}}',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'logistics_booking_rejected',
    title: 'Logistics Booking Declined',
    channel: 'both',
    subject: 'Booking {{booking_ref}} Could Not Be Fulfilled',
    body:
      'Hello {{customer_name}}, {{provider_name}} could not fulfill booking {{booking_ref}}. Select another verified Mega Store logistics provider.',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'logistics_pickup_confirmed',
    title: 'Shipment Picked Up',
    channel: 'both',
    subject: 'Parcel Picked Up — Tracking {{tracking_number}}',
    body:
      'Parcel for booking {{booking_ref}} has been picked up at {{location}} by {{provider_name}}. Track live: {{tracking_link}}',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'logistics_rider_assigned',
    title: 'Dispatch Rider Assigned',
    channel: 'both',
    subject: 'Rider Assigned to Shipment {{tracking_number}}',
    body:
      'Dispatch rider {{rider_name}} has been assigned to {{tracking_number}} ({{provider_name}}). Delivery OTP: {{delivery_otp}}.',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'logistics_shipment_update',
    title: 'Shipment Status Update',
    channel: 'both',
    subject: 'Shipment Update: {{status}} ({{tracking_number}})',
    body:
      'Shipment {{tracking_number}} is now "{{status}}" at {{location}}. Track progress at {{tracking_link}}.',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'logistics_delivered',
    title: 'Package Delivered & Proof Recorded',
    channel: 'both',
    subject: 'Delivered: Shipment {{tracking_number}} Completed',
    body:
      'Your package ({{tracking_number}}) has been delivered by {{provider_name}}. Please leave a verified delivery rating in your Mega Store account.',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'logistics_failed',
    title: 'Delivery Attempt Failed / Returned',
    channel: 'both',
    subject: 'Attention Required: Delivery Issue for {{tracking_number}}',
    body:
      'Delivery attempt for {{tracking_number}} was marked "{{status}}" ({{note}}). Contact {{provider_name}} or Mega Store Support.',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
  {
    key: 'logistics_feedback',
    title: 'Post-Delivery Rating Request',
    channel: 'both',
    subject: 'Rate Your Delivery with {{provider_name}}',
    body:
      'Hello {{customer_name}}, thank you for receiving {{tracking_number}}. Rate speed, communication, and package handling in My Logistics Bookings.',
    isActive: true,
    updatedAt: new Date().toISOString(),
  },
];

function resolveStateFilePath(): string {
  const baseDir = process.env.VERCEL ? '/tmp' : path.join(process.cwd(), 'data');
  try {
    if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
  } catch {
    const tmpDir = '/tmp/megastore-data';
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, 'marketplace-state.json');
  }
  return path.join(baseDir, 'marketplace-state.json');
}

function createInitialState(): ServerState {
  const envAdminPass = process.env.ADMIN_PASSWORD?.trim();
  const now = Date.now();
  const plusDays = (d: number) => new Date(now + d * 86400_000).toISOString();

  return {
    sessionSecret: process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex'),
    adminPasswordHash: envAdminPass ? hashSecret(envAdminPass) : null,
    adminEmail: 'support@megamarket.com',
    adminName: 'Super Administrator',
    revenueSettings: {
      subscriptionPriceNgn: 500,
      freeTrialDays: 0,
      commissionEnabled: false,
      commissionPercent: 2.5,
      autoApproveSellers: false,
      autoApproveProducts: true,
    },
    staffAccounts: [
      {
        id: 'staff-super',
        name: 'Super Admin',
        role: 'super_admin',
        route: '/#admin',
        pinHash: process.env.SUPER_ADMIN_PIN ? hashSecret(process.env.SUPER_ADMIN_PIN) : null,
        hasPin: Boolean(process.env.SUPER_ADMIN_PIN),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'staff-bookkeeper',
        name: 'Marketplace Bookkeeper',
        role: 'bookkeeper',
        route: '/@admin',
        pinHash: process.env.BOOKKEEPER_PIN ? hashSecret(process.env.BOOKKEEPER_PIN) : null,
        hasPin: Boolean(process.env.BOOKKEEPER_PIN),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'staff-money-checker',
        name: 'Settlement & Money Checker',
        role: 'money_checker',
        route: '/$admin',
        pinHash: process.env.MONEY_CHECKER_PIN ? hashSecret(process.env.MONEY_CHECKER_PIN) : null,
        hasPin: Boolean(process.env.MONEY_CHECKER_PIN),
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'staff-ad-manager',
        name: 'Promotions & Ad Manager',
        role: 'ad_manager',
        route: '/%admin',
        pinHash: process.env.AD_MANAGER_PIN ? hashSecret(process.env.AD_MANAGER_PIN) : null,
        hasPin: Boolean(process.env.AD_MANAGER_PIN),
        updatedAt: new Date().toISOString(),
      },
    ],
    settlementBanks: [
      {
        id: 'bank-uba-primary',
        bankName: 'United Bank for Africa (UBA)',
        bankCode: '033',
        accountNumber: '2311406173',
        accountName: 'Cyprian Michael Ojochogwu',
        isPrimary: true,
        verificationStatus: 'unverified',
        notes: 'Initial settlement bank account (verify via payment gateway API before enabling auto-payouts).',
        addedAt: new Date().toISOString(),
      },
    ],
    settlementHistory: [],
    paymentGateways: [
      {
        provider: 'paystack',
        displayName: 'Paystack Checkout (Cards, Bank, USSD)',
        isActive: true,
        isDefault: true,
        publicKey: process.env.VITE_PAYSTACK_PUBLIC_KEY?.trim() || '',
        webhookUrl: '/api/webhooks/paystack',
        testStatus: process.env.PAYSTACK_SECRET_KEY ? 'connected' : 'not_configured',
      },
      {
        provider: 'monnify',
        displayName: 'Monnify (Cards, Transfer & Virtual Accounts)',
        isActive: false,
        isDefault: false,
        publicKey: process.env.VITE_MONNIFY_API_KEY?.trim() || '',
        contractCode: process.env.VITE_MONNIFY_CONTRACT_CODE?.trim() || process.env.MONNIFY_CONTRACT_CODE?.trim() || '',
        webhookUrl: '/api/webhooks/monnify',
        testStatus: process.env.MONNIFY_SECRET_KEY ? 'connected' : 'not_configured',
      },
      {
        provider: 'bank_transfer',
        displayName: 'Platform Verified Bank Transfer',
        isActive: true,
        isDefault: false,
        publicKey: '',
        webhookUrl: '',
        publicInstructions: {
          instructionsText: 'Request a dynamic virtual transfer reference at checkout and confirm receipt via gateway verification.',
          bankLabel: 'Verified Escrow Collection Account',
        },
        testStatus: 'connected',
      },
    ],
    transactions: [],
    subscriptions: [
      {
        id: 'sub-st-1',
        sellerId: 'usr-sel-1',
        storeId: 'st-1',
        storeName: 'TechNova Gadgets NG',
        sellerName: 'TechNova Retail Ltd',
        sellerEmail: 'seller@technova.ng',
        sellerWhatsapp: '08023456789',
        monthlyFeeNgn: 500,
        status: 'active',
        autoRenew: true,
        expiresAt: plusDays(22),
        nextRenewalAt: plusDays(22),
        lastPaidAt: plusDays(-8),
        paymentHistory: [
          {
            id: 'spay-1',
            reference: 'SUB-PSK-904811',
            amountNgn: 500,
            gateway: 'paystack',
            status: 'paid',
            paidAt: plusDays(-8),
          },
        ],
      },
      {
        id: 'sub-st-2',
        sellerId: 'usr-sel-2',
        storeId: 'st-2',
        storeName: 'Luxe Apparel Lagos',
        sellerName: 'Luxe Studio',
        sellerEmail: 'hello@luxeapparel.ng',
        sellerWhatsapp: '08034567890',
        monthlyFeeNgn: 500,
        status: 'pending',
        autoRenew: false,
        expiresAt: '',
        paymentHistory: [],
      },
    ],
    cmsPublished: structuredClone(DEFAULT_CMS),
    cmsDraft: structuredClone(DEFAULT_CMS),
    cmsHistory: [],
    experienceSettings: createDefaultExperienceSettings(),
    websitePolicies: createDefaultPolicies(),
    policyAcceptances: [],
    verificationRequests: [],
    fraudReports: [],
    fraudAlerts: [],
    notificationTemplates: DEFAULT_TEMPLATES,
    notificationLogs: [],
    logisticsTrackings: [
      {
        trackingNumber: 'MGS-TRK-882410',
        bookingReference: 'LGS-BK-100421',
        providerName: 'SwiftNaija Express Logistics',
        status: 'In Transit',
        pickupState: 'Lagos',
        pickupLga: 'Ikeja',
        deliveryState: 'FCT Abuja',
        deliveryLga: 'Municipal Area Council (AMAC)',
        riderName: 'Ibrahim Musa',
        estimatedDelivery: 'Next business day',
        podConfirmed: false,
        events: [
          {
            status: 'In Transit',
            location: 'Lokoja Interstate Transit Hub, Kogi',
            note: 'Parcel scanned and cleared interstate express corridor.',
            timestamp: new Date(now - 2 * 3600_000).toISOString(),
          },
          {
            status: 'Picked Up',
            location: 'Ikeja Dispatch Hub, Lagos',
            note: 'Package collected from merchant hub in sealed parcel.',
            timestamp: new Date(now - 10 * 3600_000).toISOString(),
          },
          {
            status: 'Rider Assigned',
            location: 'Ikeja, Lagos',
            note: 'Assigned verified dispatch rider Ibrahim Musa.',
            timestamp: new Date(now - 12 * 3600_000).toISOString(),
          },
          {
            status: 'Booking Requested',
            location: 'Ikeja, Lagos',
            note: 'Logistics booking requested on Mega Store.',
            timestamp: new Date(now - 14 * 3600_000).toISOString(),
          },
        ],
        updatedAt: new Date(now - 2 * 3600_000).toISOString(),
      },
    ],
    adPricing: createDefaultAdPricing(),
    adPackages: createDefaultAdPackages(),
    adBookings: [],
    adMedia: [],
    adQuotes: [],
    adPayments: [],
    adCampaigns: [],
    adCampaignReports: [],
    adNotifications: [],
    auditLogs: [
      {
        id: 'aud-init',
        actorId: 'system',
        actorRole: 'system',
        action: 'SYSTEM_INITIALIZED',
        details: 'Mega Store multi-vendor server state initialized.',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

let cachedState: ServerState | null = null;
const STATE_FILE = resolveStateFilePath();

export function getServerState(): ServerState {
  if (cachedState) return cachedState;
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<ServerState>;
      const initial = createInitialState();
      cachedState = {
        ...initial,
        ...parsed,
        experienceSettings: parsed.experienceSettings
          ? {
              ...initial.experienceSettings,
              ...parsed.experienceSettings,
              loadingScreen: {
                ...initial.experienceSettings.loadingScreen,
                ...(parsed.experienceSettings.loadingScreen || {}),
              },
              serviceHeroes: {
                ...initial.experienceSettings.serviceHeroes,
                ...(parsed.experienceSettings.serviceHeroes || {}),
              },
              registrationPage: {
                ...initial.experienceSettings.registrationPage,
                ...(parsed.experienceSettings.registrationPage || {}),
              },
              liveOrderNotifications: {
                ...initial.experienceSettings.liveOrderNotifications,
                ...(parsed.experienceSettings.liveOrderNotifications || {}),
              },
              uploadedMediaRegistry:
                parsed.experienceSettings.uploadedMediaRegistry || initial.experienceSettings.uploadedMediaRegistry,
            }
          : initial.experienceSettings,
        websitePolicies:
          Array.isArray(parsed.websitePolicies) && parsed.websitePolicies.length >= 6
            ? parsed.websitePolicies
            : initial.websitePolicies,
        policyAcceptances: Array.isArray(parsed.policyAcceptances) ? parsed.policyAcceptances : [],
        verificationRequests: Array.isArray(parsed.verificationRequests) ? parsed.verificationRequests : [],
        fraudReports: Array.isArray(parsed.fraudReports) ? parsed.fraudReports : [],
        fraudAlerts: Array.isArray(parsed.fraudAlerts) ? parsed.fraudAlerts : [],
        adPricing: parsed.adPricing
          ? {
              ...initial.adPricing,
              ...parsed.adPricing,
              platformDailyFees: {
                ...initial.adPricing.platformDailyFees,
                ...(parsed.adPricing.platformDailyFees || {}),
              },
            }
          : initial.adPricing,
        adPackages:
          Array.isArray(parsed.adPackages) && parsed.adPackages.length > 0
            ? parsed.adPackages
            : initial.adPackages,
        adBookings: Array.isArray(parsed.adBookings) ? parsed.adBookings : [],
        adMedia: Array.isArray(parsed.adMedia) ? parsed.adMedia : [],
        adQuotes: Array.isArray(parsed.adQuotes) ? parsed.adQuotes : [],
        adPayments: Array.isArray(parsed.adPayments) ? parsed.adPayments : [],
        adCampaigns: Array.isArray(parsed.adCampaigns) ? parsed.adCampaigns : [],
        adCampaignReports: Array.isArray(parsed.adCampaignReports) ? parsed.adCampaignReports : [],
        adNotifications: Array.isArray(parsed.adNotifications) ? parsed.adNotifications : [],
        sessionSecret: process.env.SESSION_SECRET?.trim() || parsed.sessionSecret || initial.sessionSecret,
        adminPasswordHash:
          parsed.adminPasswordHash ??
          (process.env.ADMIN_PASSWORD?.trim() ? hashSecret(process.env.ADMIN_PASSWORD.trim()) : null),
      };
      // Enforce zero free trial policy & migrate any legacy trial records cleanly
      cachedState.revenueSettings.freeTrialDays = 0;
      if (Array.isArray(cachedState.subscriptions)) {
        cachedState.subscriptions = cachedState.subscriptions.map((sub) =>
          (sub.status as string) === 'trial'
            ? { ...sub, status: 'pending', expiresAt: '' }
            : sub
        );
      }
      if (cachedState.cmsPublished?.branding?.announcementText?.toLowerCase().includes('trial')) {
        cachedState.cmsPublished.branding.announcementText =
          'Pay After Delivery Protection • Free Customer Accounts • Free Seller Registration (₦500/month to Sell)';
      }
      if (cachedState.cmsDraft?.branding?.announcementText?.toLowerCase().includes('trial')) {
        cachedState.cmsDraft.branding.announcementText =
          'Pay After Delivery Protection • Free Customer Accounts • Free Seller Registration (₦500/month to Sell)';
      }
      if (cachedState.experienceSettings?.serviceHeroes?.seller?.subtitle?.toLowerCase().includes('trial')) {
        cachedState.experienceSettings.serviceHeroes.seller.subtitle =
          'Free seller registration with auto-generated Selar-style share links, then ₦500/month to publish and sell. Customers always shop free.';
      }
      if (Array.isArray(cachedState.websitePolicies)) {
        cachedState.websitePolicies = cachedState.websitePolicies.map((pol) =>
          pol.key === 'seller_policy' && pol.content.toLowerCase().includes('7-day')
            ? {
                ...pol,
                content: pol.content.replace(
                  /3\.\s*Pricing & Subscription:[\s\S]*$/i,
                  '3. Pricing & Subscription: Seller registration is permanently free with no free trial period. To publish products and actively sell on Mega Store, sellers maintain an active ₦500/month subscription renewed every 30 days. Seller payouts and admin commissions are tracked transparently in the verified settlement ledger.'
                ),
              }
            : pol
        );
      }
      return cachedState;
    }
  } catch (err) {
    console.warn('Could not read server state file, creating fresh state:', err);
  }
  cachedState = createInitialState();
  saveServerState(cachedState);
  return cachedState;
}

export function saveServerState(next: ServerState): void {
  cachedState = next;
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(next, null, 2), 'utf8');
  } catch (err) {
    console.warn('Failed writing server state file:', err);
  }
}

export function appendAuditLog(
  state: ServerState,
  entry: Omit<ServerAuditLog, 'id' | 'createdAt'>
): void {
  state.auditLogs.unshift({
    ...entry,
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  });
  state.auditLogs = state.auditLogs.slice(0, 350);
}
