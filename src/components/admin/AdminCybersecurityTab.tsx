import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Download,
  RefreshCw,
  FileCheck2,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { useStore } from '../../store';
import { supabase } from '../../lib/supabase';
import { FraudAlert, FraudReport, PolicyAcceptanceRecord, VerificationRequest } from '../../types';

interface AdminCybersecurityTabProps {
  adminToken: string | null;
}

export const AdminCybersecurityTab: React.FC<AdminCybersecurityTabProps> = ({ adminToken }) => {
  const { applyStoreVerificationDecision, verifyLogisticsProvider, addToast } = useStore();

  const [subTab, setSubTab] = useState<'verifications' | 'alerts' | 'reports' | 'compliance'>('verifications');
  const [loading, setLoading] = useState(false);

  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [reports, setReports] = useState<FraudReport[]>([]);
  const [verifications, setVerifications] = useState<VerificationRequest[]>([]);
  const [acceptances, setAcceptances] = useState<PolicyAcceptanceRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; actorId: string; action: string; details: string; createdAt: string }>>([]);

  // Password re-verification modal for high-impact account suspension
  const [suspendAlertId, setSuspendAlertId] = useState<string | null>(null);
  const [suspendPassword, setSuspendPassword] = useState('');

  const loadData = useCallback(async () => {
    if (!adminToken) return;
    setLoading(true);
    try {
      const resp = await fetch('/api/admin/cybersecurity', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setAlerts(data.fraudAlerts || []);
        setReports(data.fraudReports || []);
        setVerifications(data.verificationRequests || []);
        setAcceptances(data.policyAcceptances || []);
        setAuditLogs(data.auditLogs || []);
      }
    } catch {
      // Offline fallback
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVerificationDecision = async (reqItem: VerificationRequest, decision: 'approved' | 'rejected') => {
    if (!adminToken) return;
    try {
      const resp = await fetch(`/api/admin/cybersecurity/verifications/${encodeURIComponent(reqItem.id)}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ decision }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        addToast(data.error || 'Could not update verification.', 'error');
        return;
      }

      setVerifications((prev) => prev.map((v) => (v.id === reqItem.id ? data.verification : v)));

      if (reqItem.entityType === 'seller') {
        applyStoreVerificationDecision(reqItem.entityId, decision === 'approved' ? 'verified' : 'rejected');
        try {
          await supabase
            .from('stores')
            .update({ is_verified: decision === 'approved', verification_status: decision === 'approved' ? 'verified' : 'rejected' })
            .eq('id', reqItem.entityId);
        } catch {
          // Safe background mirror
        }
      } else if (reqItem.entityType === 'logistics_provider') {
        verifyLogisticsProvider(reqItem.entityId, decision === 'approved' ? 'verified' : 'rejected');
      }

      try {
        await supabase
          .from('verification_requests')
          .update({ status: decision, reviewed_at: new Date().toISOString() })
          .eq('id', reqItem.id);
      } catch {
        // Safe mirror
      }

      addToast(`${reqItem.businessName} verification ${decision}.`, decision === 'approved' ? 'success' : 'info');
    } catch {
      addToast('Network error updating verification status.', 'error');
    }
  };

  const handleAlertDecision = async (
    alertId: string,
    decision: 'reviewed' | 'restricted' | 'suspended' | 'resolved',
    adminPassword?: string
  ) => {
    if (!adminToken) return;
    try {
      const resp = await fetch(`/api/admin/cybersecurity/alerts/${encodeURIComponent(alertId)}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ decision, adminPassword }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        addToast(data.error || 'Could not process decision.', 'error');
        return;
      }
      setAlerts((prev) => prev.map((a) => (a.id === alertId ? data.alert : a)));
      setSuspendAlertId(null);
      setSuspendPassword('');
      addToast(`Security alert updated to "${decision}".`, 'success');
    } catch {
      addToast('Server unreachable.', 'error');
    }
  };

  const handleReportStatus = async (reportId: string, status: FraudReport['status']) => {
    if (!adminToken) return;
    try {
      const resp = await fetch(`/api/admin/cybersecurity/reports/${encodeURIComponent(reportId)}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        setReports((prev) => prev.map((r) => (r.id === reportId ? data.report : r)));
        addToast(`Fraud report marked ${status}.`, 'success');
      }
    } catch {
      addToast('Could not update report status.', 'error');
    }
  };

  const handleExportBackup = async () => {
    if (!adminToken) return;
    try {
      const resp = await fetch('/api/admin/cybersecurity/backup-export', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        addToast('Failed generating backup snapshot.', 'error');
        return;
      }
      const blob = new Blob([JSON.stringify(data.backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `megastore-security-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('Encrypted-safe configuration and audit backup exported.', 'success');
    } catch {
      addToast('Export failed.', 'error');
    }
  };

  const riskBadgeColor = (level: FraudAlert['riskLevel']) => {
    if (level === 'Critical Risk') return 'bg-rose-100 text-rose-800 border-rose-200';
    if (level === 'High Risk') return 'bg-orange-100 text-orange-800 border-orange-200';
    if (level === 'Medium Risk') return 'bg-amber-100 text-amber-800 border-amber-200';
    return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  };

  return (
    <div className="space-y-5 text-xs">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#142B4A]">
            Cybersecurity, Verification & Fraud Monitoring
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Review verification applications, inspect risk-scored alerts, investigate customer fraud reports, and export compliance snapshots.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className="px-3.5 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExportBackup}
            className="px-3.5 py-2 rounded-xl bg-[#142B4A] hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Backup JSON</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-slate-500 font-semibold">Pending Verifications</div>
          <div className="text-2xl font-extrabold text-[#142B4A] mt-1 tabular-nums">
            {verifications.filter((v) => v.status === 'pending').length}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-slate-500 font-semibold">Flagged Security Alerts</div>
          <div className="text-2xl font-extrabold text-[#F47B20] mt-1 tabular-nums">
            {alerts.filter((a) => a.status === 'flagged').length}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-slate-500 font-semibold">Open Fraud Reports</div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1 tabular-nums">
            {reports.filter((r) => r.status === 'open' || r.status === 'investigating').length}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-slate-500 font-semibold">Recorded Policy Consents</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            {acceptances.length}
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'verifications' as const, label: 'Verification Queue', Icon: ShieldCheck },
          { id: 'alerts' as const, label: 'Risk Alerts', Icon: AlertTriangle },
          { id: 'reports' as const, label: 'Customer Fraud Reports', Icon: ShieldAlert },
          { id: 'compliance' as const, label: 'Policy Consents & Audit Log', Icon: FileCheck2 },
        ].map((tab) => {
          const Icon = tab.Icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                subTab === tab.id
                  ? 'bg-[#142B4A] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. VERIFICATION QUEUE */}
      {subTab === 'verifications' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {verifications.length === 0 ? (
            <p className="text-slate-500 py-4">
              No pending verification requests. New sellers, logistics providers, and service providers appear here once they submit ID/CAC documentation.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {verifications.map((reqItem) => (
                <div key={reqItem.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-[#142B4A]">{reqItem.businessName}</span>
                      <span className="text-[11px] font-semibold uppercase text-[#F47B20]">
                        {reqItem.entityType.replace('_', ' ')}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          reqItem.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : reqItem.status === 'rejected'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {reqItem.status}
                      </span>
                    </div>
                    <div className="text-slate-600 mt-1">
                      Applicant: {reqItem.applicantName} ({reqItem.applicantEmail}) · {reqItem.docType}:{' '}
                      <strong className="font-mono">{reqItem.docNumber}</strong>
                    </div>
                  </div>

                  {reqItem.status === 'pending' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleVerificationDecision(reqItem, 'approved')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve Badge</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVerificationDecision(reqItem, 'rejected')}
                        className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2. RISK ALERTS */}
      {subTab === 'alerts' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {alerts.length === 0 ? (
            <p className="text-slate-500 py-4">No suspicious risk alerts recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {alerts.map((al) => (
                <div key={al.id} className="py-3.5 flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded border text-[10px] font-extrabold ${riskBadgeColor(al.riskLevel)}`}>
                        {al.riskLevel} ({al.score}/100)
                      </span>
                      <span className="font-bold text-slate-900">{al.eventType}</span>
                      <span className="text-[11px] font-semibold uppercase text-slate-500">· {al.status}</span>
                    </div>
                    <p className="text-slate-700">{al.summary}</p>
                    <p className="text-[11px] text-slate-400">
                      {al.userEmail || 'Visitor'} · {new Date(al.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAlertDecision(al.id, 'reviewed')}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold hover:bg-slate-50 cursor-pointer"
                    >
                      Mark Reviewed
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAlertDecision(al.id, 'restricted')}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer"
                    >
                      Restrict
                    </button>
                    <button
                      type="button"
                      onClick={() => setSuspendAlertId(al.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                    >
                      Suspend
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAlertDecision(al.id, 'resolved')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {suspendAlertId && (
            <div className="fixed inset-0 z-[95] bg-slate-950/60 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl border border-slate-200 max-w-sm w-full p-5 space-y-4">
                <div className="flex items-center gap-2 text-rose-700 font-extrabold text-sm">
                  <Lock className="w-4 h-4" />
                  <span>Re-Verify Super Admin Password</span>
                </div>
                <p className="text-xs text-slate-600">
                  Suspending an account is a high-impact enforcement action. Enter your Super Admin password to authorize.
                </p>
                <input
                  type="password"
                  value={suspendPassword}
                  onChange={(e) => setSuspendPassword(e.target.value)}
                  placeholder="Enter Super Admin password"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSuspendAlertId(null);
                      setSuspendPassword('');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAlertDecision(suspendAlertId, 'suspended', suspendPassword)}
                    className="px-4 py-1.5 rounded-lg bg-rose-600 text-white font-bold"
                  >
                    Confirm Suspension
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. CUSTOMER FRAUD REPORTS */}
      {subTab === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          {reports.length === 0 ? (
            <p className="text-slate-500 py-4">No fraud reports filed by users yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {reports.map((rep) => (
                <div key={rep.id} className="py-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-extrabold text-sm text-[#142B4A]">{rep.targetName}</span>
                      <span className="ml-2 text-[11px] font-bold uppercase text-[#F47B20]">{rep.reportType}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['investigating', 'resolved', 'dismissed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleReportStatus(rep.id, st)}
                          className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${
                            rep.status === st
                              ? 'bg-[#142B4A] text-white'
                              : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="font-semibold text-slate-800">{rep.reason}</p>
                  <p className="text-slate-600">{rep.description}</p>
                  {rep.evidenceUrls?.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {rep.evidenceUrls.map((url, idx) => (
                        <a
                          key={idx}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-bold text-[#142B4A] underline"
                        >
                          Evidence #{idx + 1}
                        </a>
                      ))}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-400">
                    Reported by {rep.reporterName} ({rep.reporterEmail}) · {new Date(rep.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. POLICY CONSENTS & AUDIT LOGS */}
      {subTab === 'compliance' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[#142B4A]">Recent Policy Acceptance Records</h3>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {acceptances.length === 0 ? (
                <p className="text-slate-500 py-4">No acceptance records captured yet.</p>
              ) : (
                acceptances.map((acc) => (
                  <div key={acc.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">{acc.userEmail || acc.sessionId || 'Guest'}</div>
                      <div className="text-[11px] text-slate-500">
                        {acc.policyKey} · v{acc.policyVersion}
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      {new Date(acc.acceptedAt).toLocaleDateString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[#142B4A]">Security & Admin Audit Trail</h3>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {auditLogs.map((log) => (
                <div key={log.id} className="py-2">
                  <div className="flex justify-between font-bold text-slate-800">
                    <span>{log.action}</span>
                    <span className="text-slate-400 font-normal">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="text-slate-600">{log.details}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
