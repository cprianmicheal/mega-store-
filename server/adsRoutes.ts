import type { Express, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  getServerState,
  saveServerState,
  appendAuditLog,
  type ServerAdBooking,
  type ServerAdMediaItem,
  type ServerAdNotification,
  type ServerAdPackage,
  type ServerAdPlatform,
  type ServerAdQuote,
  type ServerAdCampaign,
  type ServerAdCampaignReport,
  type ServerState,
} from './db';
import {
  validateAdMediaUpload,
  sanitizeTextInput,
  sanitizeSafeUrl,
  createRateLimiter,
  type SessionPayload,
} from './security';

interface AdsAuthedRequest extends Request {
  session?: SessionPayload;
  rawBody?: Buffer;
}

interface RegisterAdsDeps {
  uploadDir: string;
  requireAdmin: (req: AdsAuthedRequest, res: Response, next: NextFunction) => void;
  requireStaff: (
    allowed: Array<SessionPayload['role']>
  ) => (req: AdsAuthedRequest, res: Response, next: NextFunction) => void;
  sendNotificationViaProvider: (params: {
    channel: 'whatsapp' | 'email';
    recipient: string;
    subject?: string;
    message: string;
  }) => Promise<{ status: 'sent' | 'not_configured' | 'failed'; providerResponse?: string }>;
}

const adsRateLimiter = createRateLimiter(35, 60_000);
const adsUploadLimiter = createRateLimiter(25, 60_000);

const VALID_PLATFORMS = new Set<ServerAdPlatform>([
  'facebook',
  'instagram',
  'tiktok',
  'whatsapp',
  'multi_platform',
]);

const VALID_PROMOTION_TYPES = new Set([
  'mega_store_product',
  'external_product_link',
  'business_website',
  'whatsapp_link',
  'social_media_page',
  'service_promotion',
]);

const VALID_STATUSES = new Set<ServerAdBooking['status']>([
  'new_booking',
  'under_review',
  'awaiting_payment',
  'awaiting_customer_approval',
  'approved',
  'ready_to_launch',
  'campaign_running',
  'paused',
  'completed',
  'rejected',
]);

const STATUS_LABELS: Record<ServerAdBooking['status'], string> = {
  new_booking: 'New Booking',
  under_review: 'Under Review',
  awaiting_payment: 'Awaiting Payment',
  awaiting_customer_approval: 'Awaiting Customer Approval',
  approved: 'Approved',
  ready_to_launch: 'Ready to Launch',
  campaign_running: 'Campaign Running',
  paused: 'Paused',
  completed: 'Completed',
  rejected: 'Rejected',
};

function sanitizePlatforms(raw: unknown): ServerAdPlatform[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<ServerAdPlatform>();
  for (const item of raw) {
    const clean = String(item || '').toLowerCase().trim() as ServerAdPlatform;
    if (VALID_PLATFORMS.has(clean)) unique.add(clean);
  }
  return Array.from(unique);
}

