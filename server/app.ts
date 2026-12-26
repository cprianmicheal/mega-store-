import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  getServerState,
  saveServerState,
  appendAuditLog,
  createDefaultExperienceSettings,
  createDefaultPolicies,
  type ServerCmsPayload,
  type ServerNotificationLog,
  type ServerSubscriptionRecord,
  type ServiceHeroEntry,
  type WebsiteExperienceSettings,
  type WebsitePolicyDocument,
  type ServerPolicyAcceptance,
  type ServerVerificationRequest,
  type ServerFraudReport,
  type ServerFraudAlert,
} from './db';
import {
  hashSecret,
  verifySecret,
  signSessionToken,
  verifySessionToken,
  createRateLimiter,
  extractBearerToken,
  maskSecret,
  verifyPaystackSignature,
  verifyMonnifySignature,
  validateImageUpload,
  sanitizeTextInput,
  sanitizeSafeUrl,
  createHumanChallenge,
  verifyHumanChallenge,
  evaluateSecurityRisk,
  type SessionPayload,
} from './security';
import { registerAdsRoutes, applyVerifiedAdPayment } from './adsRoutes';

interface AuthedRequest extends Request {
  session?: SessionPayload;
  rawBody?: Buffer;
}

const authRateLimiter = createRateLimiter(20, 60_000);
const checkoutRateLimiter = createRateLimiter(40, 60_000);

function getSessionFromReq(req: AuthedRequest): SessionPayload | null {
  const token = extractBearerToken(req);
  if (!token) return null;
  const state = getServerState();
  return verifySessionToken(token, state.sessionSecret);
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const session = getSessionFromReq(req);
  if (!session || session.role !== 'super_admin') {
    return res.status(401).json({
      success: false,
      error: 'Super Admin authentication required.',
    });
  }
  req.session = session;
  return next();
}

function requireSameOrigin(req: Request, res: Response, next: NextFunction) {
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const forwardedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim().toLowerCase();
  const host = req.headers.host?.toLowerCase();
  if (!host && !forwardedHost) return next();
  const allowedHosts = new Set([host, forwardedHost].filter(Boolean) as string[]);
  const checkHeader = (hdr: string | undefined) => {
    if (!hdr) return true;
    try {
      const parsed = new URL(hdr);
      return allowedHosts.has(parsed.host.toLowerCase());
    } catch {
      return false;
    }
  };
  if (origin && !checkHeader(origin)) {
    return res.status(403).json({ success: false, error: 'Cross-origin admin state mutation rejected.' });
  }
  if (!origin && referer && !checkHeader(referer)) {
    return res.status(403).json({ success: false, error: 'Cross-site referer rejected.' });
  }
  return next();
}

function requireStaff(allowedRoles: Array<SessionPayload['role']>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const session = getSessionFromReq(req);
    if (!session || (!allowedRoles.includes(session.role) && session.role !== 'super_admin')) {
      return res.status(401).json({
        success: false,
        error: 'Authorized staff credentials required.',
      });
    }
    req.session = session;
    return next();
  };
}

function renderTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_m, k) => vars[k] ?? '');
}

