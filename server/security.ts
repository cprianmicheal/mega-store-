import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

const SCRYPT_KEYLEN = 64;

export function hashSecret(plainText: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plainText, salt, SCRYPT_KEYLEN).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(plainText: string, storedHash: string): boolean {
  if (!plainText || !storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(plainText, salt, SCRYPT_KEYLEN);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export interface SessionPayload {
  sub: string;
  role: 'super_admin' | 'bookkeeper' | 'money_checker' | 'ad_manager';
  name: string;
  exp: number;
}

export function signSessionToken(
  payload: Omit<SessionPayload, 'exp'>,
  secret: string,
  ttlMs = 1000 * 60 * 60 * 12
): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string, secret: string): SessionPayload | null {
  if (!token || !secret || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  try {
    const expected = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded.exp || Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

// Simple in-memory sliding-window rate limiter for auth, checkout, and reporting endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function createRateLimiter(maxRequests = 30, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const entry = rateBuckets.get(key);
    if (!entry || now > entry.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= maxRequests) {
      return res.status(429).json({
        success: false,
        error: 'Too many requests detected. Please wait a moment and try again.',
      });
    }
    entry.count += 1;
    return next();
  };
}

export function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || typeof auth !== 'string') return null;
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

export function maskSecret(value?: string): string {
  if (!value) return '';
  if (value.length <= 8) return '••••••••';
  return `${value.slice(0, 4)}••••••••${value.slice(-4)}`;
}

export function verifyPaystackSignature(rawBody: Buffer, signatureHeader: string | undefined, secretKey: string): boolean {
  if (!signatureHeader || !secretKey) return false;
  try {
    const computed = crypto.createHmac('sha512', secretKey).update(rawBody).digest('hex');
    const a = Buffer.from(computed, 'utf8');
    const b = Buffer.from(signatureHeader.trim(), 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifyMonnifySignature(rawBody: Buffer, signatureHeader: string | undefined, secretKey: string): boolean {
  if (!signatureHeader || !secretKey) return false;
  try {
    const computed = crypto.createHmac('sha512', secretKey).update(rawBody).digest('hex');
    const a = Buffer.from(computed, 'utf8');
    const b = Buffer.from(signatureHeader.trim(), 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/x-icon', 'image/vnd.microsoft.icon']);

export function validateImageUpload(mimeType: string, buffer: Buffer): { ok: boolean; error?: string; ext?: string } {
  const normalized = (mimeType || '').toLowerCase().trim();
  if (!ALLOWED_IMAGE_MIMES.has(normalized)) {
    return { ok: false, error: 'Unsupported file type. Only PNG, JPG, WEBP, and ICO images are allowed.' };
  }
  if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
    return { ok: false, error: 'Image file size must be between 1 byte and 5 MB.' };
  }
  if (normalized === 'image/png') {
    if (buffer.length < 8 || buffer[0] !== 0x89 || buffer[1] !== 0x50 || buffer[2] !== 0x4e || buffer[3] !== 0x47) {
      return { ok: false, error: 'Invalid PNG image signature.' };
    }
    return { ok: true, ext: 'png' };
  }
  if (normalized === 'image/jpeg' || normalized === 'image/jpg') {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return { ok: false, error: 'Invalid JPEG image signature.' };
    }
    return { ok: true, ext: 'jpg' };
  }
  if (normalized === 'image/webp') {
    if (buffer.length < 12 || buffer.subarray(0, 4).toString('ascii') !== 'RIFF' || buffer.subarray(8, 12).toString('ascii') !== 'WEBP') {
      return { ok: false, error: 'Invalid WEBP image signature.' };
    }
    return { ok: true, ext: 'webp' };
  }
  return { ok: true, ext: 'ico' };
}

const ALLOWED_AD_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif']);
const ALLOWED_AD_VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

/**
 * Validates customer advertising images (<= 10MB) and videos (<= 50MB) by MIME and header signature.
 */
export function validateAdMediaUpload(
  mimeType: string,
  buffer: Buffer
): { ok: boolean; error?: string; ext?: string; mediaKind?: 'image' | 'video' } {
  const normalized = (mimeType || '').toLowerCase().trim();
  if (buffer.length === 0) {
    return { ok: false, error: 'Uploaded file is empty.' };
  }

  if (ALLOWED_AD_IMAGE_MIMES.has(normalized)) {
    if (buffer.length > 10 * 1024 * 1024) {
      return { ok: false, error: 'Image size must not exceed 10 MB.' };
    }
    if (normalized === 'image/png') {
      if (buffer.length < 8 || buffer[0] !== 0x89 || buffer[1] !== 0x50 || buffer[2] !== 0x4e || buffer[3] !== 0x47) {
        return { ok: false, error: 'Invalid PNG image file.' };
      }
      return { ok: true, ext: 'png', mediaKind: 'image' };
    }
    if (normalized === 'image/jpeg' || normalized === 'image/jpg') {
      if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
        return { ok: false, error: 'Invalid JPEG image file.' };
      }
      return { ok: true, ext: 'jpg', mediaKind: 'image' };
    }
    if (normalized === 'image/webp') {
      if (buffer.length < 12 || buffer.subarray(0, 4).toString('ascii') !== 'RIFF' || buffer.subarray(8, 12).toString('ascii') !== 'WEBP') {
        return { ok: false, error: 'Invalid WEBP image file.' };
      }
      return { ok: true, ext: 'webp', mediaKind: 'image' };
    }
    if (normalized === 'image/gif') {
      const head = buffer.subarray(0, 6).toString('ascii');
      if (head !== 'GIF87a' && head !== 'GIF89a') {
        return { ok: false, error: 'Invalid GIF image file.' };
      }
      return { ok: true, ext: 'gif', mediaKind: 'image' };
    }
  }

  if (ALLOWED_AD_VIDEO_MIMES.has(normalized)) {
    if (buffer.length > 50 * 1024 * 1024) {
      return { ok: false, error: 'Video size must not exceed 50 MB.' };
    }
    if (normalized === 'video/webm') {
      if (buffer.length < 4 || buffer[0] !== 0x1a || buffer[1] !== 0x45 || buffer[2] !== 0xdf || buffer[3] !== 0xa3) {
        return { ok: false, error: 'Invalid WEBM video signature.' };
      }
      return { ok: true, ext: 'webm', mediaKind: 'video' };
    }
    // MP4 / MOV ISO base media container signature ("ftyp" at byte offset 4)
    if (buffer.length < 12 || buffer.subarray(4, 8).toString('ascii') !== 'ftyp') {
      return { ok: false, error: 'Invalid MP4/MOV video signature.' };
    }
    return {
      ok: true,
      ext: normalized === 'video/quicktime' ? 'mov' : 'mp4',
      mediaKind: 'video',
    };
  }

  return {
    ok: false,
    error: 'Unsupported format. Upload JPG, PNG, WEBP, GIF images (max 10MB) or MP4, WEBM, MOV videos (max 50MB).',
  };
}

/**
 * Sanitizes text input to neutralize HTML/script injection and dangerous protocols.
 */
export function sanitizeTextInput(value: unknown, maxLength = 4000): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Validates that a URL is safe for storage/rendering (relative path, https/http, or validated data:image/*).
 */
export function sanitizeSafeUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed.slice(0, 500);
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 1000);
  if (/^data:image\/(png|jpeg|jpg|webp|x-icon);base64,/i.test(trimmed)) return trimmed;
  return '';
}

/**
 * Short-lived HMAC-signed human verification challenge (anti-bot protection).
 */
export function createHumanChallenge(secret: string): {
  question: string;
  challengeToken: string;
  expiresAt: number;
} {
  const a = crypto.randomInt(2, 12);
  const b = crypto.randomInt(2, 11);
  const exp = Date.now() + 15 * 60_000;
  const nonce = crypto.randomBytes(6).toString('hex');
  const payload = Buffer.from(JSON.stringify({ ans: a + b, exp, nonce })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return {
    question: `Security check: What is ${a} + ${b}?`,
    challengeToken: `${payload}.${sig}`,
    expiresAt: exp,
  };
}

export function verifyHumanChallenge(challengeToken: string, userAnswer: string | number, secret: string): boolean {
  if (!challengeToken || !challengeToken.includes('.') || userAnswer === undefined || userAnswer === null) {
    return false;
  }
  const [payload, sig] = challengeToken.split('.');
  if (!payload || !sig) return false;
  try {
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      ans: number;
      exp: number;
    };
    if (!decoded.exp || Date.now() > decoded.exp) return false;
    return Number(String(userAnswer).trim()) === Number(decoded.ans);
  } catch {
    return false;
  }
}

export type RiskLevel = 'Low Risk' | 'Medium Risk' | 'High Risk' | 'Critical Risk';

export function evaluateSecurityRisk(input: {
  eventType: 'registration' | 'login_failed' | 'checkout' | 'cancellation' | 'refund_request' | 'report';
  amountNgn?: number;
  recentAttempts?: number;
  recentCancellations?: number;
  hasDuplicateDeviceOrPhone?: boolean;
}): { riskLevel: RiskLevel; score: number; summary: string } {
  let score = 5;
  const reasons: string[] = [];

  if (input.eventType === 'login_failed') {
    const tries = Number(input.recentAttempts || 1);
    score += Math.min(75, tries * 16);
    reasons.push(`${tries} recent failed login attempt(s)`);
  }
  if (input.eventType === 'checkout') {
    const amt = Number(input.amountNgn || 0);
    const bursts = Number(input.recentAttempts || 0);
    if (amt >= 1_500_000) {
      score += 35;
      reasons.push(`high-value POD order (₦${amt.toLocaleString()})`);
    }
    if (bursts >= 3) {
      score += 40;
      reasons.push(`${bursts} rapid checkout submissions`);
    }
  }
  if (input.eventType === 'cancellation' || input.eventType === 'refund_request') {
    const cancels = Number(input.recentCancellations || 1);
    score += Math.min(65, cancels * 22);
    reasons.push(`${cancels} cancellation/refund pattern(s)`);
  }
  if (input.eventType === 'registration' && input.hasDuplicateDeviceOrPhone) {
    score += 45;
    reasons.push('overlapping multi-account registration metadata');
  }
  if (input.hasDuplicateDeviceOrPhone && input.eventType !== 'registration') {
    score += 25;
    reasons.push('shared device/phone pattern');
  }

  score = Math.min(100, Math.max(0, score));
  let riskLevel: RiskLevel = 'Low Risk';
  if (score >= 80) riskLevel = 'Critical Risk';
  else if (score >= 55) riskLevel = 'High Risk';
  else if (score >= 30) riskLevel = 'Medium Risk';

  return {
    riskLevel,
    score,
    summary: reasons.length > 0 ? reasons.join('; ') : 'Normal marketplace activity.',
  };
}
