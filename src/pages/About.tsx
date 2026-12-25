import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Truck,
  Store as StoreIcon,
  PhoneCall,
  Mail,
  MapPin,
  CheckCircle2,
  PackageCheck,
} from 'lucide-react';
import { useStore } from '../store';

export default function About() {
  const { cms, platformSettings } = useStore();
  const siteName = cms.branding.siteName || 'Mega Store';
  const supportEmail = cms.branding.supportEmail || platformSettings.admin_email || 'support@megastore.ng';
  const supportPhone = cms.branding.supportPhone || platformSettings.admin_whatsapp_number || '+234 800 634 2786';

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <div className="bg-[#142B4A] rounded-2xl p-6 sm:p-10 text-white space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F47B20]">
          <ShieldCheck className="w-4 h-4" />
          <span>About {siteName} &amp; Support Center</span>
        </div>
        <h1 className="font-heading text-2xl sm:text-4xl font-extrabold max-w-3xl">
          Nigeria&apos;s Multi-Vendor E-Commerce &amp; National Logistics Marketplace
        </h1>
        <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
          {cms.branding.footerAbout ||
            'Mega Store connects verified sellers, everyday shoppers, service professionals, and verified national logistics partners across all 36 states of Nigeria and the Federal Capital Territory (FCT Abuja).'}
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/explore"
            className="px-5 py-2.5 rounded-xl bg-[#F47B20] text-white text-xs font-bold min-h-[44px] inline-flex items-center"
          >
            Shop Marketplace
          </Link>
          <Link
            to="/logistics"
            className="px-5 py-2.5 rounded-xl bg-white text-[#142B4A] text-xs font-bold min-h-[44px] inline-flex items-center"
          >
            Explore National Logistics
          </Link>
          <Link
            to="/track"
            className="px-5 py-2.5 rounded-xl border border-white/25 text-white text-xs font-bold min-h-[44px] inline-flex items-center"
          >
            Track a Shipment
          </Link>
        </div>
      </div>

      {/* Core Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#142B4A] flex items-center justify-center">
            <StoreIcon className="w-5 h-5 text-[#F47B20]" />
          </div>
          <h2 className="font-heading text-base font-extrabold text-[#142B4A]">Verified Multi-Vendor Stores</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Shoppers buy free with transparent multi-seller carts, while Nigerian merchants register free and maintain a ₦500/month subscription to publish and sell.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#142B4A] flex items-center justify-center">
            <Truck className="w-5 h-5 text-[#F47B20]" />
          </div>
          <h2 className="font-heading text-base font-extrabold text-[#142B4A]">36-State &amp; FCT Logistics Network</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Book verified motorcycle dispatch riders, city courier vans, or interstate haulage partners with OTP handoff and Proof of Delivery verification.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2.5">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#142B4A] flex items-center justify-center">
            <PackageCheck className="w-5 h-5 text-[#F47B20]" />
          </div>
          <h2 className="font-heading text-base font-extrabold text-[#142B4A]">Protected Escrow &amp; POD</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Verified card/bank payments via Paystack or seller-authorized Pay on Delivery ensure buyer safety and transparent settlement for partners.
          </p>
        </div>
      </div>

      {/* Help & Support Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h2 className="font-heading text-lg font-extrabold text-[#142B4A]">Help &amp; Support Center</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Need assistance with a customer order, seller subscription, logistics quote, or shipment dispute? Reach our operations desk directly.
          </p>
          <div className="space-y-2 text-xs text-slate-700 pt-1">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#F47B20]" />
              <span className="font-semibold">{supportEmail}</span>
            </div>
            <div className="flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-[#F47B20]" />
              <span className="font-semibold">{supportPhone}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#F47B20]" />
              <span>{cms.branding.footerAddress || 'Lagos & Abuja Logistics Operations Centers, Nigeria'}</span>
            </div>
          </div>
        </div>

        <div className="bg-[#F3F5F8] rounded-xl p-5 space-y-2.5 text-xs">
          <div className="font-bold text-[#142B4A] uppercase tracking-wider text-[11px]">Quick Safety Checklist</div>
          {[
            'Always confirm your 6-digit Delivery OTP before releasing high-value POD parcels.',
            'Book logistics strictly through verified Mega Store partners for live 11-step tracking.',
            'Keep all payment receipts and booking references (LGS-BK-...) for fast resolution.',
          ].map((tip, i) => (
            <div key={i} className="flex items-start gap-2 text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{tip}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