async function dispatchRealNotification(params: {
  channel: 'whatsapp' | 'email';
  recipient: string;
  subject?: string;
  message: string;
}): Promise<{ status: 'sent' | 'failed' | 'not_configured'; providerResponse: string }> {
  if (params.channel === 'whatsapp') {
    const token = process.env.WHATSAPP_API_TOKEN?.trim();
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    if (!token || !phoneId) {
      return {
        status: 'not_configured',
        providerResponse: 'Missing WHATSAPP_API_TOKEN or WHATSAPP_PHONE_NUMBER_ID in server environment.',
      };
    }
    try {
      const cleanRecipient = params.recipient.replace(/[^\d]/g, '').replace(/^0/, '234');
      const resp = await fetch(`https://graph.facebook.com/v19.0/${phoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: cleanRecipient,
          type: 'text',
          text: { body: params.message },
        }),
      });
      const text = await resp.text();
      return {
        status: resp.ok ? 'sent' : 'failed',
        providerResponse: text.slice(0, 400),
      };
    } catch (err: any) {
      return { status: 'failed', providerResponse: err?.message || 'WhatsApp API request failed' };
    }
  }

  // Email via Resend
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromAddr = process.env.EMAIL_FROM?.trim() || 'Mega Store <noreply@megastore.com>';
  if (!resendKey) {
    return {
      status: 'not_configured',
      providerResponse: 'Missing RESEND_API_KEY in server environment.',
    };
  }
  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddr,
        to: [params.recipient],
        subject: params.subject || 'Mega Store Notification',
        text: params.message,
      }),
    });
    const text = await resp.text();
    return {
      status: resp.ok ? 'sent' : 'failed',
      providerResponse: text.slice(0, 400),
    };
  } catch (err: any) {
    return { status: 'failed', providerResponse: err?.message || 'Email API request failed' };
  }
}

function getScheduledActiveItems<T extends { isActive: boolean; startDate?: string; endDate?: string }>(items: T[]): T[] {
  const now = Date.now();
  return items.filter((item) => {
    if (!item.isActive) return false;
    if (item.startDate) {
      const start = new Date(item.startDate).getTime();
      if (!Number.isNaN(start) && now < start) return false;
    }
    if (item.endDate) {
      const end = new Date(item.endDate).getTime();
      if (!Number.isNaN(end) && now > end) return false;
    }
    return true;
  });
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Scoped body limit for validated advertising video/image uploads (<= 50MB binary)
  app.use('/api/ads/upload', express.json({ limit: '70mb' }));

  // Body parsing with rawBody preserved for webhook HMAC validation
  app.use(
    express.json({
      limit: '10mb',
      verify: (req, _res, buf) => {
        (req as AuthedRequest).rawBody = buf;
      },
    })
  );

  // Serve generated/uploaded media safely
  const isServerless = Boolean(
    process.env.VERCEL ||
    process.env.NETLIFY ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT
  );
  const uploadDir = isServerless ? '/tmp/megastore-uploads' : path.join(process.cwd(), 'public', 'uploads');
  try {
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
  } catch {
    // Ignore on read-only FS
  }
  app.use('/uploads', express.static(uploadDir));

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'mega-store-marketplace', timestamp: new Date().toISOString() });
  });

  // ============================================================================
  // 1. SUPER ADMIN & STAFF AUTHENTICATION (SERVER-SIDE SCRYPT + HMAC TOKENS)
  // ============================================================================
  app.get('/api/auth/admin/status', (req: AuthedRequest, res) => {
    const state = getServerState();
    const session = getSessionFromReq(req);
    res.json({
      success: true,
      needsBootstrap: !state.adminPasswordHash,
      authenticated: Boolean(session && session.role === 'super_admin'),
      adminName: state.adminName,
      adminEmail: state.adminEmail,
      staffSession: session ? { role: session.role, name: session.name } : null,
    });
  });

  app.post('/api/auth/admin/bootstrap', authRateLimiter, (req: AuthedRequest, res) => {
    const state = getServerState();
    if (state.adminPasswordHash) {
      return res.status(409).json({
        success: false,
        error: 'Super Admin password is already configured. Please sign in.',
      });
    }
    const { password, email, fullName } = req.body || {};
    if (typeof password !== 'string' || password.trim().length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Password must be at least 8 characters long.',
      });
    }
    state.adminPasswordHash = hashSecret(password.trim());
    if (typeof email === 'string' && email.includes('@')) state.adminEmail = email.trim();
    if (typeof fullName === 'string' && fullName.trim()) state.adminName = fullName.trim();
    appendAuditLog(state, {
      actorId: state.adminEmail,
      actorRole: 'super_admin',
      action: 'ADMIN_BOOTSTRAP',
      details: 'Super Admin credentials initialized on first-run setup.',
      ip: req.ip,
    });
    saveServerState(state);

    const token = signSessionToken(
      { sub: state.adminEmail, role: 'super_admin', name: state.adminName },
      state.sessionSecret
    );
    return res.json({
      success: true,
      token,
      adminName: state.adminName,
      adminEmail: state.adminEmail,
    });
  });

  app.post('/api/auth/admin/login', authRateLimiter, (req: AuthedRequest, res) => {
    const state = getServerState();
    const { password } = req.body || {};
    if (!state.adminPasswordHash) {
      return res.status(400).json({
        success: false,
        needsBootstrap: true,
        error: 'Super Admin account has not been initialized yet. Complete first-run setup.',
      });
    }
    if (typeof password !== 'string' || !verifySecret(password.trim(), state.adminPasswordHash)) {
      appendAuditLog(state, {
        actorId: 'anonymous',
        actorRole: 'unknown',
        action: 'ADMIN_LOGIN_FAILED',
        details: 'Failed Super Admin login attempt.',
        ip: req.ip,
      });
      saveServerState(state);
      return res.status(401).json({ success: false, error: 'Invalid administrator credentials.' });
    }

    const token = signSessionToken(
      { sub: state.adminEmail, role: 'super_admin', name: state.adminName },
      state.sessionSecret
    );
    appendAuditLog(state, {
      actorId: state.adminEmail,
      actorRole: 'super_admin',
      action: 'ADMIN_LOGIN_SUCCESS',
      details: 'Super Admin signed in.',
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({
      success: true,
      token,
      adminName: state.adminName,
      adminEmail: state.adminEmail,
    });
  });

  app.post('/api/auth/admin/change-password', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const { currentPassword, newPassword } = req.body || {};
    if (!state.adminPasswordHash || typeof currentPassword !== 'string' || !verifySecret(currentPassword, state.adminPasswordHash)) {
      return res.status(401).json({ success: false, error: 'Current password is incorrect.' });
    }
    if (typeof newPassword !== 'string' || newPassword.trim().length < 8) {
      return res.status(400).json({ success: false, error: 'New password must be at least 8 characters.' });
    }
    state.adminPasswordHash = hashSecret(newPassword.trim());
    appendAuditLog(state, {
      actorId: state.adminEmail,
      actorRole: 'super_admin',
      action: 'ADMIN_PASSWORD_CHANGED',
      details: 'Super Admin password updated.',
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, message: 'Administrator password updated.' });
  });

  app.post('/api/auth/staff/login', authRateLimiter, (req: AuthedRequest, res) => {
    const state = getServerState();
    const { roleOrRoute, pin } = req.body || {};
    const clean = String(roleOrRoute || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
    const staff = state.staffAccounts.find(
      (s) =>
        s.role.toLowerCase().replace(/[^a-z0-9_]/g, '') === clean ||
        s.route.toLowerCase().replace(/[^a-z0-9_]/g, '') === clean ||
        s.id.toLowerCase() === clean
    );
    if (!staff) {
      return res.status(404).json({ success: false, error: 'Staff role not found.' });
    }
    if (!staff.pinHash) {
      return res.status(403).json({
        success: false,
        error: 'No PIN is configured for this staff role. Ask the Super Admin to assign one in Security & Staff Access.',
      });
    }
    if (typeof pin !== 'string' || !verifySecret(pin.trim(), staff.pinHash)) {
      return res.status(401).json({ success: false, error: 'Invalid staff access PIN.' });
    }
    const token = signSessionToken(
      { sub: staff.id, role: staff.role, name: staff.name },
      state.sessionSecret
    );
    appendAuditLog(state, {
      actorId: staff.id,
      actorRole: staff.role,
      action: 'STAFF_LOGIN_SUCCESS',
      details: `Staff role ${staff.role} unlocked portal.`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({
      success: true,
      token,
      member: { id: staff.id, name: staff.name, role: staff.role, route: staff.route },
    });
  });

  app.get('/api/admin/staff', requireAdmin, (_req, res) => {
    const state = getServerState();
    res.json({
      success: true,
      staff: state.staffAccounts.map((s) => ({
        id: s.id,
        name: s.name,
        role: s.role,
        route: s.route,
        hasPin: Boolean(s.pinHash),
        updatedAt: s.updatedAt,
      })),
    });
  });

  app.put('/api/admin/staff/:role/pin', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const { pin } = req.body || {};
    if (typeof pin !== 'string' || pin.trim().length < 4 || pin.trim().length > 12) {
      return res.status(400).json({ success: false, error: 'PIN must be 4 to 12 characters.' });
    }
    const target = req.params.role === 'all'
      ? state.staffAccounts
      : state.staffAccounts.filter((s) => s.role === req.params.role || s.id === req.params.role);
    if (target.length === 0) {
      return res.status(404).json({ success: false, error: 'Staff role not found.' });
    }
    const hashed = hashSecret(pin.trim());
    const now = new Date().toISOString();
    target.forEach((s) => {
      s.pinHash = hashed;
      s.hasPin = true;
      s.updatedAt = now;
    });
    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'STAFF_PIN_UPDATED',
      targetType: 'staff',
      targetId: req.params.role,
      details: `Updated access PIN hash for ${target.map((t) => t.role).join(', ')}.`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, message: 'Staff access PIN updated securely.' });
  });

  app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
    const state = getServerState();
    res.json({ success: true, logs: state.auditLogs.slice(0, 100) });
  });

  // ============================================================================
  // 2. WEBSITE DESIGN & CONTENT CONTROL CENTER (DYNAMIC CMS)
  // ============================================================================
  app.get('/api/cms/public', (_req, res) => {
    const state = getServerState();
    const pub = state.cmsPublished;
    res.json({
      success: true,
      cms: {
        ...pub,
        banners: getScheduledActiveItems(pub.banners).sort((a, b) => a.position - b.position),
        campaigns: getScheduledActiveItems(pub.campaigns),
        sections: [...pub.sections].sort((a, b) => a.position - b.position),
      },
    });
  });

  app.get('/api/admin/cms', requireAdmin, (_req, res) => {
    const state = getServerState();
    res.json({
      success: true,
      published: state.cmsPublished,
      draft: state.cmsDraft,
      history: state.cmsHistory.map((h) => ({ versionId: h.versionId, savedAt: h.savedAt, label: h.label })),
    });
  });

  app.put('/api/admin/cms/draft', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const nextDraft = req.body?.draft as ServerCmsPayload;
    if (!nextDraft || !nextDraft.colors || !nextDraft.branding) {
      return res.status(400).json({ success: false, error: 'Invalid CMS payload.' });
    }
    state.cmsDraft = {
      ...nextDraft,
      updatedAt: new Date().toISOString(),
    };
    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'CMS_DRAFT_SAVED',
      details: `Saved CMS design draft (${state.cmsDraft.themeName}).`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, draft: state.cmsDraft });
  });

  app.post('/api/admin/cms/publish', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const payloadToPublish = (req.body?.payload as ServerCmsPayload) || state.cmsDraft;
    state.cmsHistory.unshift({
      versionId: `ver-${Date.now()}`,
      savedAt: new Date().toISOString(),
      label: `Published before ${payloadToPublish.themeName}`,
      payload: structuredClone(state.cmsPublished),
    });
    state.cmsHistory = state.cmsHistory.slice(0, 15);
    state.cmsPublished = {
      ...structuredClone(payloadToPublish),
      updatedAt: new Date().toISOString(),
    };
    state.cmsDraft = structuredClone(state.cmsPublished);
    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'CMS_PUBLISHED',
      details: `Published live storefront design (${state.cmsPublished.themeName}).`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, published: state.cmsPublished });
  });

  app.post('/api/admin/cms/restore', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const { versionId } = req.body || {};
    const target = versionId
      ? state.cmsHistory.find((h) => h.versionId === versionId)
      : state.cmsHistory[0];
    if (!target) {
      return res.status(404).json({ success: false, error: 'No previous design version available to restore.' });
    }
    state.cmsPublished = {
      ...structuredClone(target.payload),
      updatedAt: new Date().toISOString(),
    };
    state.cmsDraft = structuredClone(state.cmsPublished);
    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'CMS_RESTORED',
      targetId: target.versionId,
      details: `Restored previous storefront design from ${target.savedAt}.`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, published: state.cmsPublished, draft: state.cmsDraft });
  });

  // ============================================================================
  // 3. PAYMENT GATEWAYS & SETTLEMENT BANK ACCOUNTS (STRICT ADMIN ISOLATION)
  // ============================================================================
  // Public endpoint: NEVER returns secret keys or owner settlement bank details!
  app.get('/api/payments/public-gateways', (_req, res) => {
    const state = getServerState();
    const active = state.paymentGateways
      .filter((g) => g.isActive)
      .map((g) => ({
        provider: g.provider,
        displayName: g.displayName,
        isDefault: g.isDefault,
        publicKey:
          g.publicKey ||
          (g.provider === 'paystack'
            ? process.env.VITE_PAYSTACK_PUBLIC_KEY?.trim() || ''
            : g.provider === 'monnify'
            ? process.env.VITE_MONNIFY_API_KEY?.trim() || process.env.MONNIFY_API_KEY?.trim() || ''
            : ''),
        contractCode: g.provider === 'monnify' ? g.contractCode || process.env.VITE_MONNIFY_CONTRACT_CODE?.trim() || '' : undefined,
        publicInstructions: g.publicInstructions,
      }));
    res.json({ success: true, gateways: active });
  });

  app.get('/api/admin/gateways', requireAdmin, (_req, res) => {
    const state = getServerState();
    const envPaystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim() || '';
    const envMonnifySecret = process.env.MONNIFY_SECRET_KEY?.trim() || '';
    const envMonnifyApiKey = process.env.MONNIFY_API_KEY?.trim() || '';

    res.json({
      success: true,
      gateways: state.paymentGateways.map((g) => ({
        ...g,
        serverSecretConfigured:
          g.provider === 'paystack'
            ? Boolean(envPaystackSecret)
            : g.provider === 'monnify'
            ? Boolean(envMonnifySecret && envMonnifyApiKey)
            : true,
        serverSecretPreview:
          g.provider === 'paystack'
            ? maskSecret(envPaystackSecret)
            : g.provider === 'monnify'
            ? maskSecret(envMonnifySecret)
            : 'N/A',
      })),
    });
  });

  app.put('/api/admin/gateways/:provider', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const gw = state.paymentGateways.find((g) => g.provider === req.params.provider);
    if (!gw) {
      return res.status(404).json({ success: false, error: 'Payment gateway not found.' });
    }
    const { isActive, isDefault, publicKey, contractCode, displayName, publicInstructions } = req.body || {};
    if (typeof isActive === 'boolean') gw.isActive = isActive;
    if (typeof displayName === 'string' && displayName.trim()) gw.displayName = displayName.trim();
    if (typeof publicKey === 'string') gw.publicKey = publicKey.trim();
    if (typeof contractCode === 'string') gw.contractCode = contractCode.trim();
    if (publicInstructions && typeof publicInstructions === 'object') {
      gw.publicInstructions = { ...gw.publicInstructions, ...publicInstructions };
    }
    if (isDefault === true) {
      state.paymentGateways.forEach((item) => {
        item.isDefault = item.provider === gw.provider;
      });
      gw.isActive = true;
    }
    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'GATEWAY_UPDATED',
      targetType: 'payment_gateway',
      targetId: gw.provider,
      details: `Updated gateway ${gw.provider} (active=${gw.isActive}, default=${gw.isDefault}).`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, gateway: gw });
  });

  app.post('/api/admin/gateways/:provider/test', requireAdmin, async (req: AuthedRequest, res) => {
    const state = getServerState();
    const gw = state.paymentGateways.find((g) => g.provider === req.params.provider);
    if (!gw) return res.status(404).json({ success: false, error: 'Gateway not found.' });

    gw.lastTestedAt = new Date().toISOString();
    if (gw.provider === 'paystack') {
      const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
      if (!secret) {
        gw.testStatus = 'not_configured';
        gw.testMessage = 'Set PAYSTACK_SECRET_KEY in server environment variables to verify live API connectivity.';
        saveServerState(state);
        return res.json({ success: false, status: gw.testStatus, message: gw.testMessage });
      }
      try {
        const resp = await fetch('https://api.paystack.co/bank?country=nigeria&perPage=1', {
          headers: { Authorization: `Bearer ${secret}` },
        });
        const data = (await resp.json()) as { status?: boolean; message?: string };
        gw.testStatus = resp.ok && data.status ? 'connected' : 'failed';
        gw.testMessage = data.message || (resp.ok ? 'Paystack API verified.' : 'Paystack verification failed.');
        saveServerState(state);
        return res.json({ success: gw.testStatus === 'connected', status: gw.testStatus, message: gw.testMessage });
      } catch (err: any) {
        gw.testStatus = 'failed';
        gw.testMessage = err?.message || 'Unable to reach Paystack API.';
        saveServerState(state);
        return res.json({ success: false, status: gw.testStatus, message: gw.testMessage });
      }
    }

    if (gw.provider === 'monnify') {
      const apiKey = process.env.MONNIFY_API_KEY?.trim();
      const secret = process.env.MONNIFY_SECRET_KEY?.trim();
      if (!apiKey || !secret) {
        gw.testStatus = 'not_configured';
        gw.testMessage = 'Set MONNIFY_API_KEY and MONNIFY_SECRET_KEY in server environment variables.';
        saveServerState(state);
        return res.json({ success: false, status: gw.testStatus, message: gw.testMessage });
      }
      try {
        const creds = Buffer.from(`${apiKey}:${secret}`).toString('base64');
        const resp = await fetch('https://api.monnify.com/api/v1/auth/login', {
          method: 'POST',
          headers: { Authorization: `Basic ${creds}` },
        });
        const data = (await resp.json()) as { requestSuccessful?: boolean; responseMessage?: string };
        gw.testStatus = resp.ok && data.requestSuccessful ? 'connected' : 'failed';
        gw.testMessage = data.responseMessage || 'Monnify authentication checked.';
        saveServerState(state);
        return res.json({ success: gw.testStatus === 'connected', status: gw.testStatus, message: gw.testMessage });
      } catch (err: any) {
        gw.testStatus = 'failed';
        gw.testMessage = err?.message || 'Unable to reach Monnify API.';
        saveServerState(state);
        return res.json({ success: false, status: gw.testStatus, message: gw.testMessage });
      }
    }

    gw.testStatus = 'connected';
    gw.testMessage = 'Bank transfer reference workflow active.';
    saveServerState(state);
    return res.json({ success: true, status: 'connected', message: gw.testMessage });
  });

  // Settlement Bank Accounts — strictly Super Admin or Money Checker
  app.get('/api/admin/bank-accounts', requireStaff(['super_admin', 'money_checker']), (_req, res) => {
    const state = getServerState();
    res.json({
      success: true,
      bankAccounts: state.settlementBanks,
      settlementHistory: state.settlementHistory,
    });
  });

  app.post('/api/admin/bank-accounts', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const { bankName, bankCode, accountNumber, accountName, isPrimary, notes } = req.body || {};
    if (!bankName || !accountNumber || !accountName) {
      return res.status(400).json({ success: false, error: 'Bank name, account number, and account name are required.' });
    }
    if (!/^\d{10}$/.test(String(accountNumber).trim())) {
      return res.status(400).json({ success: false, error: 'Account number must be a valid 10-digit NUBAN.' });
    }
    if (isPrimary) {
      state.settlementBanks.forEach((b) => (b.isPrimary = false));
    }
    const created = {
      id: `bank-${Date.now()}`,
      bankName: String(bankName).trim(),
      bankCode: String(bankCode || '').trim(),
      accountNumber: String(accountNumber).trim(),
      accountName: String(accountName).trim(),
      isPrimary: Boolean(isPrimary) || state.settlementBanks.length === 0,
      verificationStatus: 'unverified' as const,
      notes: notes ? String(notes).trim() : undefined,
      addedAt: new Date().toISOString(),
    };
    state.settlementBanks.push(created);
    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'SETTLEMENT_BANK_ADDED',
      targetType: 'settlement_bank',
      targetId: created.id,
      details: `Added settlement bank ${created.bankName} ending in ${created.accountNumber.slice(-4)}.`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, bankAccount: created });
  });

  app.patch('/api/admin/bank-accounts/:id', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const target = state.settlementBanks.find((b) => b.id === req.params.id);
    if (!target) return res.status(404).json({ success: false, error: 'Bank account not found.' });
    const { bankName, bankCode, accountNumber, accountName, setPrimary, confirmPrimaryChange, notes } = req.body || {};

    if (setPrimary === true) {
      if (confirmPrimaryChange !== true) {
        return res.status(400).json({
          success: false,
          error: 'Explicit confirmation is required before switching the default settlement bank account.',
        });
      }
      state.settlementBanks.forEach((b) => (b.isPrimary = b.id === target.id));
    }
    if (typeof bankName === 'string' && bankName.trim()) target.bankName = bankName.trim();
    if (typeof bankCode === 'string') target.bankCode = bankCode.trim();
    if (typeof accountNumber === 'string' && /^\d{10}$/.test(accountNumber.trim())) {
      if (target.accountNumber !== accountNumber.trim()) {
        target.accountNumber = accountNumber.trim();
        target.verificationStatus = 'unverified';
      }
    }
    if (typeof accountName === 'string' && accountName.trim()) target.accountName = accountName.trim();
    if (typeof notes === 'string') target.notes = notes.trim();

    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'SETTLEMENT_BANK_UPDATED',
      targetType: 'settlement_bank',
      targetId: target.id,
      details: `Updated settlement bank ${target.bankName} (isPrimary=${target.isPrimary}).`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, bankAccount: target });
  });

  app.delete('/api/admin/bank-accounts/:id', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const target = state.settlementBanks.find((b) => b.id === req.params.id);
    if (!target) return res.status(404).json({ success: false, error: 'Bank account not found.' });
    if (target.isPrimary) {
      return res.status(400).json({ success: false, error: 'Set another bank account as default before removing the primary account.' });
    }
    state.settlementBanks = state.settlementBanks.filter((b) => b.id !== req.params.id);
    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'SETTLEMENT_BANK_DELETED',
      targetType: 'settlement_bank',
      targetId: req.params.id,
      details: `Removed settlement bank ${target.bankName}.`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true });
  });

  app.post('/api/admin/bank-accounts/:id/verify', requireAdmin, async (req: AuthedRequest, res) => {
    const state = getServerState();
    const target = state.settlementBanks.find((b) => b.id === req.params.id);
    if (!target) return res.status(404).json({ success: false, error: 'Bank account not found.' });

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!paystackSecret) {
      return res.status(400).json({
        success: false,
        status: 'not_configured',
        error: 'Paystack PAYSTACK_SECRET_KEY is required on the server to verify bank account ownership via NUBAN resolve.',
      });
    }
    if (!target.bankCode) {
      return res.status(400).json({
        success: false,
        error: 'Bank code (e.g., 033 for UBA) is required for live NUBAN verification.',
      });
    }
    try {
      const resp = await fetch(
        `https://api.paystack.co/bank/resolve?account_number=${encodeURIComponent(target.accountNumber)}&bank_code=${encodeURIComponent(target.bankCode)}`,
        { headers: { Authorization: `Bearer ${paystackSecret}` } }
      );
      const data = (await resp.json()) as { status?: boolean; message?: string; data?: { account_name?: string } };
      if (!resp.ok || !data.status) {
        target.verificationStatus = 'failed';
        saveServerState(state);
        return res.status(400).json({ success: false, error: data.message || 'NUBAN verification failed.' });
      }
      target.verificationStatus = 'verified';
      target.verifiedAt = new Date().toISOString();
      if (data.data?.account_name) {
        target.accountName = data.data.account_name;
      }
      appendAuditLog(state, {
        actorId: req.session!.sub,
        actorRole: req.session!.role,
        action: 'SETTLEMENT_BANK_VERIFIED',
        targetType: 'settlement_bank',
        targetId: target.id,
        details: `Verified bank account ${target.bankName} via Paystack resolve (${target.accountName}).`,
        ip: req.ip,
      });
      saveServerState(state);
      return res.json({ success: true, bankAccount: target });
    } catch (err: any) {
      return res.status(502).json({ success: false, error: err?.message || 'Bank verification network error.' });
    }
  });

  // Revenue & Commission settings
  app.get('/api/revenue-settings/public', (_req, res) => {
    const state = getServerState();
    res.json({
      success: true,
      subscriptionPriceNgn: state.revenueSettings.subscriptionPriceNgn,
      freeTrialDays: 0,
      commissionEnabled: state.revenueSettings.commissionEnabled,
      commissionPercent: state.revenueSettings.commissionEnabled ? state.revenueSettings.commissionPercent : 0,
    });
  });

  app.get('/api/admin/revenue-settings', requireAdmin, (_req, res) => {
    const state = getServerState();
    res.json({ success: true, settings: { ...state.revenueSettings, freeTrialDays: 0 } });
  });

  app.put('/api/admin/revenue-settings', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const {
      subscriptionPriceNgn,
      commissionEnabled,
      commissionPercent,
      autoApproveSellers,
      autoApproveProducts,
    } = req.body || {};

    if (typeof subscriptionPriceNgn === 'number' && subscriptionPriceNgn >= 0) {
      state.revenueSettings.subscriptionPriceNgn = subscriptionPriceNgn;
    }
    // Free trial is permanently disabled: seller registration is free, selling requires monthly subscription
    state.revenueSettings.freeTrialDays = 0;
    if (typeof commissionEnabled === 'boolean') {
      state.revenueSettings.commissionEnabled = commissionEnabled;
    }
    if (typeof commissionPercent === 'number' && commissionPercent >= 0 && commissionPercent <= 50) {
      state.revenueSettings.commissionPercent = commissionPercent;
    }
    if (typeof autoApproveSellers === 'boolean') {
      state.revenueSettings.autoApproveSellers = autoApproveSellers;
    }
    if (typeof autoApproveProducts === 'boolean') {
      state.revenueSettings.autoApproveProducts = autoApproveProducts;
    }

    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'REVENUE_SETTINGS_UPDATED',
      details: `Subscription=₦${state.revenueSettings.subscriptionPriceNgn}/month (no trial), Commission=${state.revenueSettings.commissionEnabled ? `${state.revenueSettings.commissionPercent}%` : 'OFF'}`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, settings: state.revenueSettings });
  });

  // ============================================================================
  // 4. PAYMENT INITIALIZATION, SERVER-SIDE VERIFICATION & WEBHOOKS
  // ============================================================================
  app.post('/api/payments/initialize', checkoutRateLimiter, async (req: AuthedRequest, res) => {
    const state = getServerState();
    const { provider = 'paystack', purpose = 'order_checkout', amountNgn, email, storeId, sellerId, orderNumber, callbackUrl } = req.body || {};

    const gw = state.paymentGateways.find((g) => g.provider === provider && g.isActive);
    if (!gw) {
      return res.status(400).json({ success: false, error: `Selected payment gateway "${provider}" is not active.` });
    }

    const expectedAmount =
      purpose === 'seller_subscription'
        ? state.revenueSettings.subscriptionPriceNgn
        : Number(amountNgn || 0);

    if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) {
      return res.status(400).json({ success: false, error: 'Payment amount must be greater than zero.' });
    }

    const reference = `MGS-${purpose === 'seller_subscription' ? 'SUB' : 'ORD'}-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    state.transactions.unshift({
      id: `tx-${Date.now()}`,
      reference,
      provider: gw.provider,
      purpose,
      amountNgn: expectedAmount,
      status: 'initialized',
      email: email ? String(email) : undefined,
      storeId: storeId ? String(storeId) : undefined,
      sellerId: sellerId ? String(sellerId) : undefined,
      orderNumber: orderNumber ? String(orderNumber) : undefined,
      createdAt: new Date().toISOString(),
    });
    state.transactions = state.transactions.slice(0, 500);
    saveServerState(state);

    // If Paystack server secret is set, perform real server initialization
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (gw.provider === 'paystack' && paystackSecret && email) {
      try {
        const resp = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email,
            amount: Math.round(expectedAmount * 100),
            reference,
            callback_url: callbackUrl,
            metadata: { purpose, storeId, sellerId, orderNumber },
          }),
        });
        const data = (await resp.json()) as { status?: boolean; message?: string; data?: { authorization_url?: string; access_code?: string } };
        if (resp.ok && data.status) {
          return res.json({
            success: true,
            reference,
            provider: gw.provider,
            amountNgn: expectedAmount,
            publicKey: gw.publicKey || process.env.VITE_PAYSTACK_PUBLIC_KEY || '',
            authorizationUrl: data.data?.authorization_url,
            accessCode: data.data?.access_code,
            mode: 'live_gateway',
          });
        }
      } catch (err) {
        console.warn('Paystack server initialize fallback:', err);
      }
    }

    return res.json({
      success: true,
      reference,
      provider: gw.provider,
      amountNgn: expectedAmount,
      publicKey: gw.publicKey || process.env.VITE_PAYSTACK_PUBLIC_KEY || '',
      contractCode: gw.contractCode || process.env.VITE_MONNIFY_CONTRACT_CODE || '',
      mode: paystackSecret ? 'client_popup' : 'gateway_public_key_required',
    });
  });

  app.post('/api/payments/verify', checkoutRateLimiter, async (req: AuthedRequest, res) => {
    const state = getServerState();
    const { reference, provider = 'paystack', expectedAmountNgn, storeId, sellerId, storeName, sellerName, sellerEmail, sellerWhatsapp, purpose } = req.body || {};
    if (!reference) {
      return res.status(400).json({ success: false, error: 'Transaction reference is required.' });
    }

    let txLog = state.transactions.find((t) => t.reference === reference);
    if (txLog && txLog.status === 'verified') {
      return res.json({
        success: true,
        alreadyVerified: true,
        reference,
        amountNgn: txLog.amountNgn,
        message: 'Transaction already verified.',
      });
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();
    const monnifyApiKey = process.env.MONNIFY_API_KEY?.trim();
    const monnifySecret = process.env.MONNIFY_SECRET_KEY?.trim();

    let verified = false;
    let verifiedAmountNgn = Number(expectedAmountNgn || txLog?.amountNgn || 0);
    let gatewayMessage = '';

    if (provider === 'paystack') {
      if (!paystackSecret) {
        return res.status(400).json({
          success: false,
          status: 'not_configured',
          error: 'PAYSTACK_SECRET_KEY is not configured on the server. Add your secret key in server environment variables to verify payments securely.',
        });
      }
      const resp = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
        headers: { Authorization: `Bearer ${paystackSecret}` },
      });
      const data = (await resp.json()) as { status?: boolean; message?: string; data?: { status?: string; amount?: number } };
      if (!resp.ok || !data.status || data.data?.status !== 'success') {
        if (txLog) txLog.status = 'failed';
        saveServerState(state);
        return res.status(400).json({
          success: false,
          error: data.message || `Paystack returned status "${data.data?.status || 'failed'}".`,
        });
      }
      verified = true;
      verifiedAmountNgn = Math.round((data.data.amount || 0) / 100);
      gatewayMessage = 'Verified with Paystack API';
    } else if (provider === 'monnify') {
      if (!monnifyApiKey || !monnifySecret) {
        return res.status(400).json({
          success: false,
          status: 'not_configured',
          error: 'MONNIFY_API_KEY and MONNIFY_SECRET_KEY are required on the server to verify Monnify transactions.',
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
      const txResp = await fetch(`https://api.monnify.com/api/v2/transactions/${encodeURIComponent(reference)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const txData = (await txResp.json()) as { requestSuccessful?: boolean; responseBody?: { paymentStatus?: string; amountPaid?: number } };
      if (!txResp.ok || !txData.requestSuccessful || txData.responseBody?.paymentStatus !== 'PAID') {
        return res.status(400).json({ success: false, error: 'Monnify transaction is not marked PAID.' });
      }
      verified = true;
      verifiedAmountNgn = Number(txData.responseBody.amountPaid || verifiedAmountNgn);
      gatewayMessage = 'Verified with Monnify API';
    } else {
      return res.status(400).json({
        success: false,
        error: 'Manual bank transfers must be confirmed by Super Admin or verified via Paystack/Monnify webhook.',
      });
    }

    if (verified) {
      const effectivePurpose = txLog?.purpose || (purpose === 'seller_subscription' ? 'seller_subscription' : 'order_checkout');
      if (effectivePurpose === 'seller_subscription') {
        const requiredMonthlyFee = Number(state.revenueSettings.subscriptionPriceNgn || 500);
        if (verifiedAmountNgn < requiredMonthlyFee) {
          return res.status(400).json({
            success: false,
            error: `Verified amount (₦${verifiedAmountNgn.toLocaleString()}) is less than the required monthly subscription fee (₦${requiredMonthlyFee.toLocaleString()}/month).`,
          });
        }
      }

      if (!txLog) {
        txLog = {
          id: `tx-${Date.now()}`,
          reference,
          provider,
          purpose: effectivePurpose,
          amountNgn: verifiedAmountNgn,
          status: 'verified',
          storeId,
          sellerId,
          verifiedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        };
        state.transactions.unshift(txLog);
      } else {
        txLog.status = 'verified';
        txLog.amountNgn = verifiedAmountNgn;
        txLog.verifiedAt = new Date().toISOString();
      }

      if (txLog.purpose === 'seller_subscription' && storeId) {
        const updatedSub = activateOrExtendSubscription(state, {
          storeId,
          sellerId: sellerId || storeId,
          storeName: storeName || 'Seller Store',
          sellerName: sellerName || 'Merchant',
          sellerEmail: sellerEmail || '',
          sellerWhatsapp: sellerWhatsapp || '',
          amountNgn: verifiedAmountNgn,
          reference,
          gateway: provider,
        });
        appendAuditLog(state, {
          actorId: sellerId || storeId,
          actorRole: 'seller',
          action: 'SUBSCRIPTION_PAYMENT_VERIFIED',
          targetType: 'subscription',
          targetId: updatedSub.storeId,
          details: `Verified ₦${verifiedAmountNgn.toLocaleString()}/month via ${provider} (Ref: ${reference}). Next renewal: ${updatedSub.expiresAt.slice(0, 10)}.`,
          ip: req.ip,
        });
        void mirrorSubscriptionToSupabase(updatedSub, {
          reference,
          amountNgn: verifiedAmountNgn,
          gateway: provider,
          status: 'paid',
        });
      }

      const primaryBank = state.settlementBanks.find((b) => b.isPrimary);
      if (primaryBank) {
        state.settlementHistory.unshift({
          id: `settle-${Date.now()}`,
          bankAccountId: primaryBank.id,
          bankLabel: `${primaryBank.bankName} (•••${primaryBank.accountNumber.slice(-4)})`,
          reference,
          amountNgn: verifiedAmountNgn,
          sourceType: txLog.purpose,
          status: 'verified',
          createdAt: new Date().toISOString(),
        });
      }
      saveServerState(state);
      return res.json({
        success: true,
        verified: true,
        reference,
        amountNgn: verifiedAmountNgn,
        message: gatewayMessage,
      });
    }

    return res.status(400).json({ success: false, error: 'Payment could not be verified.' });
  });

  // Webhooks with cryptographic HMAC-SHA512 verification
  app.post('/api/webhooks/paystack', (req: AuthedRequest, res) => {
    const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!secret || !req.rawBody || !verifyPaystackSignature(req.rawBody, req.headers['x-paystack-signature'] as string, secret)) {
      return res.status(401).json({ success: false, error: 'Invalid Paystack webhook signature.' });
    }
    const event = req.body;
    const state = getServerState();
    if (event?.event === 'charge.success' && event?.data?.reference) {
      const ref = String(event.data.reference);
      const amountNgn = Math.round(Number(event.data.amount || 0) / 100);
      const existing = state.transactions.find((t) => t.reference === ref);
      if (!existing || existing.status !== 'verified') {
        if (existing) {
          existing.status = 'verified';
          existing.amountNgn = amountNgn;
          existing.verifiedAt = new Date().toISOString();
        } else {
          state.transactions.unshift({
            id: `tx-${Date.now()}`,
            reference: ref,
            provider: 'paystack',
            purpose:
              event.data?.metadata?.purpose === 'seller_subscription'
                ? 'seller_subscription'
                : event.data?.metadata?.purpose === 'ad_campaign'
                ? 'ad_campaign'
                : 'order_checkout',
            amountNgn,
            status: 'verified',
            storeId: event.data?.metadata?.storeId,
            sellerId: event.data?.metadata?.sellerId,
            verifiedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          });
        }
        if (event.data?.metadata?.purpose === 'ad_campaign') {
          applyVerifiedAdPayment(state, ref, amountNgn, 'paystack', 'paystack_webhook');
        }
        if (
          event.data?.metadata?.purpose === 'seller_subscription' &&
          event.data?.metadata?.storeId &&
          amountNgn >= Number(state.revenueSettings.subscriptionPriceNgn || 500)
        ) {
          const updatedSub = activateOrExtendSubscription(state, {
            storeId: String(event.data.metadata.storeId),
            sellerId: String(event.data.metadata.sellerId || event.data.metadata.storeId),
            storeName: String(event.data.metadata.storeName || 'Seller Store'),
            sellerName: String(event.data.metadata.sellerName || 'Seller'),
            sellerEmail: String(event.data.customer?.email || ''),
            sellerWhatsapp: '',
            amountNgn,
            reference: ref,
            gateway: 'paystack',
          });
          appendAuditLog(state, {
            actorId: 'paystack_webhook',
            actorRole: 'system',
            action: 'SUBSCRIPTION_PAYMENT_VERIFIED',
            targetType: 'subscription',
            targetId: updatedSub.storeId,
            details: `Paystack webhook verified ₦${amountNgn.toLocaleString()}/month (Ref: ${ref}).`,
          });
          void mirrorSubscriptionToSupabase(updatedSub, {
            reference: ref,
            amountNgn,
            gateway: 'paystack',
            status: 'paid',
          });
        }
        saveServerState(state);
      }
    }
    return res.status(200).json({ received: true });
  });

  app.post('/api/webhooks/monnify', (req: AuthedRequest, res) => {
    const secret = process.env.MONNIFY_SECRET_KEY?.trim();
    if (!secret || !req.rawBody || !verifyMonnifySignature(req.rawBody, req.headers['monnify-signature'] as string, secret)) {
      return res.status(401).json({ success: false, error: 'Invalid Monnify webhook signature.' });
    }
    const event = req.body;
    const state = getServerState();
    const ref = event?.eventData?.transactionReference || event?.eventData?.paymentReference;
    if (event?.eventType === 'SUCCESSFUL_TRANSACTION' && ref) {
      const existing = state.transactions.find((t) => t.reference === ref);
      if (existing && existing.status !== 'verified') {
        const paidAmount = Number(event?.eventData?.amountPaid || existing.amountNgn || 0);
        existing.status = 'verified';
        existing.amountNgn = paidAmount;
        existing.verifiedAt = new Date().toISOString();
        if (
          existing.purpose === 'seller_subscription' &&
          existing.storeId &&
          paidAmount >= Number(state.revenueSettings.subscriptionPriceNgn || 500)
        ) {
          const updatedSub = activateOrExtendSubscription(state, {
            storeId: existing.storeId,
            sellerId: existing.sellerId || existing.storeId,
            storeName: 'Seller Store',
            sellerName: 'Seller',
            sellerEmail: existing.email || '',
            sellerWhatsapp: '',
            amountNgn: paidAmount,
            reference: ref,
            gateway: 'monnify',
          });
          appendAuditLog(state, {
            actorId: 'monnify_webhook',
            actorRole: 'system',
            action: 'SUBSCRIPTION_PAYMENT_VERIFIED',
            targetType: 'subscription',
            targetId: updatedSub.storeId,
            details: `Monnify webhook verified ₦${paidAmount.toLocaleString()}/month (Ref: ${ref}).`,
          });
          void mirrorSubscriptionToSupabase(updatedSub, {
            reference: ref,
            amountNgn: paidAmount,
            gateway: 'monnify',
            status: 'paid',
          });
        }
        saveServerState(state);
      }
    }
    return res.status(200).json({ received: true });
  });

  app.get('/api/admin/transactions', requireStaff(['super_admin', 'bookkeeper', 'money_checker']), (_req, res) => {
    const state = getServerState();
    res.json({ success: true, transactions: state.transactions });
  });

  // ============================================================================
  // 5. MULTI-VENDOR CART ORDER SPLITTING HELPER
  // ============================================================================
  app.post('/api/orders/calculate-split', checkoutRateLimiter, (req, res) => {
    const state = getServerState();
    const { items = [], discountPercent = 0 } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, error: 'Cart items are required.' });
    }

    const groups = new Map<string, any>();
    let subtotal = 0;

    for (const item of items) {
      const storeId = String(item.storeId || 'platform-direct');
      const storeName = String(item.storeName || 'Mega Store Merchant');
      const sellerId = String(item.sellerId || storeId);
      const unitPrice = Math.max(0, Number(item.unitPrice || 0));
      const qty = Math.max(1, Math.floor(Number(item.quantity || 1)));
      const lineTotal = unitPrice * qty;
      const itemShipping = Math.max(0, Number(item.deliveryFee ?? 1500));
      subtotal += lineTotal;

      if (!groups.has(storeId)) {
        groups.set(storeId, {
          storeId,
          storeName,
          sellerId,
          items: [],
          subtotal: 0,
          deliveryFee: itemShipping,
          commissionFee: 0,
          sellerNetAmount: 0,
        });
      }
      const g = groups.get(storeId);
      g.items.push({ ...item, lineTotal });
      g.subtotal += lineTotal;
    }

    const discountAmount = Math.round((subtotal * Math.max(0, Math.min(80, Number(discountPercent || 0)))) / 100);
    let totalShipping = 0;
    let totalCommission = 0;

    const subOrders = Array.from(groups.values()).map((g) => {
      const comm = state.revenueSettings.commissionEnabled
        ? Math.round((g.subtotal * state.revenueSettings.commissionPercent) / 100)
        : 0;
      totalShipping += g.deliveryFee;
      totalCommission += comm;
      return {
        ...g,
        commissionFee: comm,
        sellerNetAmount: Math.max(0, g.subtotal - comm + g.deliveryFee),
      };
    });

    const totalAmount = Math.max(0, subtotal - discountAmount + totalShipping);
    return res.json({
      success: true,
      subtotal,
      discountAmount,
      deliveryFee: totalShipping,
      commissionAmount: totalCommission,
      totalAmount,
      subOrders,
    });
  });

  // ============================================================================
  // 6. SUBSCRIPTIONS & AUTOMATED WHATSAPP/EMAIL REMINDERS
  // ============================================================================
  // Public free seller registration sync (creates pending subscription with NO trial and NO charge)
  app.post('/api/subscriptions/register-free', checkoutRateLimiter, (req, res) => {
    const state = getServerState();
    const { storeId, sellerId, storeName, sellerName, sellerEmail, sellerWhatsapp } = req.body || {};
    const cleanStoreId = sanitizeTextInput(String(storeId || ''), 120);
    const cleanStoreName = sanitizeTextInput(String(storeName || 'Seller Store'), 160);
    if (!cleanStoreId) {
      return res.status(400).json({ success: false, error: 'storeId is required.' });
    }

    let existing = state.subscriptions.find((s) => s.storeId === cleanStoreId);
    if (!existing) {
      existing = {
        id: `sub-${Date.now()}`,
        sellerId: sanitizeTextInput(String(sellerId || cleanStoreId), 120),
        storeId: cleanStoreId,
        storeName: cleanStoreName,
        sellerName: sanitizeTextInput(String(sellerName || 'Merchant'), 140),
        sellerEmail: sanitizeTextInput(String(sellerEmail || ''), 160),
        sellerWhatsapp: sanitizeTextInput(String(sellerWhatsapp || ''), 40),
        monthlyFeeNgn: Number(state.revenueSettings.subscriptionPriceNgn || 500),
        status: 'pending',
        autoRenew: false,
        expiresAt: '',
        paymentHistory: [],
      };
      state.subscriptions.unshift(existing);
      appendAuditLog(state, {
        actorId: existing.sellerId,
        actorRole: 'seller',
        action: 'SELLER_REGISTERED_FREE',
        targetType: 'subscription',
        targetId: existing.storeId,
        details: `Registered store "${existing.storeName}" free (no trial). Subscription pending ₦${existing.monthlyFeeNgn}/month payment.`,
        ip: req.ip,
      });
      saveServerState(state);
      void mirrorSubscriptionToSupabase(existing);
    }

    return res.json({ success: true, subscription: existing });
  });

  app.get('/api/admin/subscriptions', requireAdmin, (_req, res) => {
    const state = getServerState();
    res.json({ success: true, subscriptions: state.subscriptions });
  });

  app.post('/api/admin/subscriptions/:storeId/activate', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const { storeName, sellerId, sellerName, sellerEmail, sellerWhatsapp, days = 30, note } = req.body || {};
    const cleanNote = note ? sanitizeTextInput(String(note), 240) : undefined;
    const reference = `MANUAL-ADM-${Date.now()}`;
    const record = activateOrExtendSubscription(
      state,
      {
        storeId: req.params.storeId,
        sellerId: sellerId || req.params.storeId,
        storeName: storeName || 'Seller Store',
        sellerName: sellerName || 'Merchant',
        sellerEmail: sellerEmail || '',
        sellerWhatsapp: sellerWhatsapp || '',
        amountNgn: Number(state.revenueSettings.subscriptionPriceNgn || 500),
        reference,
        gateway: 'manual_admin',
        note: cleanNote,
      },
      Number(days || 30)
    );
    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'SUBSCRIPTION_GRANTED',
      targetType: 'subscription',
      targetId: record.storeId,
      details: `Admin granted subscription access for ${record.storeName} (+${days} days, expires ${record.expiresAt.slice(0, 10)}).${cleanNote ? ` Reason: ${cleanNote}` : ''}`,
      ip: req.ip,
    });
    saveServerState(state);
    void mirrorSubscriptionToSupabase(record, {
      reference,
      amountNgn: record.monthlyFeeNgn,
      gateway: 'manual_admin',
      status: 'paid',
    });
    return res.json({ success: true, subscription: record });
  });

  app.post('/api/admin/subscriptions/:storeId/revoke', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const { storeName, sellerId, sellerEmail, reason } = req.body || {};
    const cleanReason = sanitizeTextInput(String(reason || 'Access revoked by administrator'), 240);
    let record = state.subscriptions.find((s) => s.storeId === req.params.storeId);
    const nowIso = new Date().toISOString();
    if (!record) {
      record = {
        id: `sub-${Date.now()}`,
        sellerId: sellerId || req.params.storeId,
        storeId: req.params.storeId,
        storeName: storeName || 'Seller Store',
        sellerName: 'Merchant',
        sellerEmail: sellerEmail || '',
        sellerWhatsapp: '',
        monthlyFeeNgn: Number(state.revenueSettings.subscriptionPriceNgn || 500),
        status: 'expired',
        autoRenew: false,
        expiresAt: nowIso,
        revokedAt: nowIso,
        revokedReason: cleanReason,
        paymentHistory: [],
      };
      state.subscriptions.unshift(record);
    } else {
      record.status = 'expired';
      record.revokedAt = nowIso;
      record.revokedReason = cleanReason;
      record.expiresAt = nowIso;
      record.nextRenewalAt = undefined;
    }
    record.paymentHistory.unshift({
      id: `srev-${Date.now()}`,
      reference: `REVOKE-ADM-${Date.now()}`,
      amountNgn: 0,
      gateway: 'manual_admin',
      status: 'revoked',
      note: cleanReason,
      paidAt: nowIso,
    });
    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'SUBSCRIPTION_REVOKED',
      targetType: 'subscription',
      targetId: record.storeId,
      details: `Admin revoked subscription access for ${record.storeName}. Reason: ${cleanReason}`,
      ip: req.ip,
    });
    saveServerState(state);
    void mirrorSubscriptionToSupabase(record);
    return res.json({ success: true, subscription: record });
  });

  app.post('/api/admin/subscriptions/:storeId/suspend', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const record = state.subscriptions.find((s) => s.storeId === req.params.storeId);
    if (!record) return res.status(404).json({ success: false, error: 'Subscription not found.' });
    record.status = 'suspended';
    record.revokedAt = new Date().toISOString();
    appendAuditLog(state, {
      actorId: req.session!.sub,
      actorRole: req.session!.role,
      action: 'SUBSCRIPTION_SUSPENDED',
      targetType: 'subscription',
      targetId: record.storeId,
      details: `Suspended subscription for ${record.storeName}.`,
      ip: req.ip,
    });
    saveServerState(state);
    void mirrorSubscriptionToSupabase(record);
    return res.json({ success: true, subscription: record });
  });

  app.get('/api/admin/notifications', requireAdmin, (_req, res) => {
    const state = getServerState();
    res.json({
      success: true,
      templates: state.notificationTemplates,
      logs: state.notificationLogs.slice(0, 150),
      integrations: {
        whatsappConfigured: Boolean(process.env.WHATSAPP_API_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
        emailConfigured: Boolean(process.env.RESEND_API_KEY),
      },
    });
  });

  app.put('/api/admin/notifications/templates/:key', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const tpl = state.notificationTemplates.find((t) => t.key === req.params.key);
    if (!tpl) return res.status(404).json({ success: false, error: 'Template not found.' });
    const { subject, body, channel, isActive } = req.body || {};
    if (typeof subject === 'string') tpl.subject = subject;
    if (typeof body === 'string') tpl.body = body;
    if (channel === 'whatsapp' || channel === 'email' || channel === 'both') tpl.channel = channel;
    if (typeof isActive === 'boolean') tpl.isActive = isActive;
    tpl.updatedAt = new Date().toISOString();
    saveServerState(state);
    return res.json({ success: true, template: tpl });
  });

  app.post('/api/admin/notifications/send', requireAdmin, async (req: AuthedRequest, res) => {
    const state = getServerState();
    const { channel = 'whatsapp', recipient, subject, message, type = 'manual_broadcast' } = req.body || {};
    if (!recipient || !message) {
      return res.status(400).json({ success: false, error: 'Recipient and message are required.' });
    }
    const result = await dispatchRealNotification({
      channel: channel === 'email' ? 'email' : 'whatsapp',
      recipient: String(recipient),
      subject: subject ? String(subject) : undefined,
      message: String(message),
    });

    const log: ServerNotificationLog = {
      id: `nlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      recipient: String(recipient),
      channel: channel === 'email' ? 'email' : 'whatsapp',
      type,
      message: String(message),
      status: result.status,
      providerResponse: result.providerResponse,
      createdAt: new Date().toISOString(),
    };
    state.notificationLogs.unshift(log);
    state.notificationLogs = state.notificationLogs.slice(0, 300);
    saveServerState(state);

    return res.json({
      success: result.status === 'sent',
      log,
      message:
        result.status === 'sent'
          ? 'Notification delivered successfully.'
          : result.providerResponse,
    });
  });

  // Automated deduplicated reminder runner (3d before, on expiry, 3d after, 7d after)
  app.post('/api/admin/subscriptions/run-reminders', requireAdmin, async (_req, res) => {
    const state = getServerState();
    const now = Date.now();
    const processed: ServerNotificationLog[] = [];
    const appUrl = process.env.APP_URL?.trim() || 'https://megastore.com';

    for (const sub of state.subscriptions) {
      const expMs = new Date(sub.expiresAt).getTime();
      if (Number.isNaN(expMs)) continue;
      const diffDays = Math.round((expMs - now) / 86400_000);

      let reminderKey: string | null = null;
      if (diffDays === 3) reminderKey = 'reminder_3_days_before';
      else if (diffDays === 0) reminderKey = 'reminder_on_expiry';
      else if (diffDays === -3) reminderKey = 'reminder_3_days_after';
      else if (diffDays === -7) reminderKey = 'reminder_7_days_after';

      if (diffDays < 0 && sub.status === 'active') {
        sub.status = 'expired';
      }

      if (!reminderKey) continue;
      const tpl = state.notificationTemplates.find((t) => t.key === reminderKey && t.isActive);
      if (!tpl) continue;

      const dateKey = sub.expiresAt.slice(0, 10);
      const rendered = renderTemplate(tpl.body, {
        seller_name: sub.sellerName,
        store_name: sub.storeName,
        amount: `₦${state.revenueSettings.subscriptionPriceNgn.toLocaleString()}`,
        expiry_date: dateKey,
        payment_instructions: 'Sign in to Seller Dashboard -> Subscription -> Renew with Paystack or Monnify.',
        renewal_link: `${appUrl}/sell?tab=subscription`,
      });

      const channels: Array<'whatsapp' | 'email'> =
        tpl.channel === 'both' ? ['whatsapp', 'email'] : [tpl.channel];

      for (const ch of channels) {
        const recipient = ch === 'whatsapp' ? sub.sellerWhatsapp : sub.sellerEmail;
        if (!recipient) continue;
        const dedupKey = `${sub.storeId}:${reminderKey}:${dateKey}:${ch}`;
        if (state.notificationLogs.some((l) => l.dedupKey === dedupKey)) {
          continue;
        }
        const dispatch = await dispatchRealNotification({
          channel: ch,
          recipient,
          subject: renderTemplate(tpl.subject, { store_name: sub.storeName }),
          message: rendered,
        });
        const logEntry: ServerNotificationLog = {
          id: `nlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          dedupKey,
          sellerId: sub.sellerId,
          recipient,
          channel: ch,
          type: reminderKey,
          message: rendered,
          status: dispatch.status,
          providerResponse: dispatch.providerResponse,
          createdAt: new Date().toISOString(),
        };
        state.notificationLogs.unshift(logEntry);
        processed.push(logEntry);
      }
    }

    saveServerState(state);
    return res.json({
      success: true,
      processedCount: processed.length,
      logs: processed,
    });
  });

  // ============================================================================
  // 7. VALIDATED IMAGE UPLOAD ENDPOINT
  // ============================================================================
  app.post('/api/uploads', (req, res) => {
    const { mimeType, dataBase64 } = req.body || {};
    if (typeof mimeType !== 'string' || typeof dataBase64 !== 'string') {
      return res.status(400).json({ success: false, error: 'mimeType and dataBase64 are required.' });
    }
    const cleanB64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
    const buffer = Buffer.from(cleanB64, 'base64');
    const validation = validateImageUpload(mimeType, buffer);
    if (!validation.ok) {
      return res.status(400).json({ success: false, error: validation.error });
    }

    const filename = `${crypto.randomUUID()}.${validation.ext}`;
    try {
      if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
      fs.writeFileSync(path.join(uploadDir, filename), buffer);
      return res.json({
        success: true,
        url: `/uploads/${filename}`,
        size: buffer.length,
      });
    } catch {
      // Fallback to validated clean data URI if hosting directory is read-only
      return res.json({
        success: true,
        url: `data:${mimeType};base64,${cleanB64}`,
        size: buffer.length,
      });
    }
  });

  // ============================================================================
  // 8. PUBLIC LOGISTICS TRACKING & WHATSAPP / EMAIL LOGISTICS NOTIFICATIONS
  // ============================================================================
  app.get('/api/logistics/track/:trackingNumber', (req, res) => {
    const state = getServerState();
    const clean = String(req.params.trackingNumber || '').trim().toUpperCase();
    const record = (state.logisticsTrackings || []).find(
      (t) => t.trackingNumber.toUpperCase() === clean || t.bookingReference.toUpperCase() === clean
    );
    if (!record) {
      return res.status(404).json({ success: false, error: 'Tracking number not found.' });
    }
    // Strict privacy: never expose private street addresses, emails, or customer/rider phone numbers
    return res.json({
      success: true,
      tracking: {
        trackingNumber: record.trackingNumber,
        bookingReference: record.bookingReference,
        providerName: record.providerName,
        status: record.status,
        pickupState: record.pickupState,
        pickupLga: record.pickupLga,
        deliveryState: record.deliveryState,
        deliveryLga: record.deliveryLga,
        riderName: record.riderName,
        estimatedDelivery: record.estimatedDelivery,
        podConfirmed: Boolean(record.podConfirmed),
        podPhotoUrl: record.podPhotoUrl,
        podDeliveredAt: record.podDeliveredAt,
        events: record.events,
        updatedAt: record.updatedAt,
      },
    });
  });

  app.post('/api/logistics/sync-tracking', (req, res) => {
    const state = getServerState();
    const body = req.body || {};
    const trackingNumber = String(body.trackingNumber || '').trim().toUpperCase();
    if (!trackingNumber) {
      return res.status(400).json({ success: false, error: 'trackingNumber is required.' });
    }
    if (!Array.isArray(state.logisticsTrackings)) state.logisticsTrackings = [];
    const existingIdx = state.logisticsTrackings.findIndex((t) => t.trackingNumber.toUpperCase() === trackingNumber);
    const sanitizedRecord = {
      trackingNumber,
      bookingReference: String(body.bookingReference || trackingNumber),
      providerName: String(body.providerName || 'Mega Store Logistics'),
      status: String(body.status || 'Booking Requested'),
      pickupState: String(body.pickupState || ''),
      pickupLga: String(body.pickupLga || ''),
      deliveryState: String(body.deliveryState || ''),
      deliveryLga: String(body.deliveryLga || ''),
      riderName: body.riderName ? String(body.riderName) : undefined,
      estimatedDelivery: body.estimatedDelivery ? String(body.estimatedDelivery) : undefined,
      podConfirmed: Boolean(body.podConfirmed),
      podPhotoUrl: body.podPhotoUrl ? String(body.podPhotoUrl) : undefined,
      podDeliveredAt: body.podDeliveredAt ? String(body.podDeliveredAt) : undefined,
      events: Array.isArray(body.events)
        ? body.events.map((ev: any) => ({
            status: String(ev.status || ''),
            location: String(ev.location || ''),
            note: String(ev.note || ''),
            timestamp: String(ev.timestamp || new Date().toISOString()),
          }))
        : [],
      updatedAt: new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      state.logisticsTrackings[existingIdx] = sanitizedRecord;
    } else {
      state.logisticsTrackings.unshift(sanitizedRecord);
      state.logisticsTrackings = state.logisticsTrackings.slice(0, 500);
    }
    saveServerState(state);
    return res.json({ success: true, tracking: sanitizedRecord });
  });

  app.post('/api/logistics/notify', checkoutRateLimiter, async (req, res) => {
    const state = getServerState();
    const {
      templateKey = 'logistics_shipment_update',
      recipientEmail,
      recipientWhatsapp,
      dedupKey,
      vars = {},
    } = req.body || {};

    const tpl =
      state.notificationTemplates.find((t) => t.key === templateKey) ||
      state.notificationTemplates.find((t) => t.key === 'logistics_shipment_update');

    if (!tpl || !tpl.isActive) {
      return res.json({ success: true, skipped: true, reason: 'Template disabled or unavailable' });
    }

    const stringVars: Record<string, string> = {};
    for (const [k, v] of Object.entries(vars || {})) {
      stringVars[k] = String(v ?? '');
    }

    const message = renderTemplate(tpl.body, stringVars);
    const subject = renderTemplate(tpl.subject, stringVars);
    const logs: ServerNotificationLog[] = [];

    const targets: Array<{ channel: 'whatsapp' | 'email'; recipient: string }> = [];
    if (recipientWhatsapp && (tpl.channel === 'whatsapp' || tpl.channel === 'both')) {
      targets.push({ channel: 'whatsapp', recipient: String(recipientWhatsapp) });
    }
    if (recipientEmail && (tpl.channel === 'email' || tpl.channel === 'both')) {
      targets.push({ channel: 'email', recipient: String(recipientEmail) });
    }

    for (const target of targets) {
      const fullDedup = dedupKey ? `${dedupKey}:${target.channel}` : undefined;
      if (fullDedup && state.notificationLogs.some((l) => l.dedupKey === fullDedup)) {
        continue;
      }
      const dispatch = await dispatchRealNotification({
        channel: target.channel,
        recipient: target.recipient,
        subject,
        message,
      });
      const entry: ServerNotificationLog = {
        id: `nlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dedupKey: fullDedup,
        recipient: target.recipient,
        channel: target.channel,
        type: templateKey,
        message,
        status: dispatch.status,
        providerResponse: dispatch.providerResponse,
        createdAt: new Date().toISOString(),
      };
      state.notificationLogs.unshift(entry);
      logs.push(entry);
    }

    state.notificationLogs = state.notificationLogs.slice(0, 400);
    saveServerState(state);
    return res.json({ success: true, logs });
  });

  // ============================================================================
  // 9. PUBLIC EXPERIENCE, POLICIES, HUMAN CHALLENGE, RISK CHECK & PROTECTION
  // ============================================================================
  app.get('/api/experience/public', (_req, res) => {
    const state = getServerState();
    return res.json({
      success: true,
      experienceSettings: state.experienceSettings || createDefaultExperienceSettings(),
      websitePolicies: state.websitePolicies || createDefaultPolicies(),
    });
  });

  app.get('/api/security/challenge', (_req, res) => {
    const state = getServerState();
    const challenge = createHumanChallenge(state.sessionSecret);
    return res.json({
      success: true,
      question: challenge.question,
      challengeToken: challenge.challengeToken,
      expiresAt: challenge.expiresAt,
    });
  });

  app.post('/api/policies/accept', checkoutRateLimiter, (req, res) => {
    const state = getServerState();
    const body = req.body || {};
    const policyKeys = Array.isArray(body.policyKeys)
      ? body.policyKeys.map((k: unknown) => sanitizeTextInput(k, 80)).filter(Boolean)
      : [];
    if (policyKeys.length === 0) {
      return res.status(400).json({ success: false, error: 'At least one policyKey is required.' });
    }
    const userId = body.userId ? sanitizeTextInput(body.userId, 120) : undefined;
    const userEmail = body.userEmail ? sanitizeTextInput(body.userEmail, 160).toLowerCase() : undefined;
    const sessionId = body.sessionId ? sanitizeTextInput(body.sessionId, 120) : undefined;
    const now = new Date().toISOString();

    if (!Array.isArray(state.policyAcceptances)) state.policyAcceptances = [];
    const created: ServerPolicyAcceptance[] = [];
    for (const key of policyKeys) {
      const doc = (state.websitePolicies || []).find((p) => p.key === key);
      const record: ServerPolicyAcceptance = {
        id: `polacc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId,
        userEmail,
        sessionId,
        policyKey: key,
        policyVersion: doc ? doc.version : 1,
        acceptedAt: now,
        ip: req.ip,
      };
      state.policyAcceptances.unshift(record);
      created.push(record);
    }
    state.policyAcceptances = state.policyAcceptances.slice(0, 1000);
    appendAuditLog(state, {
      actorId: userEmail || sessionId || 'guest',
      actorRole: 'customer',
      action: 'POLICY_ACCEPTED',
      details: `Accepted policies: ${policyKeys.join(', ')}`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, acceptances: created });
  });

  app.post('/api/fraud/report', authRateLimiter, (req, res) => {
    const state = getServerState();
    const body = req.body || {};
    const challengeToken = String(body.challengeToken || '');
    const challengeAnswer = body.challengeAnswer;

    if (challengeToken) {
      const valid = verifyHumanChallenge(challengeToken, challengeAnswer, state.sessionSecret);
      if (!valid) {
        return res.status(400).json({
          success: false,
          error: 'Human verification answer is incorrect or expired. Please refresh the check.',
        });
      }
    }

    const reportType = (['seller', 'buyer', 'product', 'payment', 'delivery'].includes(body.reportType)
      ? body.reportType
      : 'seller') as ServerFraudReport['reportType'];
    const targetName = sanitizeTextInput(body.targetName, 160);
    const reason = sanitizeTextInput(body.reason, 200);
    const description = sanitizeTextInput(body.description, 3000);

    if (!targetName || !reason || !description) {
      return res.status(400).json({
        success: false,
        error: 'Target name, reason, and detailed description are required.',
      });
    }

    const evidenceUrls = Array.isArray(body.evidenceUrls)
      ? body.evidenceUrls.map((u: unknown) => sanitizeSafeUrl(u)).filter(Boolean).slice(0, 5)
      : [];

    const report: ServerFraudReport = {
      id: `frd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      reporterId: body.reporterId ? sanitizeTextInput(body.reporterId, 120) : undefined,
      reporterName: sanitizeTextInput(body.reporterName, 120) || 'Marketplace User',
      reporterEmail: sanitizeTextInput(body.reporterEmail, 160).toLowerCase() || 'anonymous@megastore.ng',
      reportType,
      targetType: sanitizeTextInput(body.targetType, 80) || reportType,
      targetId: body.targetId ? sanitizeTextInput(body.targetId, 120) : undefined,
      targetName,
      reason,
      description,
      evidenceUrls,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    if (!Array.isArray(state.fraudReports)) state.fraudReports = [];
    if (!Array.isArray(state.fraudAlerts)) state.fraudAlerts = [];
    state.fraudReports.unshift(report);
    state.fraudReports = state.fraudReports.slice(0, 500);

    // Flag for admin review immediately
    const alert: ServerFraudAlert = {
      id: `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId: report.targetId,
      userEmail: report.reporterEmail,
      eventType: `fraud_report:${reportType}`,
      riskLevel: 'High Risk',
      score: 65,
      summary: `User fraud report (${reportType}) against "${targetName}": ${reason}`,
      metadata: { reportId: report.id, targetId: report.targetId, targetName },
      status: 'flagged',
      createdAt: new Date().toISOString(),
    };
    state.fraudAlerts.unshift(alert);
    state.fraudAlerts = state.fraudAlerts.slice(0, 500);

    appendAuditLog(state, {
      actorId: report.reporterEmail,
      actorRole: 'user',
      action: 'FRAUD_REPORT_SUBMITTED',
      targetType: reportType,
      targetId: report.targetId,
      details: `Fraud report filed against ${targetName} (${reason})`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, report, alert });
  });

  app.post('/api/verifications/submit', authRateLimiter, (req, res) => {
    const state = getServerState();
    const body = req.body || {};
    const entityType = (['seller', 'logistics_provider', 'service_provider'].includes(body.entityType)
      ? body.entityType
      : 'seller') as ServerVerificationRequest['entityType'];
    const entityId = sanitizeTextInput(body.entityId, 120);
    const businessName = sanitizeTextInput(body.businessName, 160);
    const docType = sanitizeTextInput(body.docType, 80);
    const docNumber = sanitizeTextInput(body.docNumber, 120);

    if (!entityId || !businessName || !docType || !docNumber) {
      return res.status(400).json({
        success: false,
        error: 'Business name, entity ID, document type, and document number are required.',
      });
    }

    const requestRecord: ServerVerificationRequest = {
      id: `ver-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      entityType,
      entityId,
      applicantName: sanitizeTextInput(body.applicantName, 120) || businessName,
      applicantEmail: sanitizeTextInput(body.applicantEmail, 160).toLowerCase(),
      businessName,
      docType,
      docNumber,
      evidenceUrl: sanitizeSafeUrl(body.evidenceUrl) || undefined,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    if (!Array.isArray(state.verificationRequests)) state.verificationRequests = [];
    // Replace prior pending submission for same entity to keep queue clean
    state.verificationRequests = state.verificationRequests.filter(
      (v) => !(v.entityId === entityId && v.status === 'pending')
    );
    state.verificationRequests.unshift(requestRecord);
    state.verificationRequests = state.verificationRequests.slice(0, 500);

    appendAuditLog(state, {
      actorId: requestRecord.applicantEmail || entityId,
      actorRole: entityType,
      action: 'VERIFICATION_SUBMITTED',
      targetType: entityType,
      targetId: entityId,
      details: `${businessName} submitted ${docType} verification for admin review.`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, verification: requestRecord });
  });

  app.post('/api/security/risk-check', checkoutRateLimiter, (req, res) => {
    const state = getServerState();
    const body = req.body || {};

    if (body.challengeToken) {
      const valid = verifyHumanChallenge(String(body.challengeToken), body.challengeAnswer, state.sessionSecret);
      if (!valid) {
        return res.status(400).json({
          success: false,
          error: 'Human verification check failed or expired. Please try the security check again.',
        });
      }
    }

    const eventType = (['registration', 'login_failed', 'checkout', 'cancellation', 'refund_request', 'report'].includes(body.eventType)
      ? body.eventType
      : 'checkout') as 'registration' | 'login_failed' | 'checkout' | 'cancellation' | 'refund_request' | 'report';

    const verdict = evaluateSecurityRisk({
      eventType,
      amountNgn: Number(body.amountNgn || 0),
      recentAttempts: Number(body.recentAttempts || 0),
      recentCancellations: Number(body.recentCancellations || 0),
      hasDuplicateDeviceOrPhone: Boolean(body.hasDuplicateDeviceOrPhone),
    });

    let createdAlert: ServerFraudAlert | null = null;
    if (verdict.riskLevel !== 'Low Risk') {
      if (!Array.isArray(state.fraudAlerts)) state.fraudAlerts = [];
      createdAlert = {
        id: `alt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userId: body.userId ? sanitizeTextInput(body.userId, 120) : undefined,
        userEmail: body.userEmail ? sanitizeTextInput(body.userEmail, 160).toLowerCase() : undefined,
        eventType,
        riskLevel: verdict.riskLevel,
        score: verdict.score,
        summary: verdict.summary,
        metadata: {
          amountNgn: Number(body.amountNgn || 0),
          ip: req.ip,
        },
        status: 'flagged',
        createdAt: new Date().toISOString(),
      };
      state.fraudAlerts.unshift(createdAlert);
      state.fraudAlerts = state.fraudAlerts.slice(0, 500);
      saveServerState(state);
    }

    // Never auto-permanently ban buyers; allow flagged orders to proceed for Admin review
    return res.json({
      success: true,
      riskLevel: verdict.riskLevel,
      score: verdict.score,
      summary: verdict.summary,
      flaggedForReview: verdict.riskLevel === 'High Risk' || verdict.riskLevel === 'Critical Risk',
      alert: createdAlert,
    });
  });

  // ============================================================================
  // 10. ADMIN EXPERIENCE MANAGEMENT, POLICIES & CYBERSECURITY CONTROL CENTER
  // ============================================================================
  app.get('/api/admin/experience', requireAdmin, (_req, res) => {
    const state = getServerState();
    return res.json({
      success: true,
      experienceSettings: state.experienceSettings || createDefaultExperienceSettings(),
      websitePolicies: state.websitePolicies || createDefaultPolicies(),
    });
  });

  app.put('/api/admin/experience', requireAdmin, requireSameOrigin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const incoming = (req.body || {}) as Partial<WebsiteExperienceSettings>;
    const current = state.experienceSettings || createDefaultExperienceSettings();

    const nextHeroes: Record<ServiceHeroEntry['key'], ServiceHeroEntry> = { ...current.serviceHeroes };
    if (incoming.serviceHeroes) {
      (['customer', 'seller', 'logistics', 'services', 'registration'] as const).forEach((k) => {
        const patch = incoming.serviceHeroes?.[k];
        if (!patch) return;
        nextHeroes[k] = {
          ...nextHeroes[k],
          label: sanitizeTextInput(patch.label, 120) || nextHeroes[k].label,
          imageUrl: sanitizeSafeUrl(patch.imageUrl) || nextHeroes[k].imageUrl,
          title: sanitizeTextInput(patch.title, 200) || nextHeroes[k].title,
          subtitle: sanitizeTextInput(patch.subtitle, 500) || nextHeroes[k].subtitle,
          ctaText: sanitizeTextInput(patch.ctaText, 80) || nextHeroes[k].ctaText,
          updatedAt: new Date().toISOString(),
        };
      });
    }

    const updated: WebsiteExperienceSettings = {
      loadingScreen: {
        ...current.loadingScreen,
        ...(incoming.loadingScreen || {}),
        logoUrl: sanitizeSafeUrl(incoming.loadingScreen?.logoUrl) || current.loadingScreen.logoUrl,
        message: sanitizeTextInput(incoming.loadingScreen?.message, 120) || current.loadingScreen.message,
        subMessage: sanitizeTextInput(incoming.loadingScreen?.subMessage, 200) || current.loadingScreen.subMessage,
      },
      serviceHeroes: nextHeroes,
      uploadedMediaRegistry: Array.isArray(incoming.uploadedMediaRegistry)
        ? incoming.uploadedMediaRegistry
            .map((m) => ({
              id: sanitizeTextInput(m.id, 80) || `med-${Date.now()}`,
              label: sanitizeTextInput(m.label, 120) || 'Uploaded Hero Asset',
              url: sanitizeSafeUrl(m.url),
              assignedTo: m.assignedTo || 'general',
              createdAt: m.createdAt || new Date().toISOString(),
            }))
            .filter((m) => Boolean(m.url))
            .slice(0, 100)
        : current.uploadedMediaRegistry,
      registrationPage: {
        ...current.registrationPage,
        ...(incoming.registrationPage || {}),
        headline: sanitizeTextInput(incoming.registrationPage?.headline, 160) || current.registrationPage.headline,
        subheadline: sanitizeTextInput(incoming.registrationPage?.subheadline, 360) || current.registrationPage.subheadline,
      },
      liveOrderNotifications: {
        ...current.liveOrderNotifications,
        ...(incoming.liveOrderNotifications || {}),
      },
      updatedAt: new Date().toISOString(),
    };

    state.experienceSettings = updated;
    appendAuditLog(state, {
      actorId: req.session?.sub || 'super_admin',
      actorRole: 'super_admin',
      action: 'EXPERIENCE_SETTINGS_UPDATED',
      details: 'Updated website experience, loading screen, hero banners, or notification rules.',
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, experienceSettings: updated });
  });

  app.delete('/api/admin/experience/media/:id', requireAdmin, requireSameOrigin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const id = sanitizeTextInput(req.params.id, 100);
    const current = state.experienceSettings || createDefaultExperienceSettings();
    current.uploadedMediaRegistry = current.uploadedMediaRegistry.filter((m) => m.id !== id);
    current.updatedAt = new Date().toISOString();
    state.experienceSettings = current;
    appendAuditLog(state, {
      actorId: req.session?.sub || 'super_admin',
      actorRole: 'super_admin',
      action: 'EXPERIENCE_MEDIA_DELETED',
      targetId: id,
      details: `Removed uploaded experience media item ${id}.`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, experienceSettings: current });
  });

  app.get('/api/admin/policies', requireAdmin, (_req, res) => {
    const state = getServerState();
    return res.json({
      success: true,
      websitePolicies: state.websitePolicies || createDefaultPolicies(),
    });
  });

  app.put('/api/admin/policies/:key', requireAdmin, requireSameOrigin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const key = sanitizeTextInput(req.params.key, 80) as WebsitePolicyDocument['key'];
    if (!Array.isArray(state.websitePolicies) || state.websitePolicies.length === 0) {
      state.websitePolicies = createDefaultPolicies();
    }
    const idx = state.websitePolicies.findIndex((p) => p.key === key);
    if (idx < 0) {
      return res.status(404).json({ success: false, error: 'Policy document not found.' });
    }
    const body = req.body || {};
    const current = state.websitePolicies[idx];
    const bumpVersion = Boolean(body.bumpVersion !== false);

    const updated: WebsitePolicyDocument = {
      ...current,
      title: sanitizeTextInput(body.title, 160) || current.title,
      summary: sanitizeTextInput(body.summary, 400) || current.summary,
      content: sanitizeTextInput(body.content, 20000) || current.content,
      requireReacceptance: body.requireReacceptance !== undefined ? Boolean(body.requireReacceptance) : current.requireReacceptance,
      version: bumpVersion ? current.version + 1 : current.version,
      updatedAt: new Date().toISOString(),
    };
    state.websitePolicies[idx] = updated;

    appendAuditLog(state, {
      actorId: req.session?.sub || 'super_admin',
      actorRole: 'super_admin',
      action: 'POLICY_UPDATED',
      targetType: 'policy',
      targetId: key,
      details: `Updated policy "${updated.title}" to version v${updated.version}.`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, policy: updated, websitePolicies: state.websitePolicies });
  });

  app.get('/api/admin/cybersecurity', requireAdmin, (_req, res) => {
    const state = getServerState();
    return res.json({
      success: true,
      fraudAlerts: state.fraudAlerts || [],
      fraudReports: state.fraudReports || [],
      verificationRequests: state.verificationRequests || [],
      policyAcceptances: (state.policyAcceptances || []).slice(0, 120),
      auditLogs: (state.auditLogs || []).slice(0, 150),
    });
  });

  app.post('/api/admin/cybersecurity/alerts/:id/decision', requireAdmin, requireSameOrigin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const id = sanitizeTextInput(req.params.id, 100);
    const decision = String(req.body?.decision || '');
    if (!['reviewed', 'restricted', 'suspended', 'resolved'].includes(decision)) {
      return res.status(400).json({ success: false, error: 'Invalid alert decision.' });
    }
    if (decision === 'suspended') {
      const adminPassword = String(req.body?.adminPassword || '');
      if (!state.adminPasswordHash || !verifySecret(adminPassword, state.adminPasswordHash)) {
        return res.status(403).json({
          success: false,
          error: 'Super Admin password re-verification is required for account suspension.',
        });
      }
    }
    const alert = (state.fraudAlerts || []).find((a) => a.id === id);
    if (!alert) {
      return res.status(404).json({ success: false, error: 'Fraud alert not found.' });
    }
    alert.status = decision as ServerFraudAlert['status'];
    alert.reviewedBy = req.session?.sub || 'super_admin';
    appendAuditLog(state, {
      actorId: req.session?.sub || 'super_admin',
      actorRole: 'super_admin',
      action: `FRAUD_ALERT_${decision.toUpperCase()}`,
      targetType: 'fraud_alert',
      targetId: id,
      details: `Admin marked fraud alert ${id} (${alert.summary}) as ${decision}.`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, alert });
  });

  app.post('/api/admin/cybersecurity/reports/:id/decision', requireAdmin, requireSameOrigin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const id = sanitizeTextInput(req.params.id, 100);
    const status = String(req.body?.status || '');
    if (!['open', 'investigating', 'resolved', 'dismissed'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid report status.' });
    }
    const report = (state.fraudReports || []).find((r) => r.id === id);
    if (!report) {
      return res.status(404).json({ success: false, error: 'Fraud report not found.' });
    }
    report.status = status as ServerFraudReport['status'];
    report.resolutionNotes = sanitizeTextInput(req.body?.resolutionNotes, 600);
    appendAuditLog(state, {
      actorId: req.session?.sub || 'super_admin',
      actorRole: 'super_admin',
      action: `FRAUD_REPORT_${status.toUpperCase()}`,
      targetType: 'fraud_report',
      targetId: id,
      details: `Admin updated fraud report ${id} against ${report.targetName} to ${status}.`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, report });
  });

  app.post('/api/admin/cybersecurity/verifications/:id/decision', requireAdmin, requireSameOrigin, (req: AuthedRequest, res) => {
    const state = getServerState();
    const id = sanitizeTextInput(req.params.id, 100);
    const decision = String(req.body?.decision || '');
    if (decision !== 'approved' && decision !== 'rejected') {
      return res.status(400).json({ success: false, error: 'Decision must be approved or rejected.' });
    }
    const reqItem = (state.verificationRequests || []).find((v) => v.id === id);
    if (!reqItem) {
      return res.status(404).json({ success: false, error: 'Verification request not found.' });
    }
    reqItem.status = decision;
    reqItem.reviewedBy = req.session?.sub || 'super_admin';
    reqItem.reviewNotes = sanitizeTextInput(req.body?.reviewNotes, 500);
    reqItem.reviewedAt = new Date().toISOString();

    appendAuditLog(state, {
      actorId: req.session?.sub || 'super_admin',
      actorRole: 'super_admin',
      action: `VERIFICATION_${decision.toUpperCase()}`,
      targetType: reqItem.entityType,
      targetId: reqItem.entityId,
      details: `Admin ${decision} ${reqItem.entityType} verification for "${reqItem.businessName}".`,
      ip: req.ip,
    });
    saveServerState(state);
    return res.json({ success: true, verification: reqItem });
  });

  app.get('/api/admin/cybersecurity/backup-export', requireAdmin, (req: AuthedRequest, res) => {
    const state = getServerState();
    appendAuditLog(state, {
      actorId: req.session?.sub || 'super_admin',
      actorRole: 'super_admin',
      action: 'SECURITY_BACKUP_EXPORTED',
      details: 'Super Admin exported encrypted-safe marketplace configuration, policies, and audit snapshot.',
      ip: req.ip,
    });
    saveServerState(state);

    const exportPayload = {
      exportedAt: new Date().toISOString(),
      exportedBy: req.session?.sub || state.adminEmail,
      experienceSettings: state.experienceSettings,
      websitePolicies: state.websitePolicies,
      policyAcceptancesCount: (state.policyAcceptances || []).length,
      policyAcceptances: (state.policyAcceptances || []).slice(0, 500),
      verificationRequests: state.verificationRequests || [],
      fraudReports: state.fraudReports || [],
      fraudAlerts: state.fraudAlerts || [],
      auditLogs: state.auditLogs || [],
      subscriptionsSummary: (state.subscriptions || []).map((s) => ({
        storeId: s.storeId,
        storeName: s.storeName,
        status: s.status,
        expiresAt: s.expiresAt,
      })),
    };
    return res.json({ success: true, backup: exportPayload });
  });

  // Register Social Media Advertising & Campaign Booking Module
  registerAdsRoutes(app, {
    uploadDir,
    requireAdmin,
    requireStaff,
    sendNotificationViaProvider: dispatchRealNotification,
  });

  return app;
}

