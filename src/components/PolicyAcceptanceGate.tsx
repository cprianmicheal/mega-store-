import React, { useMemo, useRef, useState } from 'react';
import { ShieldCheck, CheckCircle2, FileText, ChevronRight, X, Lock } from 'lucide-react';
import { useStore } from '../store';
import { WebsitePolicyDocument } from '../types';

interface PolicyAcceptanceGateProps {
  policyKeys?: WebsitePolicyDocument['key'][];
  userEmail?: string;
  title?: string;
  compact?: boolean;
  onAccepted?: () => void;
}

export const PolicyAcceptanceGate: React.FC<PolicyAcceptanceGateProps> = ({
  policyKeys,
  userEmail,
  title = 'Mandatory Website Policy Acceptance',
  compact = false,
  onAccepted,
}) => {
  const { websitePolicies, acceptedPolicyVersions, acceptPolicies, hasAcceptedRequiredPolicies, addToast } = useStore();

  const targetPolicies = useMemo(() => {
    if (policyKeys && policyKeys.length > 0) {
      return websitePolicies.filter((p) => policyKeys.includes(p.key));
    }
    return websitePolicies.filter((p) => p.requireReacceptance);
  }, [websitePolicies, policyKeys]);

  const targetKeys = useMemo(() => targetPolicies.map((p) => p.key), [targetPolicies]);
  const alreadyAccepted = hasAcceptedRequiredPolicies(targetKeys);

  const [readKeys, setReadKeys] = useState<Record<string, boolean>>({});
  const [checkedConsent, setCheckedConsent] = useState(alreadyAccepted);
  const [activeDoc, setActiveDoc] = useState<WebsitePolicyDocument | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const markDocRead = (key: string) => {
    setReadKeys((prev) => ({ ...prev, [key]: true }));
  };

  const handleScrollPolicy = () => {
    const el = scrollRef.current;
    if (!el || !activeDoc) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) {
      markDocRead(activeDoc.key);
    }
  };

  const handleAccept = async () => {
    if (!checkedConsent) {
      addToast('Please confirm you have read and accept the policies before continuing.', 'warning');
      return;
    }
    setSubmitting(true);
    await acceptPolicies(targetKeys, userEmail);
    setSubmitting(false);
    addToast('Marketplace policies accepted and securely recorded.', 'success');
    onAccepted?.();
  };

  if (alreadyAccepted && compact) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-900">
        <div className="flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <div>
            <span className="font-semibold">All required Mega Store policies accepted</span>
            <span className="text-emerald-700 ml-1.5">
              ({targetPolicies.map((p) => `v${p.version}`).slice(0, 1).join('')})
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveDoc(targetPolicies[0] || null)}
          className="text-xs font-semibold text-emerald-700 hover:underline shrink-0"
        >
          Review
        </button>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-4 py-3.5 bg-[#142B4A] text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <ShieldCheck className="w-5 h-5 text-[#F47B20] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold truncate">{title}</h3>
            <p className="text-xs text-slate-300 truncate">
              Review and accept current policies to proceed securely
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-orange-200 shrink-0">
          {targetPolicies.length} Required
        </span>
      </div>

      <div className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {targetPolicies.map((doc) => {
            const isVersionAccepted = (acceptedPolicyVersions[doc.key] || 0) >= doc.version;
            const isOpened = readKeys[doc.key] || isVersionAccepted;
            return (
              <button
                key={doc.key}
                type="button"
                onClick={() => {
                  setActiveDoc(doc);
                  markDocRead(doc.key);
                }}
                className={`text-left p-3 rounded-lg border transition-colors flex items-start justify-between gap-2 ${
                  isOpened
                    ? 'border-emerald-200 bg-emerald-50/40 hover:bg-emerald-50'
                    : 'border-slate-200 bg-slate-50/70 hover:border-[#F47B20]'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#142B4A] shrink-0" />
                    <span className="text-xs font-bold text-slate-900 truncate">{doc.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{doc.summary}</p>
                  <span className="inline-block mt-1.5 text-[11px] font-medium text-slate-500">
                    Version {doc.version} · {isOpened ? 'Read' : 'Tap to read'}
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              </button>
            );
          })}
        </div>

        <label className="flex items-start gap-2.5 pt-2 border-t border-slate-100 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={checkedConsent}
            onChange={(e) => setCheckedConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#F47B20] focus:ring-[#F47B20]"
          />
          <span className="text-xs text-slate-700 leading-relaxed">
            I confirm that I have reviewed and accept the applicable Mega Store Terms & Conditions, Privacy Policy, Buyer/Seller/Logistics Rules, and Refund Policy.
          </span>
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <Lock className="w-3.5 h-3.5 text-slate-400" />
            Acceptance timestamp stored in Supabase compliance log
          </span>
          <button
            type="button"
            disabled={submitting || !checkedConsent}
            onClick={handleAccept}
            className="px-4 py-2 rounded-lg bg-[#F47B20] hover:bg-orange-600 disabled:opacity-50 text-white text-xs font-bold transition-colors"
          >
            {submitting ? 'Recording...' : alreadyAccepted ? 'Policy Accepted' : 'Accept and Continue'}
          </button>
        </div>
      </div>

      {/* Modal Reader for Scroll-to-Read */}
      {activeDoc && (
        <div
          className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setActiveDoc(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
              <div className="min-w-0">
                <h4 className="text-sm font-extrabold text-[#142B4A] truncate">{activeDoc.title}</h4>
                <p className="text-xs text-slate-500">Version {activeDoc.version} · Updated {new Date(activeDoc.updatedAt).toLocaleDateString()}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
                aria-label="Close policy reader"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              ref={scrollRef}
              onScroll={handleScrollPolicy}
              className="p-5 overflow-y-auto text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line space-y-3"
            >
              <p className="font-semibold text-slate-900">{activeDoc.summary}</p>
              <hr className="border-slate-200" />
              <div>{activeDoc.content}</div>
            </div>
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {readKeys[activeDoc.key] ? 'Document reviewed' : 'Scroll to finish reading'}
              </span>
              <button
                type="button"
                onClick={() => {
                  markDocRead(activeDoc.key);
                  setActiveDoc(null);
                }}
                className="px-4 py-2 rounded-lg bg-[#142B4A] hover:bg-slate-800 text-white text-xs font-bold"
              >
                Done Reading
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
