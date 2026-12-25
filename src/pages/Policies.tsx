import React, { useState } from 'react';
import { ShieldCheck, FileText, CheckCircle2, ArrowRight, Lock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { WebsitePolicyDocument } from '../types';

export const Policies: React.FC = () => {
  const navigate = useNavigate();
  const { websitePolicies, acceptedPolicyVersions, acceptPolicies, user, addToast } = useStore();
  const [selectedKey, setSelectedKey] = useState<WebsitePolicyDocument['key']>(
    websitePolicies[0]?.key || 'general_terms'
  );
  const [accepting, setAccepting] = useState(false);

  const activePolicy = websitePolicies.find((p) => p.key === selectedKey) || websitePolicies[0];
  const allAccepted = websitePolicies.every(
    (p) => (acceptedPolicyVersions[p.key] || 0) >= p.version
  );

  const handleAcceptAll = async () => {
    setAccepting(true);
    await acceptPolicies(
      websitePolicies.map((p) => p.key),
      user.email
    );
    setAccepting(false);
    addToast('All Mega Store marketplace policies accepted.', 'success', 'Compliance Recorded');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 pb-24 lg:pb-12">
      <div className="bg-[#142B4A] text-white rounded-2xl p-6 sm:p-8 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-orange-300">
            <ShieldCheck className="w-4 h-4" />
            <span>Mega Store Trust & Legal Center</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Marketplace Policies & Buyer Protection
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Every buyer, seller, logistics rider, and service partner operates under transparent, administrator-reviewed policies designed to protect your orders and privacy.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={accepting}
            onClick={handleAcceptAll}
            className="px-4 py-2.5 rounded-xl bg-[#F47B20] hover:bg-orange-600 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{allAccepted ? 'All Policies Accepted' : accepting ? 'Saving...' : 'Accept All Policies'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/protection')}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>Protection Center</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 space-y-2">
          {websitePolicies.map((policy) => {
            const isAccepted = (acceptedPolicyVersions[policy.key] || 0) >= policy.version;
            const isSelected = activePolicy?.key === policy.key;
            return (
              <button
                key={policy.key}
                type="button"
                onClick={() => setSelectedKey(policy.key)}
                className={`w-full text-left p-4 rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-white border-[#142B4A] ring-1 ring-[#142B4A]'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#F47B20]' : 'text-slate-400'}`} />
                    <span className="text-sm font-bold text-slate-900 truncate">{policy.title}</span>
                  </div>
                  {isAccepted && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                </div>
                <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">{policy.summary}</p>
                <div className="mt-2 text-[11px] font-medium text-slate-400">
                  Version {policy.version} · {isAccepted ? 'Accepted' : 'Pending acceptance'}
                </div>
              </button>
            );
          })}
        </aside>

        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          {activePolicy && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <span className="text-xs font-semibold text-[#F47B20]">
                    Policy Document · Version {activePolicy.version}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-[#142B4A] mt-1">
                    {activePolicy.title}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Last updated {new Date(activePolicy.updatedAt).toLocaleDateString()}
                  </p>
                </div>

                {(acceptedPolicyVersions[activePolicy.key] || 0) >= activePolicy.version ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                    <CheckCircle2 className="w-4 h-4" />
                    Accepted (v{activePolicy.version})
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => acceptPolicies([activePolicy.key], user.email)}
                    className="px-4 py-2 rounded-lg bg-[#142B4A] hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                  >
                    Accept This Policy
                  </button>
                )}
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700 font-medium">
                {activePolicy.summary}
              </div>

              <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line space-y-3">
                {activePolicy.content}
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Acceptance records are securely stored for buyer and seller protection
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/checkout')}
                  className="font-bold text-[#F47B20] hover:underline"
                >
                  Return to Checkout
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