async function mirrorSubscriptionToSupabase(
  sub: ServerSubscriptionRecord,
  payment?: { reference: string; amountNgn: number; gateway: string; status: 'paid' | 'failed' | 'pending' }
): Promise<void> {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !serviceKey) return;

  try {
    await fetch(`${supabaseUrl}/rest/v1/seller_subscriptions?on_conflict=seller_id`, {
      method: 'POST',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({
        seller_id: sub.sellerId,
        plan_name: 'Mega Seller Monthly (₦500/month)',
        monthly_fee_ngn: sub.monthlyFeeNgn,
        status: sub.status,
        auto_renew: sub.autoRenew,
        expires_at: sub.expiresAt || null,
        last_paid_at: sub.lastPaidAt || null,
        updated_at: new Date().toISOString(),
      }),
    });
    if (payment) {
      await fetch(`${supabaseUrl}/rest/v1/subscription_payments?on_conflict=reference`, {
        method: 'POST',
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          seller_id: sub.sellerId,
          gateway: payment.gateway,
          reference: payment.reference,
          amount_ngn: payment.amountNgn,
          currency: 'NGN',
          status: payment.status,
          paid_at: payment.status === 'paid' ? new Date().toISOString() : null,
        }),
      });
    }
  } catch {
    // Non-fatal mirror when optional service-role credentials are unavailable or schema differs
  }
}