function buildBookingBundle(state: ServerState, booking: ServerAdBooking) {
  return {
    ...booking,
    media: state.adMedia.filter((m) => m.bookingId === booking.id),
    quotes: state.adQuotes
      .filter((q) => q.bookingId === booking.id)
      .sort((a, b) => b.version - a.version),
    payments: state.adPayments
      .filter((p) => p.bookingId === booking.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    campaign: state.adCampaigns.find((c) => c.bookingId === booking.id) || null,
    reports: state.adCampaignReports
      .filter((r) => r.bookingId === booking.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    notifications: state.adNotifications
      .filter((n) => n.bookingId === booking.id && n.recipientRole === 'customer')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
  };
}

function slugifyPackageName(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || `package-${Date.now()}`
  );
}

async function emitAdNotification(
  state: ServerState,
  deps: RegisterAdsDeps,
  payload: {
    bookingId?: string;
    recipientRole: 'customer' | 'admin';
    customerId?: string;
    recipientEmail?: string;
    eventType: string;
    title: string;
    message: string;
    sendEmail?: boolean;
  }
): Promise<ServerAdNotification> {
  let emailStatus = 'not_sent';
  if (payload.sendEmail && payload.recipientEmail && payload.recipientEmail.includes('@')) {
    const res = await deps.sendNotificationViaProvider({
      channel: 'email',
      recipient: payload.recipientEmail,
      subject: `[Mega Store Ads] ${payload.title}`,
      message: payload.message,
    });
    emailStatus = res.status;
  }

  const notif: ServerAdNotification = {
    id: `adnotif-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    bookingId: payload.bookingId,
    recipientRole: payload.recipientRole,
    customerId: payload.customerId,
    recipientEmail: payload.recipientEmail,
    eventType: payload.eventType,
    title: payload.title,
    message: payload.message,
    channel: payload.sendEmail ? 'both' : 'in_app',
    emailStatus,
    isRead: false,
    createdAt: new Date().toISOString(),
  };

  state.adNotifications.unshift(notif);
  state.adNotifications = state.adNotifications.slice(0, 1000);
  return notif;
}

async function mirrorAdRecordToSupabase(table: string, row: Record<string, unknown>, conflictCol = 'id') {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !serviceKey) return;

  try {
    await fetch(`${supabaseUrl}/rest/v1/${table}?on_conflict=${encodeURIComponent(conflictCol)}`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(row),
    });
  } catch {
    // Non-fatal mirror when optional service-role credentials or schema tables are not provisioned yet
  }
}

export function applyVerifiedAdPayment(
  state: ServerState,
  reference: string,
  amountNgn: number,
  provider: string,
  verifiedBy: string
): { payment: typeof state.adPayments[number]; booking: ServerAdBooking } | null {
  const payment = state.adPayments.find((p) => p.reference === reference);
  if (!payment) return null;
  const booking = state.adBookings.find((b) => b.id === payment.bookingId);
  if (!booking) return null;

  payment.status = 'verified';
  payment.amountNgn = amountNgn;
  payment.gateway = provider;
  payment.verifiedBy = verifiedBy;
  payment.verifiedAt = new Date().toISOString();

  booking.paymentStatus = 'paid';
  if (
    booking.status === 'awaiting_payment' ||
    booking.status === 'awaiting_customer_approval' ||
    booking.status === 'new_booking' ||
    booking.status === 'under_review'
  ) {
    booking.status = 'approved';
  }
  booking.updatedAt = new Date().toISOString();

  // Ensure a campaign record exists in ready_to_launch after verified payment
  let campaign = state.adCampaigns.find((c) => c.bookingId === booking.id);
  const quote = payment.quoteId ? state.adQuotes.find((q) => q.id === payment.quoteId) : undefined;
  if (!campaign) {
    campaign = {
      id: `adcamp-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      bookingId: booking.id,
      status: 'ready_to_launch',
      platforms: booking.platforms,
      actualDailyBudgetNgn: quote?.dailyAdBudgetNgn || booking.preferredDailyBudgetNgn,
      progressNotes: 'Payment verified. Awaiting manual campaign setup and launch by Mega Store Ads Admin.',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    state.adCampaigns.unshift(campaign);
  }

  return { payment, booking };
}

export function registerAdsRoutes(app: Express, deps: RegisterAdsDeps) {
  const requireAdsStaff = deps.requireStaff(['super_admin', 'ad_manager']);
  const adsUploadDir = path.resolve(deps.uploadDir, 'ad-media');

  try {
    if (!fs.existsSync(adsUploadDir)) fs.mkdirSync(adsUploadDir, { recursive: true });
  } catch {
    // Ignore on read-only FS
  }

  // --------------------------------------------------------------------------
  // 1. PUBLIC ADVERTISING CATALOG (LIVE ADMIN-CONTROLLED PRICING & PACKAGES)
  // --------------------------------------------------------------------------
  app.get('/api/ads/public-catalog', (_req, res) => {
    const state = getServerState();
    const activePackages = state.adPackages
      .filter((pkg) => pkg.isActive)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    // Strictly real, admin-approved public showcase reports (never fabricated metrics)
    const showcasedReports = state.adCampaignReports
      .filter((r) => r.isPublicShowcase)
      .map((r) => {
        const booking = state.adBookings.find((b) => b.id === r.bookingId);
        return {
          id: r.id,
          title: r.title,
          businessName: booking?.businessName || 'Verified Advertiser',
          platforms: booking?.platforms || [],
          dataSource: r.dataSource,
          impressions: r.impressions,
          reach: r.reach,
          clicks: r.clicks,
          linkVisits: r.linkVisits,
          messagesReceived: r.messagesReceived,
          leadsGenerated: r.leadsGenerated,
          amountSpentNgn: r.amountSpentNgn,
          durationDays: r.durationDays,
          summaryNote: r.summaryNote,
          createdAt: r.createdAt,
        };
      });

    return res.json({
      success: true,
      pricing: state.adPricing,
      packages: activePackages,
      showcasedReports,
    });
  });

  // --------------------------------------------------------------------------
  // 2. VALIDATED ADVERTISING MEDIA UPLOAD (IMAGES <= 10MB, VIDEOS <= 50MB)
  // --------------------------------------------------------------------------
  app.post('/api/ads/upload', adsUploadLimiter, (req, res) => {
    const { mimeType, dataBase64, fileName, mediaKind } = req.body || {};
    if (typeof mimeType !== 'string' || typeof dataBase64 !== 'string') {
      return res.status(400).json({ success: false, error: 'File type and encoded data are required.' });
    }

    const cleanB64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
    if (cleanB64.length > 70 * 1024 * 1024) {
      return res.status(413).json({ success: false, error: 'Uploaded file exceeds the 50 MB server limit.' });
    }

    const buffer = Buffer.from(cleanB64, 'base64');
    const validation = validateAdMediaUpload(mimeType, buffer);
    if (!validation.ok || !validation.ext || !validation.mediaKind) {
      return res.status(400).json({ success: false, error: validation.error || 'Invalid media file.' });
    }

    const safeFileName = sanitizeTextInput(fileName || `creative.${validation.ext}`, 120) || `creative.${validation.ext}`;
    const storedName = `${crypto.randomUUID()}.${validation.ext}`;
    const resolvedTarget = path.resolve(adsUploadDir, storedName);

    if (!resolvedTarget.startsWith(adsUploadDir + path.sep)) {
      return res.status(400).json({ success: false, error: 'Invalid upload destination.' });
    }

    const resolvedKind: 'image' | 'video' | 'banner' =
      validation.mediaKind === 'video'
        ? 'video'
        : mediaKind === 'banner'
        ? 'banner'
        : 'image';

    try {
      if (!fs.existsSync(adsUploadDir)) fs.mkdirSync(adsUploadDir, { recursive: true });
      fs.writeFileSync(resolvedTarget, buffer);
      return res.json({
        success: true,
        media: {
          mediaKind: resolvedKind,
          fileName: safeFileName,
          mimeType: mimeType.toLowerCase().trim(),
          sizeBytes: buffer.length,
          storageProvider: 'server_local',
          storagePath: `ad-media/${storedName}`,
          publicUrl: `/uploads/ad-media/${storedName}`,
        },
      });
    } catch {
      if (validation.mediaKind === 'image' && buffer.length <= 5 * 1024 * 1024) {
        return res.json({
          success: true,
          media: {
            mediaKind: resolvedKind,
            fileName: safeFileName,
            mimeType: mimeType.toLowerCase().trim(),
            sizeBytes: buffer.length,
            storageProvider: 'server_local',
            storagePath: `inline/${storedName}`,
            publicUrl: `data:${mimeType.toLowerCase().trim()};base64,${cleanB64}`,
          },
        });
      }
      return res.status(500).json({
        success: false,
        error: 'Could not save uploaded file on server storage. Configure Supabase Storage or try a smaller file.',
      });
    }
  });

  // --------------------------------------------------------------------------
  // 3. CUSTOMER: SUBMIT BOOKING
  // --------------------------------------------------------------------------
  app.post('/api/ads/bookings', adsRateLimiter, async (req: AdsAuthedRequest, res) => {
    const state = getServerState();
    const body = req.body || {};

    const customerName = sanitizeTextInput(body.customerName, 140);
    const email = sanitizeTextInput(body.email, 160).toLowerCase();
    const phoneWhatsapp = sanitizeTextInput(body.phoneWhatsapp, 40);
    const businessName = sanitizeTextInput(body.businessName, 160);
    const itemName = sanitizeTextInput(body.itemName, 200);
    const objective = sanitizeTextInput(body.objective, 120);
    const targetAudience = sanitizeTextInput(body.targetAudience, 300);
    const targetLocation = sanitizeTextInput(body.targetLocation, 200);
    const description = sanitizeTextInput(body.description, 2500);
    const captionText = sanitizeTextInput(body.captionText, 1500);
    const extraInstructions = sanitizeTextInput(body.extraInstructions, 1500);
    const promotionType = String(body.promotionType || 'service_promotion');
    const platforms = sanitizePlatforms(body.platforms);

    if (!customerName || !email || !email.includes('@') || !phoneWhatsapp || !businessName) {
      return res.status(400).json({
        success: false,
        error: 'Customer name, valid email address, WhatsApp/phone number, and business name are required.',
      });
    }
    if (!itemName || !objective || !targetAudience || !targetLocation) {
      return res.status(400).json({
        success: false,
        error: 'Product/service name, campaign objective, target audience, and target location are required.',
      });
    }
    if (!VALID_PROMOTION_TYPES.has(promotionType)) {
      return res.status(400).json({ success: false, error: 'Invalid promotion type.' });
    }
    if (platforms.length === 0) {
      return res.status(400).json({ success: false, error: 'Select at least one advertising platform.' });
    }

    const durationDays = Math.max(
      state.adPricing.minCampaignDays || 1,
      Math.min(state.adPricing.maxCampaignDays || 90, Math.round(Number(body.preferredDurationDays || 0)))
    );
    const dailyBudgetNgn = Math.max(0, Number(body.preferredDailyBudgetNgn || 0));
    if (!Number.isFinite(dailyBudgetNgn) || dailyBudgetNgn <= 0) {
      return res.status(400).json({
        success: false,
        error: 'Preferred daily advertising budget must be greater than zero.',
      });
    }

    const targetUrl = sanitizeSafeUrl(body.targetUrl);
    if (body.targetUrl && !targetUrl) {
      return res.status(400).json({
        success: false,
        error: 'Target link must start with https:// or http:// (or be a valid relative store link).',
      });
    }

    const selectedPkg = body.packageId
      ? state.adPackages.find((p) => p.id === String(body.packageId))
      : undefined;

    const now = new Date().toISOString();
    const bookingId = `adb-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const bookingReference = `MGA-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const booking: ServerAdBooking = {
      id: bookingId,
      bookingReference,
      customerId: body.customerId ? sanitizeTextInput(body.customerId, 120) : undefined,
      customerName,
      email,
      phoneWhatsapp,
      businessName,
      promotionType: promotionType as ServerAdBooking['promotionType'],
      megaProductId: body.megaProductId ? sanitizeTextInput(body.megaProductId, 120) : undefined,
      megaProductTitle: body.megaProductTitle ? sanitizeTextInput(body.megaProductTitle, 200) : undefined,
      targetUrl,
      itemName,
      packageId: selectedPkg?.id,
      packageName: selectedPkg?.name,
      platforms,
      objective,
      targetAudience,
      targetLocation,
      preferredDurationDays: durationDays,
      preferredDailyBudgetNgn: dailyBudgetNgn,
      estimatedTotalBudgetNgn: Math.round(dailyBudgetNgn * durationDays),
      description,
      captionText,
      extraInstructions,
      status: 'new_booking',
      paymentStatus: 'unpaid',
      mediaRevisionRequested: false,
      createdAt: now,
      updatedAt: now,
    };

    const incomingMedia = Array.isArray(body.media) ? body.media.slice(0, 12) : [];
    const savedMedia: ServerAdMediaItem[] = [];
    for (const item of incomingMedia) {
      const publicUrl = sanitizeSafeUrl(item?.publicUrl);
      if (!publicUrl) continue;
      const kind =
        item?.mediaKind === 'video' ? 'video' : item?.mediaKind === 'banner' ? 'banner' : 'image';
      const mediaRecord: ServerAdMediaItem = {
        id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        bookingId,
        customerId: booking.customerId,
        mediaKind: kind,
        fileName: sanitizeTextInput(item?.fileName || 'creative', 120),
        mimeType: sanitizeTextInput(item?.mimeType || 'image/jpeg', 80),
        sizeBytes: Math.max(0, Number(item?.sizeBytes || 0)),
        storageProvider: item?.storageProvider === 'supabase' ? 'supabase' : 'server_local',
        storagePath: sanitizeTextInput(item?.storagePath || '', 260),
        publicUrl,
        caption: sanitizeTextInput(item?.caption || '', 400),
        isRevision: false,
        createdAt: now,
      };
      savedMedia.push(mediaRecord);
      state.adMedia.unshift(mediaRecord);
    }

    state.adBookings.unshift(booking);
    state.adBookings = state.adBookings.slice(0, 1000);

    await emitAdNotification(state, deps, {
      bookingId: booking.id,
      recipientRole: 'customer',
      customerId: booking.customerId,
      recipientEmail: booking.email,
      eventType: 'booking_submitted',
      title: `Ad Booking Received (${bookingReference})`,
      message: `Thank you ${customerName}. Your advertising submission for "${itemName}" is now in review. No campaign has launched yet — our Ads Admin will review your materials and send an itemized quotation before payment.`,
      sendEmail: true,
    });

    await emitAdNotification(state, deps, {
      bookingId: booking.id,
      recipientRole: 'admin',
      recipientEmail: state.adminEmail,
      eventType: 'admin_new_booking',
      title: `New Ad Booking: ${businessName}`,
      message: `${customerName} submitted a ${platforms.join(', ')} campaign for "${itemName}" (Preferred budget: ₦${dailyBudgetNgn.toLocaleString()}/day × ${durationDays} days). Ref: ${bookingReference}.`,
      sendEmail: true,
    });

    appendAuditLog(state, {
      actorId: booking.email,
      actorRole: 'customer',
      action: 'AD_BOOKING_CREATED',
      targetType: 'ad_booking',
      targetId: booking.id,
      details: `Booking ${bookingReference} submitted for ${businessName} (${platforms.join(', ')}).`,
      ip: req.ip,
    });

    saveServerState(state);

    void mirrorAdRecordToSupabase('ad_bookings', {
      id: booking.id,
      booking_reference: booking.bookingReference,
      customer_external_id: booking.customerId || null,
      customer_name: booking.customerName,
      email: booking.email,
      phone_whatsapp: booking.phoneWhatsapp,
      business_name: booking.businessName,
      promotion_type: booking.promotionType,
      mega_product_id: booking.megaProductId || null,
      mega_product_title: booking.megaProductTitle || null,
      target_url: booking.targetUrl || '',
      item_name: booking.itemName,
      package_id: booking.packageId || null,
      package_name: booking.packageName || null,
      platforms: booking.platforms,
      objective: booking.objective,
      target_audience: booking.targetAudience,
      target_location: booking.targetLocation,
      preferred_duration_days: booking.preferredDurationDays,
      preferred_daily_budget_ngn: booking.preferredDailyBudgetNgn,
      estimated_total_budget_ngn: booking.estimatedTotalBudgetNgn,
      description: booking.description,
      caption_text: booking.captionText,
      extra_instructions: booking.extraInstructions,
      status: booking.status,
      payment_status: booking.paymentStatus,
      created_at: booking.createdAt,
      updated_at: booking.updatedAt,
    });

    return res.status(201).json({
      success: true,
      booking: buildBookingBundle(state, booking),
      mediaCount: savedMedia.length,
    });
  });

  // --------------------------------------------------------------------------
  // 4. CUSTOMER: VIEW MY ADVERTISEMENTS
  // --------------------------------------------------------------------------
  app.get('/api/ads/my-bookings', (req, res) => {
    const state = getServerState();
    const customerId = String(req.query.customerId || '').trim();
    const email = String(req.query.email || '').trim().toLowerCase();
    const ref = String(req.query.reference || '').trim().toUpperCase();

    if (!customerId && !email && !ref) {
      return res.status(400).json({
        success: false,
        error: 'Provide account email, customer ID, or booking reference.',
      });
    }

    const matched = state.adBookings.filter((b) => {
      if (ref && b.bookingReference.toUpperCase() === ref) return true;
      if (customerId && b.customerId && b.customerId === customerId) return true;
      if (email && b.email.toLowerCase() === email) return true;
      return false;
    });

    return res.json({
      success: true,
      bookings: matched.map((b) => buildBookingBundle(state, b)),
    });
  });

  // --------------------------------------------------------------------------
  // 5. CUSTOMER: UPLOAD REVISED MEDIA WHEN REQUESTED BY ADMIN
  // --------------------------------------------------------------------------
  app.post('/api/ads/bookings/:id/media', adsUploadLimiter, async (req, res) => {
    const state = getServerState();
    const booking = state.adBookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ success: false, error: 'Ad booking not found.' });

    const { email, customerId, media } = req.body || {};
    const ownerMatch =
      (email && String(email).trim().toLowerCase() === booking.email.toLowerCase()) ||
      (customerId && booking.customerId && String(customerId).trim() === booking.customerId);
    if (!ownerMatch) {
      return res.status(403).json({ success: false, error: 'Not authorized to update this booking.' });
    }

    const items = Array.isArray(media) ? media.slice(0, 8) : [];
    const added: ServerAdMediaItem[] = [];
    for (const item of items) {
      const publicUrl = sanitizeSafeUrl(item?.publicUrl);
      if (!publicUrl) continue;
      const rec: ServerAdMediaItem = {
        id: `adm-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        bookingId: booking.id,
        customerId: booking.customerId,
        mediaKind: item?.mediaKind === 'video' ? 'video' : item?.mediaKind === 'banner' ? 'banner' : 'image',
        fileName: sanitizeTextInput(item?.fileName || 'revision', 120),
        mimeType: sanitizeTextInput(item?.mimeType || 'image/jpeg', 80),
        sizeBytes: Math.max(0, Number(item?.sizeBytes || 0)),
        storageProvider: item?.storageProvider === 'supabase' ? 'supabase' : 'server_local',
        storagePath: sanitizeTextInput(item?.storagePath || '', 260),
        publicUrl,
        caption: sanitizeTextInput(item?.caption || '', 400),
        isRevision: true,
        createdAt: new Date().toISOString(),
      };
      added.push(rec);
      state.adMedia.unshift(rec);
    }

    if (added.length === 0) {
      return res.status(400).json({ success: false, error: 'No valid media items supplied.' });
    }

    booking.mediaRevisionRequested = false;
    booking.status = 'under_review';
    booking.updatedAt = new Date().toISOString();

    await emitAdNotification(state, deps, {
      bookingId: booking.id,
      recipientRole: 'admin',
      recipientEmail: state.adminEmail,
      eventType: 'media_revision_uploaded',
      title: `New Media Uploaded (${booking.bookingReference})`,
      message: `${booking.customerName} uploaded ${added.length} revised media file(s) for "${booking.itemName}".`,
      sendEmail: true,
    });

    saveServerState(state);
    return res.json({ success: true, booking: buildBookingBundle(state, booking), added });
  });

  // --------------------------------------------------------------------------
  // 6. CUSTOMER: APPROVE OR REJECT ADMIN QUOTATION (CANNOT ALTER PRICE/BUDGET)
  // --------------------------------------------------------------------------
  app.post('/api/ads/bookings/:id/quote-decision', adsRateLimiter, async (req, res) => {
    const state = getServerState();
    const booking = state.adBookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ success: false, error: 'Ad booking not found.' });

    const { quoteId, decision, customerNote, email, customerId } = req.body || {};
    const ownerMatch =
      (email && String(email).trim().toLowerCase() === booking.email.toLowerCase()) ||
      (customerId && booking.customerId && String(customerId).trim() === booking.customerId);
    if (!ownerMatch) {
      return res.status(403).json({ success: false, error: 'Only the booking owner can respond to this quotation.' });
    }

    const quote = state.adQuotes.find((q) => q.id === String(quoteId) && q.bookingId === booking.id);
    if (!quote || quote.status !== 'sent') {
      return res.status(400).json({ success: false, error: 'No active pending quotation found.' });
    }
    if (decision !== 'approve' && decision !== 'reject') {
      return res.status(400).json({ success: false, error: 'Decision must be "approve" or "reject".' });
    }

    const now = new Date().toISOString();
    quote.status = decision === 'approve' ? 'approved' : 'rejected';
    quote.customerNote = sanitizeTextInput(customerNote || '', 600);
    quote.respondedAt = now;

    booking.status = decision === 'approve' ? 'awaiting_payment' : 'under_review';
    booking.updatedAt = now;

    await emitAdNotification(state, deps, {
      bookingId: booking.id,
      recipientRole: 'admin',
      recipientEmail: state.adminEmail,
      eventType: decision === 'approve' ? 'quote_approved' : 'quote_rejected',
      title: `Quotation ${decision === 'approve' ? 'Approved' : 'Declined'} (${booking.bookingReference})`,
      message: `${booking.customerName} ${decision === 'approve' ? 'approved' : 'declined'} quotation ${quote.quoteNumber} (₦${quote.totalAmountNgn.toLocaleString()}).${quote.customerNote ? ` Note: ${quote.customerNote}` : ''}`,
      sendEmail: true,
    });

    appendAuditLog(state, {
      actorId: booking.email,
      actorRole: 'customer',
      action: decision === 'approve' ? 'AD_QUOTE_APPROVED' : 'AD_QUOTE_REJECTED',
      targetType: 'ad_quote',
      targetId: quote.id,
      details: `${quote.quoteNumber} ${decision}d by customer (${booking.bookingReference}).`,
    });

    saveServerState(state);
    return res.json({ success: true, booking: buildBookingBundle(state, booking) });
  });

  // --------------------------------------------------------------------------
  // 7. CUSTOMER: INITIALIZE & VERIFY AD PAYMENT (STRICTLY SERVER-PRICED QUOTE)
  // --------------------------------------------------------------------------
  app.post('/api/ads/payments/initialize', adsRateLimiter, async (req, res) => {
    const state = getServerState();
    const { bookingId, quoteId, provider = 'paystack', email, customerId, callbackUrl } = req.body || {};

    const booking = state.adBookings.find((b) => b.id === String(bookingId));
    if (!booking) return res.status(404).json({ success: false, error: 'Ad booking not found.' });

    const ownerMatch =
      (email && String(email).trim().toLowerCase() === booking.email.toLowerCase()) ||
      (customerId && booking.customerId && String(customerId).trim() === booking.customerId);
    if (!ownerMatch) {
      return res.status(403).json({ success: false, error: 'Not authorized to pay for this booking.' });
    }

    const quote = state.adQuotes.find(
      (q) => q.id === String(quoteId) && q.bookingId === booking.id && q.status === 'approved'
    );
    if (!quote) {
      return res.status(400).json({
        success: false,
        error: 'Approve your admin-issued quotation before initiating payment.',
      });
    }

    const gw = state.paymentGateways.find((g) => g.provider === provider && g.isActive);
    if (!gw) {
      return res.status(400).json({ success: false, error: `Payment gateway "${provider}" is not active.` });
    }

    // Amount ALWAYS comes from the server-stored approved quote (never client input)
    const amountNgn = Math.round(quote.totalAmountNgn);
    if (!Number.isFinite(amountNgn) || amountNgn <= 0) {
      return res.status(400).json({ success: false, error: 'Quotation amount must be greater than zero.' });
    }

    const reference = `MGS-AD-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const now = new Date().toISOString();

    state.adPayments.unshift({
      id: `adpay-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      bookingId: booking.id,
      quoteId: quote.id,
      customerId: booking.customerId,
      reference,
      gateway: gw.provider,
      amountNgn,
      currency: 'NGN',
      status: 'initialized',
      createdAt: now,
    });

    state.transactions.unshift({
      id: `tx-${Date.now()}`,
      reference,
      provider: gw.provider,
      purpose: 'ad_campaign',
      amountNgn,
      status: 'initialized',
      email: booking.email,
      orderNumber: booking.bookingReference,
      createdAt: now,
    });
    state.transactions = state.transactions.slice(0, 500);
    saveServerState(state);

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (gw.provider === 'paystack' && paystackSecret) {
      try {
        const resp = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: booking.email,
            amount: Math.round(amountNgn * 100),
            reference,
            callback_url: sanitizeSafeUrl(callbackUrl) || undefined,
            metadata: {
              purpose: 'ad_campaign',
              bookingId: booking.id,
              bookingReference: booking.bookingReference,
              quoteId: quote.id,
            },
          }),
        });
        const data = (await resp.json()) as {
          status?: boolean;
          data?: { authorization_url?: string; access_code?: string };
        };
        if (resp.ok && data.status) {
          return res.json({
            success: true,
            reference,
            provider: gw.provider,
            amountNgn,
            publicKey: gw.publicKey || process.env.VITE_PAYSTACK_PUBLIC_KEY || '',
            authorizationUrl: data.data?.authorization_url,
            accessCode: data.data?.access_code,
            mode: 'live_gateway',
          });
        }
      } catch (err) {
        console.warn('Paystack ad initialize error:', err);
      }
    }

    return res.json({
      success: true,
      reference,
      provider: gw.provider,
      amountNgn,
      publicKey: gw.publicKey || process.env.VITE_PAYSTACK_PUBLIC_KEY || '',
      contractCode: gw.contractCode || process.env.VITE_MONNIFY_CONTRACT_CODE || '',
      mode: gw.provider === 'bank_transfer' ? 'bank_transfer_admin_confirm' : 'gateway_public_key_required',
    });
  });

  app.post('/api/ads/payments/verify', adsRateLimiter, async (req, res) => {
    const state = getServerState();
    const { reference, provider = 'paystack' } = req.body || {};
    if (!reference) {
      return res.status(400).json({ success: false, error: 'Payment reference is required.' });
    }

    const payment = state.adPayments.find((p) => p.reference === String(reference));
    if (!payment) {
      return res.status(404).json({ success: false, error: 'Advertising payment record not found.' });
    }
    if (payment.status === 'verified') {
      const booking = state.adBookings.find((b) => b.id === payment.bookingId);
      return res.json({
        success: true,
        alreadyVerified: true,
        booking: booking ? buildBookingBundle(state, booking) : null,
      });
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const monnifyApiKey = process.env.MONNIFY_API_KEY?.trim();
    const monnifySecret = process.env.MONNIFY_SECRET_KEY?.trim();

    let verified = false;
    let verifiedAmountNgn = 0;

    if (provider === 'paystack') {
      if (!paystackSecret) {
        return res.status(400).json({
          success: false,
          status: 'not_configured',
          error: 'PAYSTACK_SECRET_KEY is not configured on the server. Payment screenshots cannot be accepted as proof; configure your secret key or have an admin verify bank transfer settlement.',
        });
      }
      const resp = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(String(reference))}`, {
        headers: { Authorization: `Bearer ${paystackSecret}` },
      });
      const data = (await resp.json()) as {
        status?: boolean;
        message?: string;
        data?: { status?: string; amount?: number };
      };
      if (!resp.ok || !data.status || data.data?.status !== 'success') {
        payment.status = 'failed';
        saveServerState(state);
        return res.status(400).json({
          success: false,
          error: data.message || 'Paystack has not confirmed this payment yet.',
        });
      }
      verified = true;
      verifiedAmountNgn = Math.round((data.data.amount || 0) / 100);
    } else if (provider === 'monnify') {
      if (!monnifyApiKey || !monnifySecret) {
        return res.status(400).json({
          success: false,
          status: 'not_configured',
          error: 'MONNIFY_API_KEY and MONNIFY_SECRET_KEY are required on the server to verify Monnify payments.',
        });
      }
      const creds = Buffer.from(`${monnifyApiKey}:${monnifySecret}`).toString('base64');
      const authResp = await fetch('https://api.monnify.com/api/v1/auth/login', {
        method: 'POST',
        headers: { Authorization: `Basic ${creds}` },
      });
      const authData = (await authResp.json()) as { responseBody?: { accessToken?: string } };
      const accessToken = authData.responseBody?.accessToken;
      if (!accessToken) {
        return res.status(502).json({ success: false, error: 'Could not authenticate with Monnify API.' });
      }
      const txResp = await fetch(`https://api.monnify.com/api/v2/transactions/${encodeURIComponent(String(reference))}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const txData = (await txResp.json()) as {
        requestSuccessful?: boolean;
        responseBody?: { paymentStatus?: string; amountPaid?: number };
      };
      if (!txResp.ok || !txData.requestSuccessful || txData.responseBody?.paymentStatus !== 'PAID') {
        return res.status(400).json({ success: false, error: 'Monnify transaction is not marked PAID.' });
      }
      verified = true;
      verifiedAmountNgn = Number(txData.responseBody.amountPaid || 0);
    } else {
      return res.status(400).json({
        success: false,
        error: 'Bank transfers must be confirmed directly by the administrator after settlement review.',
      });
    }

    if (verified && verifiedAmountNgn < payment.amountNgn) {
      return res.status(400).json({
        success: false,
        error: `Verified amount (₦${verifiedAmountNgn.toLocaleString()}) is less than the approved invoice total (₦${payment.amountNgn.toLocaleString()}).`,
      });
    }

    const result = applyVerifiedAdPayment(state, String(reference), verifiedAmountNgn, String(provider), `${provider}_api`);
    if (!result) {
      return res.status(404).json({ success: false, error: 'Could not link verified payment to booking.' });
    }

    const tx = state.transactions.find((t) => t.reference === String(reference));
    if (tx) {
      tx.status = 'verified';
      tx.amountNgn = verifiedAmountNgn;
      tx.verifiedAt = new Date().toISOString();
    }

    await emitAdNotification(state, deps, {
      bookingId: result.booking.id,
      recipientRole: 'customer',
      customerId: result.booking.customerId,
      recipientEmail: result.booking.email,
      eventType: 'payment_confirmed',
      title: `Payment Confirmed (${result.booking.bookingReference})`,
      message: `We verified your payment of ₦${verifiedAmountNgn.toLocaleString()} via ${provider}. Your campaign is now approved and queued for manual launch by our Ads Admin.`,
      sendEmail: true,
    });

    await emitAdNotification(state, deps, {
      bookingId: result.booking.id,
      recipientRole: 'admin',
      recipientEmail: state.adminEmail,
      eventType: 'admin_payment_verified',
      title: `Ad Payment Verified (${result.booking.bookingReference})`,
      message: `₦${verifiedAmountNgn.toLocaleString()} verified via ${provider} for ${result.booking.businessName}. Ready to launch manually.`,
      sendEmail: true,
    });

    appendAuditLog(state, {
      actorId: result.booking.email,
      actorRole: 'customer',
      action: 'AD_PAYMENT_VERIFIED',
      targetType: 'ad_payment',
      targetId: result.payment.id,
      details: `Verified ₦${verifiedAmountNgn.toLocaleString()} for ${result.booking.bookingReference} (${provider}).`,
    });

    saveServerState(state);
    return res.json({
      success: true,
      verified: true,
      booking: buildBookingBundle(state, result.booking),
    });
  });

  // --------------------------------------------------------------------------
  // 8. ADMIN: ADS CAMPAIGN MANAGER OVERVIEW
  // --------------------------------------------------------------------------
  app.get('/api/admin/ads/overview', requireAdsStaff, (_req, res) => {
    const state = getServerState();
    const bundles = state.adBookings
      .map((b) => buildBookingBundle(state, b))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return res.json({
      success: true,
      pricing: state.adPricing,
      packages: [...state.adPackages].sort((a, b) => a.sortOrder - b.sortOrder),
      bookings: bundles,
      payments: state.adPayments,
      reports: state.adCampaignReports,
      notifications: state.adNotifications.filter((n) => n.recipientRole === 'admin').slice(0, 100),
    });
  });

  // --------------------------------------------------------------------------
  // 9. ADMIN: PRICING MANAGEMENT (SUPER ADMIN CONTROL)
  // --------------------------------------------------------------------------
  app.put('/api/admin/ads/pricing', deps.requireAdmin, (req: AdsAuthedRequest, res) => {
    const state = getServerState();
    const body = req.body || {};

    const incomingFees = body.platformDailyFees || {};
    const nextFees: Record<ServerAdPlatform, number> = {
      facebook: Math.max(0, Number(incomingFees.facebook ?? state.adPricing.platformDailyFees.facebook ?? 0)),
      instagram: Math.max(0, Number(incomingFees.instagram ?? state.adPricing.platformDailyFees.instagram ?? 0)),
      tiktok: Math.max(0, Number(incomingFees.tiktok ?? state.adPricing.platformDailyFees.tiktok ?? 0)),
      whatsapp: Math.max(0, Number(incomingFees.whatsapp ?? state.adPricing.platformDailyFees.whatsapp ?? 0)),
      multi_platform: Math.max(
        0,
        Number(incomingFees.multi_platform ?? state.adPricing.platformDailyFees.multi_platform ?? 0)
      ),
    };

    const budgetOptions = Array.isArray(body.dailyBudgetOptions)
      ? body.dailyBudgetOptions
          .map((n: unknown) => Math.round(Number(n)))
          .filter((n: number) => Number.isFinite(n) && n > 0)
          .sort((a: number, b: number) => a - b)
      : state.adPricing.dailyBudgetOptions;

    state.adPricing = {
      ...state.adPricing,
      platformDailyFees: nextFees,
      dailyBudgetOptions: budgetOptions.length > 0 ? budgetOptions : [3000, 5000, 10000],
      minCampaignDays: Math.max(1, Math.min(60, Math.round(Number(body.minCampaignDays ?? state.adPricing.minCampaignDays)))),
      maxCampaignDays: Math.max(1, Math.min(365, Math.round(Number(body.maxCampaignDays ?? state.adPricing.maxCampaignDays)))),
      defaultServiceChargeNgn: Math.max(
        0,
        Math.round(Number(body.defaultServiceChargeNgn ?? state.adPricing.defaultServiceChargeNgn))
      ),
      discountEnabled: Boolean(body.discountEnabled ?? state.adPricing.discountEnabled),
      discountPercent: Math.max(0, Math.min(90, Number(body.discountPercent ?? state.adPricing.discountPercent))),
      discountLabel: sanitizeTextInput(body.discountLabel ?? state.adPricing.discountLabel, 80),
      pricingNote: sanitizeTextInput(body.pricingNote ?? state.adPricing.pricingNote, 400),
      updatedBy: req.session?.name || state.adminName,
      updatedAt: new Date().toISOString(),
    };

    appendAuditLog(state, {
      actorId: req.session?.sub || state.adminEmail,
      actorRole: 'super_admin',
      action: 'AD_PRICING_UPDATED',
      targetType: 'ad_pricing',
      targetId: 'default',
      details: `Updated platform daily fees (FB ₦${nextFees.facebook}, IG ₦${nextFees.instagram}, TT ₦${nextFees.tiktok}, WA ₦${nextFees.whatsapp}, Multi ₦${nextFees.multi_platform}).`,
    });

    saveServerState(state);
    return res.json({ success: true, pricing: state.adPricing });
  });

  // --------------------------------------------------------------------------
  // 10. ADMIN: ADVERTISING PACKAGES CRUD
  // --------------------------------------------------------------------------
  app.post('/api/admin/ads/packages', deps.requireAdmin, (req: AdsAuthedRequest, res) => {
    const state = getServerState();
    const body = req.body || {};
    const name = sanitizeTextInput(body.name, 120);
    if (!name) return res.status(400).json({ success: false, error: 'Package name is required.' });

    const now = new Date().toISOString();
    const pkg: ServerAdPackage = {
      id: `adpkg-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      slug: `${slugifyPackageName(name)}-${crypto.randomBytes(2).toString('hex')}`,
      tagline: sanitizeTextInput(body.tagline || '', 160),
      description: sanitizeTextInput(body.description || '', 800),
      platforms: sanitizePlatforms(body.platforms).length > 0 ? sanitizePlatforms(body.platforms) : ['facebook'],
      dailyManagementFeeNgn: Math.max(0, Math.round(Number(body.dailyManagementFeeNgn || 0))),
      suggestedDailyAdSpendNgn: Math.max(0, Math.round(Number(body.suggestedDailyAdSpendNgn || 0))),
      minDurationDays: Math.max(1, Math.round(Number(body.minDurationDays || state.adPricing.minCampaignDays || 3))),
      serviceChargeNgn: Math.max(0, Math.round(Number(body.serviceChargeNgn || 0))),
      discountPercent: Math.max(0, Math.min(90, Number(body.discountPercent || 0))),
      features: Array.isArray(body.features)
        ? body.features.map((f: unknown) => sanitizeTextInput(f, 140)).filter(Boolean).slice(0, 10)
        : [],
      isFeatured: Boolean(body.isFeatured),
      isActive: body.isActive !== false,
      sortOrder: Number(body.sortOrder ?? state.adPackages.length + 1),
      createdAt: now,
      updatedAt: now,
    };

    state.adPackages.push(pkg);
    appendAuditLog(state, {
      actorId: req.session?.sub || state.adminEmail,
      actorRole: 'super_admin',
      action: 'AD_PACKAGE_CREATED',
      targetType: 'ad_package',
      targetId: pkg.id,
      details: `Created package "${pkg.name}" (₦${pkg.dailyManagementFeeNgn}/day mgmt fee).`,
    });
    saveServerState(state);
    return res.status(201).json({ success: true, package: pkg });
  });

  app.patch('/api/admin/ads/packages/:id', deps.requireAdmin, (req: AdsAuthedRequest, res) => {
    const state = getServerState();
    const pkg = state.adPackages.find((p) => p.id === req.params.id);
    if (!pkg) return res.status(404).json({ success: false, error: 'Package not found.' });

    const body = req.body || {};
    if (body.name !== undefined) pkg.name = sanitizeTextInput(body.name, 120) || pkg.name;
    if (body.tagline !== undefined) pkg.tagline = sanitizeTextInput(body.tagline, 160);
    if (body.description !== undefined) pkg.description = sanitizeTextInput(body.description, 800);
    if (Array.isArray(body.platforms)) {
      const cleaned = sanitizePlatforms(body.platforms);
      if (cleaned.length > 0) pkg.platforms = cleaned;
    }
    if (body.dailyManagementFeeNgn !== undefined) {
      pkg.dailyManagementFeeNgn = Math.max(0, Math.round(Number(body.dailyManagementFeeNgn)));
    }
    if (body.suggestedDailyAdSpendNgn !== undefined) {
      pkg.suggestedDailyAdSpendNgn = Math.max(0, Math.round(Number(body.suggestedDailyAdSpendNgn)));
    }
    if (body.minDurationDays !== undefined) {
      pkg.minDurationDays = Math.max(1, Math.round(Number(body.minDurationDays)));
    }
    if (body.serviceChargeNgn !== undefined) {
      pkg.serviceChargeNgn = Math.max(0, Math.round(Number(body.serviceChargeNgn)));
    }
    if (body.discountPercent !== undefined) {
      pkg.discountPercent = Math.max(0, Math.min(90, Number(body.discountPercent)));
    }
    if (Array.isArray(body.features)) {
      pkg.features = body.features.map((f: unknown) => sanitizeTextInput(f, 140)).filter(Boolean).slice(0, 10);
    }
    if (body.isFeatured !== undefined) pkg.isFeatured = Boolean(body.isFeatured);
    if (body.isActive !== undefined) pkg.isActive = Boolean(body.isActive);
    if (body.sortOrder !== undefined) pkg.sortOrder = Number(body.sortOrder);
    pkg.updatedAt = new Date().toISOString();

    saveServerState(state);
    return res.json({ success: true, package: pkg });
  });

  app.delete('/api/admin/ads/packages/:id', deps.requireAdmin, (req: AdsAuthedRequest, res) => {
    const state = getServerState();
    const before = state.adPackages.length;
    state.adPackages = state.adPackages.filter((p) => p.id !== req.params.id);
    if (state.adPackages.length === before) {
      return res.status(404).json({ success: false, error: 'Package not found.' });
    }
    saveServerState(state);
    return res.json({ success: true });
  });

  // --------------------------------------------------------------------------
  // 11. ADMIN: REVIEW BOOKING, EDIT CAPTION, REQUEST MEDIA, UPDATE STATUS
  // --------------------------------------------------------------------------
  app.patch('/api/admin/ads/bookings/:id', requireAdsStaff, async (req: AdsAuthedRequest, res) => {
    const state = getServerState();
    const booking = state.adBookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ success: false, error: 'Ad booking not found.' });

    const body = req.body || {};
    const prevStatus = booking.status;
    let notifyTitle = '';
    let notifyMsg = '';
    let eventType = 'booking_updated';

    if (body.captionText !== undefined) {
      booking.captionText = sanitizeTextInput(body.captionText, 1500);
    }
    if (body.adminNotes !== undefined) {
      booking.adminNotes = sanitizeTextInput(body.adminNotes, 1500);
    }
    if (body.rejectionReason !== undefined) {
      booking.rejectionReason = sanitizeTextInput(body.rejectionReason, 800);
    }
    if (body.mediaRevisionRequested !== undefined) {
      booking.mediaRevisionRequested = Boolean(body.mediaRevisionRequested);
      booking.mediaRevisionNote = sanitizeTextInput(body.mediaRevisionNote || '', 800);
      if (booking.mediaRevisionRequested) {
        booking.status = 'under_review';
        eventType = 'media_requested';
        notifyTitle = `New Media Requested (${booking.bookingReference})`;
        notifyMsg = `Our Ads team reviewed "${booking.itemName}" and requested updated images or video. ${booking.mediaRevisionNote || 'Please upload clearer promotional media from My Advertisements.'}`;
      }
    }
    if (body.status !== undefined) {
      const nextStatus = String(body.status) as ServerAdBooking['status'];
      if (!VALID_STATUSES.has(nextStatus)) {
        return res.status(400).json({ success: false, error: 'Invalid campaign status.' });
      }
      booking.status = nextStatus;
      if (nextStatus !== prevStatus && !notifyTitle) {
        eventType = `status_${nextStatus}`;
        notifyTitle = `Campaign Status: ${STATUS_LABELS[nextStatus]} (${booking.bookingReference})`;
        notifyMsg =
          nextStatus === 'rejected'
            ? `Your ad submission "${booking.itemName}" was rejected.${booking.rejectionReason ? ` Reason: ${booking.rejectionReason}` : ''}`
            : nextStatus === 'campaign_running'
            ? `Great news! Your campaign "${booking.itemName}" has been manually launched and is now running.`
            : nextStatus === 'paused'
            ? `Your campaign "${booking.itemName}" has been paused by the Mega Store Ads team.`
            : nextStatus === 'completed'
            ? `Your campaign "${booking.itemName}" has completed. Check My Advertisements for performance updates and reports.`
            : `Your booking "${booking.itemName}" status is now ${STATUS_LABELS[nextStatus]}.`;
      }
    }
    booking.updatedAt = new Date().toISOString();

    if (notifyTitle) {
      await emitAdNotification(state, deps, {
        bookingId: booking.id,
        recipientRole: 'customer',
        customerId: booking.customerId,
        recipientEmail: booking.email,
        eventType,
        title: notifyTitle,
        message: notifyMsg,
        sendEmail: true,
      });
    }

    appendAuditLog(state, {
      actorId: req.session?.sub || state.adminEmail,
      actorRole: req.session?.role || 'super_admin',
      action: 'AD_BOOKING_UPDATED',
      targetType: 'ad_booking',
      targetId: booking.id,
      details: `Updated ${booking.bookingReference}: status=${booking.status}, mediaRevision=${booking.mediaRevisionRequested}.`,
    });

    saveServerState(state);
    return res.json({ success: true, booking: buildBookingBundle(state, booking) });
  });

  // --------------------------------------------------------------------------
  // 12. ADMIN: CREATE & SEND ITEMIZED QUOTATION (SEPARATE MGMT FEE & AD SPEND)
  // --------------------------------------------------------------------------
  app.post('/api/admin/ads/bookings/:id/quote', deps.requireAdmin, async (req: AdsAuthedRequest, res) => {
    const state = getServerState();
    const booking = state.adBookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ success: false, error: 'Ad booking not found.' });

    const body = req.body || {};
    const dailyManagementFeeNgn = Math.max(0, Math.round(Number(body.dailyManagementFeeNgn || 0)));
    const dailyAdBudgetNgn = Math.max(0, Math.round(Number(body.dailyAdBudgetNgn || 0)));
    const durationDays = Math.max(1, Math.min(365, Math.round(Number(body.durationDays || booking.preferredDurationDays || 1))));
    const additionalChargesNgn = Math.max(0, Math.round(Number(body.additionalChargesNgn || 0)));
    const discountAmountNgn = Math.max(0, Math.round(Number(body.discountAmountNgn || 0)));

    const totalManagementFeeNgn = dailyManagementFeeNgn * durationDays;
    const totalAdSpendNgn = dailyAdBudgetNgn * durationDays;
    const grossTotal = totalManagementFeeNgn + totalAdSpendNgn + additionalChargesNgn;
    const totalAmountNgn = Math.max(0, grossTotal - discountAmountNgn);

    if (totalAmountNgn <= 0) {
      return res.status(400).json({ success: false, error: 'Quotation total must be greater than ₦0.' });
    }

    // Mark earlier quotes as superseded
    const existingQuotes = state.adQuotes.filter((q) => q.bookingId === booking.id);
    for (const eq of existingQuotes) {
      if (eq.status === 'sent' || eq.status === 'draft') {
        eq.status = 'superseded';
      }
    }

    const version = existingQuotes.length + 1;
    const now = new Date().toISOString();
    const quote: ServerAdQuote = {
      id: `adq-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      bookingId: booking.id,
      quoteNumber: `QT-${booking.bookingReference.replace('MGA-', '')}-V${version}`,
      version,
      dailyManagementFeeNgn,
      dailyAdBudgetNgn,
      durationDays,
      totalManagementFeeNgn,
      totalAdSpendNgn,
      additionalChargesNgn,
      additionalChargesNote: sanitizeTextInput(body.additionalChargesNote || '', 300),
      discountAmountNgn,
      discountNote: sanitizeTextInput(body.discountNote || '', 300),
      totalAmountNgn,
      currency: 'NGN',
      status: 'sent',
      adminNote: sanitizeTextInput(body.adminNote || '', 800),
      sentAt: now,
      expiresAt: new Date(Date.now() + 7 * 86400_000).toISOString(),
      createdAt: now,
    };

    state.adQuotes.unshift(quote);
    booking.status = 'awaiting_customer_approval';
    booking.updatedAt = now;

    await emitAdNotification(state, deps, {
      bookingId: booking.id,
      recipientRole: 'customer',
      customerId: booking.customerId,
      recipientEmail: booking.email,
      eventType: 'quote_available',
      title: `Quotation Ready: ${quote.quoteNumber}`,
      message: `Your itemized advertising quotation for "${booking.itemName}" is ready. Management Fee: ₦${totalManagementFeeNgn.toLocaleString()} + Ad Spend: ₦${totalAdSpendNgn.toLocaleString()} (${durationDays} days). Total: ₦${totalAmountNgn.toLocaleString()}. Review and approve in My Advertisements.`,
      sendEmail: true,
    });

    appendAuditLog(state, {
      actorId: req.session?.sub || state.adminEmail,
      actorRole: 'super_admin',
      action: 'AD_QUOTE_SENT',
      targetType: 'ad_quote',
      targetId: quote.id,
      details: `Sent ${quote.quoteNumber} totaling ₦${totalAmountNgn.toLocaleString()} for ${booking.bookingReference}.`,
    });

    saveServerState(state);
    return res.status(201).json({ success: true, quote, booking: buildBookingBundle(state, booking) });
  });

  // --------------------------------------------------------------------------
  // 13. ADMIN: MANUALLY CONFIRM VERIFIED PAYMENT (BANK TRANSFER / SETTLEMENT)
  // --------------------------------------------------------------------------
  app.post('/api/admin/ads/payments/:bookingId/confirm', deps.requireAdmin, async (req: AdsAuthedRequest, res) => {
    const state = getServerState();
    const booking = state.adBookings.find((b) => b.id === req.params.bookingId);
    if (!booking) return res.status(404).json({ success: false, error: 'Ad booking not found.' });

    const { reference, amountNgn, quoteId, note } = req.body || {};
    const approvedQuote = quoteId
      ? state.adQuotes.find((q) => q.id === String(quoteId) && q.bookingId === booking.id)
      : state.adQuotes.find((q) => q.bookingId === booking.id && (q.status === 'approved' || q.status === 'sent'));

    const finalAmount = Math.round(Number(amountNgn || approvedQuote?.totalAmountNgn || 0));
    if (finalAmount <= 0) {
      return res.status(400).json({ success: false, error: 'Confirmed amount must be greater than zero.' });
    }

    const finalRef = sanitizeTextInput(
      reference || `ADM-AD-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      80
    );

    let existingPay = state.adPayments.find((p) => p.reference === finalRef);
    const now = new Date().toISOString();
    if (!existingPay) {
      existingPay = {
        id: `adpay-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        bookingId: booking.id,
        quoteId: approvedQuote?.id,
        customerId: booking.customerId,
        reference: finalRef,
        gateway: 'admin_verified_transfer',
        amountNgn: finalAmount,
        currency: 'NGN',
        status: 'verified',
        verifiedBy: req.session?.name || state.adminName,
        verifiedAt: now,
        createdAt: now,
      };
      state.adPayments.unshift(existingPay);
    } else {
      existingPay.status = 'verified';
      existingPay.amountNgn = finalAmount;
      existingPay.verifiedBy = req.session?.name || state.adminName;
      existingPay.verifiedAt = now;
    }

    if (approvedQuote && approvedQuote.status === 'sent') {
      approvedQuote.status = 'approved';
      approvedQuote.respondedAt = now;
    }

    booking.paymentStatus = 'paid';
    booking.status = 'approved';
    booking.updatedAt = now;

    if (!state.adCampaigns.some((c) => c.bookingId === booking.id)) {
      state.adCampaigns.unshift({
        id: `adcamp-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        bookingId: booking.id,
        status: 'ready_to_launch',
        platforms: booking.platforms,
        actualDailyBudgetNgn: approvedQuote?.dailyAdBudgetNgn || booking.preferredDailyBudgetNgn,
        progressNotes: 'Payment manually verified by administrator. Ready for campaign launch.',
        createdAt: now,
        updatedAt: now,
      });
    }

    await emitAdNotification(state, deps, {
      bookingId: booking.id,
      recipientRole: 'customer',
      customerId: booking.customerId,
      recipientEmail: booking.email,
      eventType: 'payment_confirmed',
      title: `Payment Verified (${booking.bookingReference})`,
      message: `Admin confirmed receipt of ₦${finalAmount.toLocaleString()} (Ref: ${finalRef}). Your campaign is approved and ready to launch.${note ? ` Note: ${sanitizeTextInput(note, 200)}` : ''}`,
      sendEmail: true,
    });

    appendAuditLog(state, {
      actorId: req.session?.sub || state.adminEmail,
      actorRole: 'super_admin',
      action: 'AD_PAYMENT_ADMIN_CONFIRMED',
      targetType: 'ad_payment',
      targetId: existingPay.id,
      details: `Manually confirmed ₦${finalAmount.toLocaleString()} for ${booking.bookingReference} (Ref: ${finalRef}).`,
    });

    saveServerState(state);
    return res.json({ success: true, booking: buildBookingBundle(state, booking) });
  });

  // --------------------------------------------------------------------------
  // 14. ADMIN: MANUAL CAMPAIGN LAUNCH & EXECUTION CONTROL
  // --------------------------------------------------------------------------
  app.post('/api/admin/ads/bookings/:id/campaign', requireAdsStaff, async (req: AdsAuthedRequest, res) => {
    const state = getServerState();
    const booking = state.adBookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ success: false, error: 'Ad booking not found.' });

    const body = req.body || {};
    const validCampaignStatus = new Set<ServerAdCampaign['status']>([
      'ready_to_launch',
      'campaign_running',
      'paused',
      'completed',
      'rejected',
    ]);
    const nextStatus = String(body.status || 'ready_to_launch') as ServerAdCampaign['status'];
    if (!validCampaignStatus.has(nextStatus)) {
      return res.status(400).json({ success: false, error: 'Invalid campaign execution status.' });
    }

    if (nextStatus === 'campaign_running' && booking.paymentStatus !== 'paid') {
      return res.status(400).json({
        success: false,
        error: 'Verify payment before marking a campaign as running.',
      });
    }

    const now = new Date().toISOString();
    let campaign = state.adCampaigns.find((c) => c.bookingId === booking.id);
    if (!campaign) {
      campaign = {
        id: `adcamp-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        bookingId: booking.id,
        status: nextStatus,
        platforms: sanitizePlatforms(body.platforms).length > 0 ? sanitizePlatforms(body.platforms) : booking.platforms,
        adAccountLabel: sanitizeTextInput(body.adAccountLabel || '', 120),
        externalCampaignRef: sanitizeTextInput(body.externalCampaignRef || '', 120),
        launchedManuallyBy: req.session?.name || state.adminName,
        startDate: sanitizeTextInput(body.startDate || '', 30),
        endDate: sanitizeTextInput(body.endDate || '', 30),
        actualDailyBudgetNgn: Math.max(0, Math.round(Number(body.actualDailyBudgetNgn || booking.preferredDailyBudgetNgn))),
        progressNotes: sanitizeTextInput(body.progressNotes || '', 1200),
        createdAt: now,
        updatedAt: now,
      };
      state.adCampaigns.unshift(campaign);
    } else {
      campaign.status = nextStatus;
      if (Array.isArray(body.platforms)) {
        const cleaned = sanitizePlatforms(body.platforms);
        if (cleaned.length > 0) campaign.platforms = cleaned;
      }
      if (body.adAccountLabel !== undefined) campaign.adAccountLabel = sanitizeTextInput(body.adAccountLabel, 120);
      if (body.externalCampaignRef !== undefined) campaign.externalCampaignRef = sanitizeTextInput(body.externalCampaignRef, 120);
      if (body.startDate !== undefined) campaign.startDate = sanitizeTextInput(body.startDate, 30);
      if (body.endDate !== undefined) campaign.endDate = sanitizeTextInput(body.endDate, 30);
      if (body.actualDailyBudgetNgn !== undefined) {
        campaign.actualDailyBudgetNgn = Math.max(0, Math.round(Number(body.actualDailyBudgetNgn)));
      }
      if (body.progressNotes !== undefined) campaign.progressNotes = sanitizeTextInput(body.progressNotes, 1200);
      campaign.launchedManuallyBy = req.session?.name || state.adminName;
      campaign.updatedAt = now;
    }

    booking.status = nextStatus;
    booking.updatedAt = now;

    await emitAdNotification(state, deps, {
      bookingId: booking.id,
      recipientRole: 'customer',
      customerId: booking.customerId,
      recipientEmail: booking.email,
      eventType: `campaign_${nextStatus}`,
      title: `Campaign Update: ${STATUS_LABELS[nextStatus]} (${booking.bookingReference})`,
      message:
        nextStatus === 'campaign_running'
          ? `Your campaign "${booking.itemName}" is now live on ${campaign.platforms.join(', ')}.${campaign.startDate ? ` Schedule: ${campaign.startDate}${campaign.endDate ? ` to ${campaign.endDate}` : ''}.` : ''}${campaign.progressNotes ? ` Note: ${campaign.progressNotes}` : ''}`
          : nextStatus === 'paused'
          ? `Your campaign "${booking.itemName}" was paused.${campaign.progressNotes ? ` Note: ${campaign.progressNotes}` : ''}`
          : nextStatus === 'completed'
          ? `Your campaign "${booking.itemName}" is now completed.${campaign.progressNotes ? ` Summary: ${campaign.progressNotes}` : ''}`
          : `Campaign status updated to ${STATUS_LABELS[nextStatus]}.${campaign.progressNotes ? ` Note: ${campaign.progressNotes}` : ''}`,
      sendEmail: true,
    });

    saveServerState(state);
    return res.json({ success: true, campaign, booking: buildBookingBundle(state, booking) });
  });

  // --------------------------------------------------------------------------
  // 15. ADMIN: UPLOAD / ENTER REAL CAMPAIGN PERFORMANCE REPORT
  // --------------------------------------------------------------------------
  app.post('/api/admin/ads/bookings/:id/reports', requireAdsStaff, async (req: AdsAuthedRequest, res) => {
    const state = getServerState();
    const booking = state.adBookings.find((b) => b.id === req.params.id);
    if (!booking) return res.status(404).json({ success: false, error: 'Ad booking not found.' });

    const body = req.body || {};
    const title = sanitizeTextInput(body.title || `Performance Report — ${booking.itemName}`, 180);
    const dataSource: ServerAdCampaignReport['dataSource'] =
      body.dataSource === 'platform_import' ? 'platform_import' : 'manual_entry';

    const campaign = state.adCampaigns.find((c) => c.bookingId === booking.id);
    const now = new Date().toISOString();

    const report: ServerAdCampaignReport = {
      id: `adrep-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      bookingId: booking.id,
      campaignId: campaign?.id,
      customerId: booking.customerId,
      title,
      dataSource,
      impressions: Math.max(0, Math.round(Number(body.impressions || 0))),
      reach: Math.max(0, Math.round(Number(body.reach || 0))),
      clicks: Math.max(0, Math.round(Number(body.clicks || 0))),
      linkVisits: Math.max(0, Math.round(Number(body.linkVisits || 0))),
      messagesReceived: Math.max(0, Math.round(Number(body.messagesReceived || 0))),
      leadsGenerated: Math.max(0, Math.round(Number(body.leadsGenerated || 0))),
      amountSpentNgn: Math.max(0, Math.round(Number(body.amountSpentNgn || 0))),
      durationDays: Math.max(0, Math.round(Number(body.durationDays || booking.preferredDurationDays || 0))),
      otherMetrics: body.otherMetrics && typeof body.otherMetrics === 'object' ? body.otherMetrics : undefined,
      summaryNote: sanitizeTextInput(body.summaryNote || '', 1500),
      attachmentUrl: sanitizeSafeUrl(body.attachmentUrl),
      isPublicShowcase: Boolean(body.isPublicShowcase),
      reportedBy: req.session?.name || state.adminName,
      createdAt: now,
      updatedAt: now,
    };

    state.adCampaignReports.unshift(report);

    await emitAdNotification(state, deps, {
      bookingId: booking.id,
      recipientRole: 'customer',
      customerId: booking.customerId,
      recipientEmail: booking.email,
      eventType: 'report_uploaded',
      title: `Performance Report Available (${booking.bookingReference})`,
      message: `A new ${dataSource === 'platform_import' ? 'platform-imported' : 'manually entered'} report ("${report.title}") is ready to view and download in My Advertisements.`,
      sendEmail: true,
    });

    appendAuditLog(state, {
      actorId: req.session?.sub || state.adminEmail,
      actorRole: req.session?.role || 'super_admin',
      action: 'AD_REPORT_UPLOADED',
      targetType: 'ad_report',
      targetId: report.id,
      details: `Uploaded ${dataSource} report for ${booking.bookingReference} (${report.impressions} impressions, ₦${report.amountSpentNgn} spent).`,
    });

    saveServerState(state);
    return res.status(201).json({ success: true, report, booking: buildBookingBundle(state, booking) });
  });
}
