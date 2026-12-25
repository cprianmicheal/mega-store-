import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Mail, Phone, MapPin, Store } from 'lucide-react';
import { useStore } from '../store';

const DEFAULT_LOGO_URL = 'https://i.ibb.co/zVdrDn6n/Mega-Store-Shopping-Logo.png';

export function Footer() {
  const { cms, categories } = useStore();
  const branding = cms.branding;

  return (
    <footer
      className="text-slate-200 mt-12 border-t border-slate-800 pb-20 lg:pb-0"
      style={{ backgroundColor: 'var(--ms-footer-bg)' }}
    >
      <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {/* Brand Column */}
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <img
              src={branding.logoUrl || DEFAULT_LOGO_URL}
              alt={branding.siteName}
              className="h-9 w-auto object-contain bg-white rounded-md p-0.5"
            />
            <div>
              <span className="font-heading font-extrabold text-lg text-white block leading-none">
                {branding.siteName}
              </span>
              <span className="text-[11px] text-slate-300">{branding.tagline}</span>
            </div>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{branding.footerAbout}</p>
          <div className="flex items-center gap-2 text-xs text-emerald-300 font-medium pt-1">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Pay After Delivery &amp; Verified Protection</span>
          </div>
        </div>

        {/* Shop Categories */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Categories</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              <Link to="/explore" className="hover:text-white transition-colors">
                All Marketplace Products
              </Link>
            </li>
            {categories
              .filter((c) => c.is_active)
              .slice(0, 5)
              .map((c) => (
                <li key={c.id}>
                  <Link
                    to={`/explore?category=${encodeURIComponent(c.name)}`}
                    className="hover:text-white transition-colors"
                  >
                    {c.name}
                  </Link>
                </li>
              ))}
          </ul>
        </div>

        {/* Customer, Seller & Logistics Links */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Marketplace &amp; Logistics</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            <li>
              <Link to="/logistics" className="hover:text-white transition-colors">
                National Logistics &amp; Dispatch (36 States + FCT)
              </Link>
            </li>
            <li>
              <Link to="/track" className="hover:text-white transition-colors">
                Track Shipment Status
              </Link>
            </li>
            <li>
              <Link to="/sell" className="hover:text-white transition-colors flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-[#F47B20]" />
                <span>Register as a Seller (Free • ₦500/month)</span>
              </Link>
            </li>
            <li>
              <Link to="/services" className="hover:text-white transition-colors">
                Services Directory
              </Link>
            </li>
            <li>
              <Link to="/advertise" className="hover:text-white transition-colors font-semibold text-orange-200">
                Advertise With Mega Store
              </Link>
            </li>
            <li>
              <Link to="/jobs" className="hover:text-white transition-colors">
                Jobs &amp; Partner Opportunities
              </Link>
            </li>
            <li>
              <Link to="/register" className="hover:text-white transition-colors font-semibold text-orange-200">
                Create Free Account (Buyer / Seller / Partner)
              </Link>
            </li>
            <li>
              <Link to="/policies" className="hover:text-white transition-colors">
                Marketplace Policies &amp; Privacy
              </Link>
            </li>
            <li>
              <Link to="/protection" className="hover:text-white transition-colors">
                Protection &amp; Fraud Report Center
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-white transition-colors">
                About Mega Store
              </Link>
            </li>
          </ul>
        </div>

        {/* Support Info */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">Customer Support</h3>
          <div className="space-y-2.5 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#F47B20] shrink-0" />
              <span>{branding.supportEmail}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#F47B20] shrink-0" />
              <span>{branding.supportPhone}</span>
            </div>
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#F47B20] shrink-0 mt-0.5" />
              <span>{branding.footerAddress}</span>
            </div>
          </div>
          <div className="pt-2 flex flex-wrap gap-2">
            <Link
              to="/sell"
              className="inline-block px-3.5 py-2 rounded-lg text-xs font-bold text-white bg-[#F47B20] hover:opacity-95 transition-opacity"
            >
              Launch Store — ₦500/mo
            </Link>
            <Link
              to="/logistics/register"
              className="inline-block px-3.5 py-2 rounded-lg text-xs font-bold text-[#142B4A] bg-white hover:opacity-95 transition-opacity"
            >
              Register Logistics
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>
            &copy; {new Date().getFullYear()} {branding.footerCopyright}
          </span>
          <span>Strict Pay After Delivery (Cash on Delivery)</span>
        </div>
      </div>
    </footer>
  );
}