function activateOrExtendSubscription(
  state: ReturnType<typeof getServerState>,
  info: {
    storeId: string;
    sellerId: string;
    storeName: string;
    sellerName: string;
    sellerEmail: string;
    sellerWhatsapp: string;
    amountNgn: number;
    reference: string;
    gateway: string;
    note?: string;
  },
  daysToAdd = 30
): ServerSubscriptionRecord {
  const now = Date.now();
  let sub = state.subscriptions.find((s) => s.storeId === info.storeId);
  const newExpiry = new Date(now + daysToAdd * 86400_000).toISOString();

  if (!sub) {
    sub = {
      id: `sub-${Date.now()}`,
      sellerId: info.sellerId,
      storeId: info.storeId,
      storeName: info.storeName,
      sellerName: info.sellerName,
      sellerEmail: info.sellerEmail,
      sellerWhatsapp: info.sellerWhatsapp,
      monthlyFeeNgn: info.amountNgn,
      status: 'active',
      autoRenew: false,
      expiresAt: newExpiry,
      nextRenewalAt: newExpiry,
      lastPaidAt: new Date(now).toISOString(),
      paymentHistory: [],
    };
    state.subscriptions.unshift(sub);
  } else {
    const existingMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0;
    const baseTime = Math.max(now, Number.isNaN(existingMs) ? now : existingMs);
    const calculatedNext = new Date(baseTime + daysToAdd * 86400_000).toISOString();
    sub.expiresAt = calculatedNext;
    sub.nextRenewalAt = calculatedNext;
    sub.status = 'active';
    sub.revokedAt = undefined;
    sub.revokedReason = undefined;
    sub.lastPaidAt = new Date(now).toISOString();
    sub.monthlyFeeNgn = info.amountNgn;
  }

  sub.paymentHistory.unshift({
    id: `spay-${Date.now()}`,
    reference: info.reference,
    amountNgn: info.amountNgn,
    gateway: info.gateway,
    status: info.gateway === 'manual_admin' ? 'manual' : 'paid',
    note: info.note,
    paidAt: new Date(now).toISOString(),
  });
  return sub;
}
