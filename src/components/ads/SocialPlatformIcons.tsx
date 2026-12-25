import React from 'react';
import type { AdCampaignStatus, AdPlatform, AdPromotionType } from '../../types';

export const AD_PLATFORM_META: Record<
  AdPlatform,
  { label: string; shortLabel: string; description: string; accentClass: string }
> = {
  facebook: {
    label: 'Facebook Ads',
    shortLabel: 'Facebook',
    description: 'Feed, Marketplace & video campaigns reaching buyers across Nigeria.',
    accentClass: 'text-[#1877F2]',
  },
  instagram: {
    label: 'Instagram Ads',
    shortLabel: 'Instagram',
    description: 'Reels, Stories & carousel showcases built for product discovery.',
    accentClass: 'text-[#E1306C]',
  },
  tiktok: {
    label: 'TikTok Ads',
    shortLabel: 'TikTok',
    description: 'Short-form vertical video promotions tailored for high engagement.',
    accentClass: 'text-[#0F172A]',
  },
  whatsapp: {
    label: 'WhatsApp Advertising',
    shortLabel: 'WhatsApp',
    description: 'Click-to-WhatsApp inquiry funnels turning viewers into direct chats.',
    accentClass: 'text-[#16A34A]',
  },
  multi_platform: {
    label: 'Multi-Platform Advertising',
    shortLabel: 'Multi-Platform',
    description: 'Coordinated campaigns managed simultaneously across Facebook, Instagram, TikTok & WhatsApp.',
    accentClass: 'text-[#F47B20]',
  },
};

export const AD_PROMOTION_TYPE_LABELS: Record<AdPromotionType, string> = {
  mega_store_product: 'A product listed on Mega Store',
  external_product_link: 'My own external product link',
  business_website: 'My business website',
  whatsapp_link: 'My WhatsApp number or Business link',
  social_media_page: 'My social media page',
  service_promotion: 'A service or business promotion',
};

export const AD_STATUS_META: Record<
  AdCampaignStatus,
  { label: string; textClass: string; stepIndex: number }
> = {
  new_booking: { label: 'New Booking', textClass: 'text-[#142B4A]', stepIndex: 1 },
  under_review: { label: 'Under Review', textClass: 'text-amber-700', stepIndex: 2 },
  awaiting_customer_approval: { label: 'Awaiting Customer Approval', textClass: 'text-amber-700', stepIndex: 3 },
  awaiting_payment: { label: 'Awaiting Payment', textClass: 'text-[#C2590A]', stepIndex: 4 },
  approved: { label: 'Approved', textClass: 'text-emerald-700', stepIndex: 5 },
  ready_to_launch: { label: 'Ready to Launch', textClass: 'text-[#142B4A]', stepIndex: 5 },
  campaign_running: { label: 'Campaign Running', textClass: 'text-emerald-700', stepIndex: 6 },
  paused: { label: 'Paused', textClass: 'text-amber-700', stepIndex: 6 },
  completed: { label: 'Completed', textClass: 'text-slate-700', stepIndex: 7 },
  rejected: { label: 'Rejected', textClass: 'text-rose-700', stepIndex: 0 },
};

export const AD_ALL_STATUSES: AdCampaignStatus[] = [
  'new_booking',
  'under_review',
  'awaiting_customer_approval',
  'awaiting_payment',
  'approved',
  'ready_to_launch',
  'campaign_running',
  'paused',
  'completed',
  'rejected',
];

export const AD_OBJECTIVES = [
  'Direct Product Sales',
  'WhatsApp Inquiries & Messages',
  'Brand Awareness & Reach',
  'Website Traffic & Link Visits',
  'Lead Generation',
  'Social Media Page Growth',
  'Store Launch Promotion',
];

export function FacebookIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94Z" />
    </svg>
  );
}

export function InstagramIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TikTokIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1Z" />
    </svg>
  );
}

export function WhatsAppIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.46 0 .09 5.37.09 11.97c0 2.11.55 4.17 1.6 5.99L0 24l6.22-1.63a11.93 11.93 0 0 0 5.84 1.49h.01c6.6 0 11.97-5.37 11.97-11.97 0-3.2-1.25-6.2-3.52-8.41ZM12.07 21.8h-.01a9.9 9.9 0 0 1-5.05-1.39l-.36-.21-3.69.97.99-3.6-.24-.37a9.89 9.89 0 0 1-1.52-5.23c0-5.46 4.44-9.9 9.9-9.9 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.46-4.44 9.83-9.92 9.83Zm5.43-7.43c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.65-2.04-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

export function PlatformIcon({
  platform,
  className = 'w-4 h-4',
}: {
  platform: AdPlatform;
  className?: string;
}) {
  switch (platform) {
    case 'facebook':
      return <FacebookIcon className={`${className} text-[#1877F2]`} />;
    case 'instagram':
      return <InstagramIcon className={`${className} text-[#E1306C]`} />;
    case 'tiktok':
      return <TikTokIcon className={`${className} text-[#0F172A]`} />;
    case 'whatsapp':
      return <WhatsAppIcon className={`${className} text-[#16A34A]`} />;
    default:
      return (
        <span className="inline-flex items-center gap-0.5 text-[#F47B20] font-bold text-xs" aria-hidden="true">
          +4
        </span>
      );
  }
}

export function formatNgnFee(amount: number, fallback = 'Set on quotation'): string {
  if (!Number.isFinite(amount) || amount <= 0) return fallback;
  return `₦${Math.round(amount).toLocaleString()}`;
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CampaignProgressStepper({ status }: { status: AdCampaignStatus }) {
  const steps = [
    'Submitted',
    'Review',
    'Quotation',
    'Payment',
    'Approved',
    'Running',
    'Completed',
  ];

  if (status === 'rejected') {
    return (
      <div className="text-xs font-semibold text-rose-700 py-2 border-y border-rose-200 bg-rose-50/50 px-3 rounded-lg">
        Submission rejected — review administrator notes below before submitting a new campaign.
      </div>
    );
  }

  const currentIdx = AD_STATUS_META[status]?.stepIndex ?? 1;

  return (
    <div className="w-full overflow-x-auto">
      <div className="flex items-center justify-between gap-2 min-w-[520px] py-2">
        {steps.map((label, idx) => {
          const stepNum = idx + 1;
          const isComplete = stepNum < currentIdx || status === 'completed';
          const isCurrent = stepNum === currentIdx && status !== 'completed';
          return (
            <div key={label} className="flex-1 flex flex-col items-start gap-1.5">
              <div className="w-full flex items-center gap-1.5">
                <div
                  className={`h-1.5 w-full rounded-full transition-colors ${
                    isComplete
                      ? 'bg-emerald-600'
                      : isCurrent
                      ? 'bg-[#F47B20]'
                      : 'bg-slate-200'
                  }`}
                />
              </div>
              <span
                className={`text-[11px] whitespace-nowrap ${
                  isComplete
                    ? 'font-semibold text-emerald-700'
                    : isCurrent
                    ? 'font-bold text-[#142B4A]'
                    : 'text-slate-400'
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
