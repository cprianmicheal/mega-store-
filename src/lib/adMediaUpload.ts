import { getActiveSupabaseClient } from './supabase';

export interface UploadedAdMediaResult {
  mediaKind: 'image' | 'video' | 'banner';
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: 'supabase' | 'server_local';
  storagePath: string;
  publicUrl: string;
}

const IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);
const VIDEO_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);

export const AD_MEDIA_LIMITS = {
  maxImageBytes: 10 * 1024 * 1024, // 10 MB
  maxVideoBytes: 50 * 1024 * 1024, // 50 MB
  maxFiles: 10,
};

export function validateAdFileClient(file: File): { ok: boolean; error?: string; kind?: 'image' | 'video' } {
  const mime = (file.type || '').toLowerCase();
  if (IMAGE_MIMES.has(mime)) {
    if (file.size > AD_MEDIA_LIMITS.maxImageBytes) {
      return { ok: false, error: `${file.name} exceeds the 10 MB image limit.` };
    }
    return { ok: true, kind: 'image' };
  }
  if (VIDEO_MIMES.has(mime)) {
    if (file.size > AD_MEDIA_LIMITS.maxVideoBytes) {
      return { ok: false, error: `${file.name} exceeds the 50 MB video limit.` };
    }
    return { ok: true, kind: 'video' };
  }
  return {
    ok: false,
    error: `${file.name}: unsupported format. Use JPG, PNG, WEBP, GIF, MP4, WEBM, or MOV.`,
  };
}

function fileToDataUrl(file: File, onProgress?: (pct: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.min(45, Math.round((e.loaded / e.total) * 45)));
      }
    };
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads advertising image/video securely:
 * 1. Tries Supabase Storage (`ad-media` bucket) when an authenticated session is active.
 * 2. Falls back to the validated server endpoint (`/api/ads/upload`) with progress reporting.
 */
export async function uploadAdMediaFile(
  file: File,
  options: {
    userId?: string;
    mediaKind?: 'image' | 'video' | 'banner';
    onProgress?: (pct: number) => void;
  } = {}
): Promise<UploadedAdMediaResult> {
  const check = validateAdFileClient(file);
  if (!check.ok || !check.kind) {
    throw new Error(check.error || 'Invalid file.');
  }

  const finalKind: 'image' | 'video' | 'banner' =
    check.kind === 'video' ? 'video' : options.mediaKind === 'banner' ? 'banner' : 'image';

  options.onProgress?.(10);

  // Attempt Supabase Storage upload first when user is signed into Supabase Auth
  try {
    const client = getActiveSupabaseClient();
    const { data: sessionData } = await client.auth.getSession();
    const authUid = sessionData?.session?.user?.id;
    if (authUid) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);
      const storagePath = `${authUid}/${Date.now()}-${safeName}`;
      options.onProgress?.(35);
      const { error: uploadErr } = await client.storage.from('ad-media').upload(storagePath, file, {
        cacheControl: '3600',
        contentType: file.type,
        upsert: false,
      });
      if (!uploadErr) {
        options.onProgress?.(90);
        const { data: pubData } = client.storage.from('ad-media').getPublicUrl(storagePath);
        if (pubData?.publicUrl) {
          options.onProgress?.(100);
          return {
            mediaKind: finalKind,
            fileName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            storageProvider: 'supabase',
            storagePath,
            publicUrl: pubData.publicUrl,
          };
        }
      }
    }
  } catch {
    // Gracefully fall back to validated server storage endpoint below
  }

  // Validated server-side fallback (`/api/ads/upload`) using XHR for real upload progress
  const dataBase64 = await fileToDataUrl(file, options.onProgress);
  const payload = JSON.stringify({
    mimeType: file.type,
    fileName: file.name,
    mediaKind: finalKind,
    dataBase64,
  });

  const serverResult = await new Promise<UploadedAdMediaResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/ads/upload', true);
    xhr.setRequestHeader('Content-Type', 'application/json');

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && options.onProgress) {
        const pct = 45 + Math.round((e.loaded / e.total) * 50);
        options.onProgress(Math.min(95, pct));
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && parsed.success && parsed.media) {
          options.onProgress?.(100);
          resolve(parsed.media as UploadedAdMediaResult);
        } else {
          reject(new Error(parsed.error || 'Upload rejected by server.'));
        }
      } catch {
        reject(new Error('Unexpected server upload response.'));
      }
    };

    xhr.onerror = () => reject(new Error('Network error during file upload.'));
    xhr.send(payload);
  });

  return serverResult;
}
