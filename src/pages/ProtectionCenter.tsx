import React, { useEffect, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Upload,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  Lock,
  FileText,
} from 'lucide-react';
import { useSearchParams, Link } from 'react-router-dom';
import { useStore } from '../store';
import { FraudReport } from '../types';

export const ProtectionCenter: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { submitFraudReport, uploadMarketplaceMedia, fraudReports, addToast } = useStore();

  const initialType = (searchParams.get('type') as FraudReport['reportType']) || 'seller';
  const initialTarget = searchParams.get('target') || '';
  const initialTargetId = searchParams.get('targetId') || '';

  const [reportType, setReportType] = useState<FraudReport['reportType']>(
    ['seller', 'buyer', 'product', 'payment', 'delivery'].includes(initialType) ? initialType : 'seller'
  );
  const [targetName, setTargetName] = useState(initialTarget);
  const [reason, setReason] = useState('Suspicious activity or misrepresentation');
  const [description, setDescription] = useState('');
  const [evidenceUrls, setEvidenceUrls] = useState<string[]>([]);
  const [uploadingEvidence, setUploadingEvidence] = useState(false);

  const [challenge, setChallenge] = useState<{ question: string; challengeToken: string } | null>(null);
  const [challengeAnswer, setChallengeAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const loadChallenge = async () => {
    try {
      const resp = await fetch('/api/security/challenge');
      const data = await resp.json();
      if (data?.success) {
        setChallenge({ question: data.question, challengeToken: data.challengeToken });
        setChallengeAnswer('');
      }
    } catch {
      // Ignore offline
    }
  };

  useEffect(() => {
    loadChallenge();
  }, []);

  const handleEvidenceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingEvidence(true);
    const res = await uploadMarketplaceMedia(file);
    setUploadingEvidence(false);
    if (res.success && res.url) {
      setEvidenceUrls((prev) => [...prev, res.url!].slice(0, 5));
      addToast('Evidence screenshot attached.', 'success');
    } else {
      addToast(res.error || 'Could not upload screenshot.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetName.trim() || !description.trim()) {
      addToast('Please specify who/what you are reporting and provide clear details.', 'warning');
      return;
    }
    if (challenge && !challengeAnswer.trim()) {
      addToast('Please complete the human verification question.', 'warning');
      return;
    }
    setSubmitting(true);
    const res = await submitFraudReport({
      reportType,
      targetType: reportType,
      targetId: initialTargetId || undefined,
      targetName: targetName.trim(),
      reason: reason.trim(),
      description: description.trim(),
      evidenceUrls,
      challengeToken: challenge?.challengeToken,
      challengeAnswer,
    });
    setSubmitting(false);

    if (res.success && res.report) {
      setSubmittedId(res.report.id);
      setTargetName('');
      setDescription('');
      setEvidenceUrls([]);
      loadChallenge();
    } else {
      addToast(res.error || 'Unable to submit report.', 'error');
      loadChallenge();
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 pb-24 lg:pb-12 space-y-6">
      <div className="bg-[#142B4A] text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-orange-300">
            <ShieldCheck className="w-4 h-4" />
            <span>Mega Store Cybersecurity & Anti-Fraud Unit</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Customer Protection & Fraud Reporting Center
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Report suspicious sellers, fake listings, demands for upfront payment outside Pay After Delivery, or delivery disputes. Every report is escalated immediately to Mega Store Super Admin for review.
          </p>
        </div>

        <Link
          to="/policies"
          className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-2 shrink-0 self-start md:self-center"
        >
          <FileText className="w-4 h-4" />
          <span>Read Protection Policies</span>
        </Link>
      </div>

      {/* Three customer safety guarantees */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <Lock className="w-5 h-5 text-[#F47B20] mb-2" />
          <h2 className="text-sm font-bold text-[#142B4A]">Zero Upfront Payment</h2>
          <p className="text-xs text-slate-600 mt-1">
            Mega Store operates strictly on Pay After Delivery. Report any seller demanding advance transfer before arrival.
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <ShieldCheck className="w-5 h-5 text-emerald-600 mb-2" />
          <h2 className="text-sm font-bold text-[#142B4A]">Verified Seller Reviews</h2>
          <p className="text-xs text-slate-600 mt-1">
            Only sellers and dispatch partners reviewed by Super Admin receive Verified badges. Unverified accounts display Verification Pending.
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <AlertTriangle className="w-5 h-5 text-amber-600 mb-2" />
          <h2 className="text-sm font-bold text-[#142B4A]">Human Admin Oversight</h2>
          <p className="text-xs text-slate-600 mt-1">
            Automated security flags suspicious patterns for human investigation—customers are never unfairly locked without review.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <ShieldAlert className="w-5 h-5 text-[#F47B20]" />
            <h2 className="text-base font-extrabold text-[#142B4A]">Submit a Fraud or Safety Report</h2>
          </div>

          {submittedId && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold">Report Recorded (Reference: {submittedId})</p>
                <p className="mt-0.5 text-emerald-800">
                  Our security review team has flagged this report inside the Super Admin Cybersecurity Console.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Report Category</label>
              <select
                value={reportType}
                onChange={(e) => setReportType(e.target.value as FraudReport['reportType'])}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs bg-white focus:border-[#142B4A] outline-none"
              >
                <option value="seller">Suspicious Seller / Store</option>
                <option value="product">Fake or Misleading Product</option>
                <option value="payment">Upfront Payment / Phishing Scam</option>
                <option value="delivery">Logistics / Delivery Issue</option>
                <option value="buyer">Suspicious Buyer / Fake Order</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Primary Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs bg-white focus:border-[#142B4A] outline-none"
              >
                <option value="Asked for upfront payment before delivery">Asked for upfront payment before delivery</option>
                <option value="Counterfeit or mismatched item">Counterfeit or mismatched item</option>
                <option value="Suspicious activity or misrepresentation">Suspicious activity or misrepresentation</option>
                <option value="Harassment or impersonation">Harassment or impersonation</option>
                <option value="Damaged parcel or missing delivery">Damaged parcel or missing delivery</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Store, Product, Order Code, or Person Involved *
            </label>
            <input
              type="text"
              value={targetName}
              onChange={(e) => setTargetName(e.target.value)}
              placeholder="e.g. Store name, product title, or MGS-XXXXXX"
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Detailed Incident Description *
            </label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, dates, messages received, and any order numbers..."
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-xs focus:border-[#142B4A] outline-none"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Supporting Evidence Screenshots (Optional, up to 5)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingEvidence ? 'Uploading...' : 'Attach Image'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleEvidenceUpload}
                  disabled={uploadingEvidence}
                  className="hidden"
                />
              </label>
              {evidenceUrls.length > 0 && (
                <span className="text-xs text-emerald-700 font-medium">
                  {evidenceUrls.length} screenshot(s) attached
                </span>
              )}
            </div>
          </div>

          {challenge && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#142B4A]">{challenge.question}</span>
                <button
                  type="button"
                  onClick={loadChallenge}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  New Check
                </button>
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={challengeAnswer}
                onChange={(e) => setChallengeAnswer(e.target.value)}
                placeholder="Enter answer to verify you are human"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:border-[#142B4A] outline-none"
                required
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#F47B20] hover:bg-orange-600 disabled:opacity-50 text-white text-xs sm:text-sm font-bold transition-colors"
          >
            {submitting ? 'Submitting Security Report...' : 'Submit Fraud / Protection Report'}
          </button>
        </form>

        <aside className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[#142B4A]">Your Submitted Reports</h3>
            {fraudReports.length === 0 ? (
              <p className="text-xs text-slate-500 leading-relaxed">
                No fraud reports filed in this session yet. Any report submitted here is logged with an investigation status for full transparency.
              </p>
            ) : (
              <div className="space-y-2.5">
                {fraudReports.slice(0, 6).map((r) => (
                  <div key={r.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50/70">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate">{r.targetName}</span>
                      <span className="text-[11px] font-semibold uppercase text-[#F47B20]">{r.status}</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-1">{r.reason}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      {new Date(r.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
