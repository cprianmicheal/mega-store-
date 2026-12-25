import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../store';
import { formatCurrency } from '../../lib/utils';

interface AdminFinanceGatewaysProps {
  adminToken: string;
  section: 'gateways' | 'banks' | 'pricing';
}

interface AdminGatewayItem {
  provider: 'paystack' | 'monnify' | 'bank_transfer';
  displayName: string;
  isActive: boolean;
  isDefault: boolean;
  publicKey: string;
  contractCode?: string;
  webhookUrl: string;
  publicInstructions?: { instructionsText?: string; bankLabel?: string };
  testStatus: string;
  testMessage?: string;
  serverSecretConfigured: boolean;
  serverSecretPreview: string;
}

interface SettlementBankItem {
  id: string;
  bankName: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  isPrimary: boolean;
  verificationStatus: 'unverified' | 'verified' | 'failed';
  verifiedAt?: string;
  notes?: string;
  addedAt: string;
}

interface SettlementLedgerItem {
  id: string;
  bankLabel: string;
  reference: string;
  amountNgn: number;
  sourceType: string;
  status: string;
  createdAt: string;
}

export function AdminFinanceGateways({ adminToken, section }: AdminFinanceGatewaysProps) {
  const { currency, addToast, loadPublicGateways, syncRevenueSettings, updatePlatformSettings } = useStore();

  const [gateways, setGateways] = useState<AdminGatewayItem[]>([]);
  const [bankAccounts, setBankAccounts] = useState<SettlementBankItem[]>([]);
  const [settlementHistory, setSettlementHistory] = useState<SettlementLedgerItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Add bank form
  const [newBankName, setNewBankName] = useState('');
  const [newBankCode, setNewBankCode] = useState('');
  const [newAccountNumber, setNewAccountNumber] = useState('');
  const [newAccountName, setNewAccountName] = useState('');
  const [newSetPrimary, setNewSetPrimary] = useState(false);
  const [pendingPrimarySwitchId, setPendingPrimarySwitchId] = useState<string | null>(null);

  // Pricing settings
  const [subscriptionPriceNgn, setSubscriptionPriceNgn] = useState(500);
  const [commissionEnabled, setCommissionEnabled] = useState(false);
  const [commissionPercent, setCommissionPercent] = useState(0);
  const [autoApproveSellers, setAutoApproveSellers] = useState(true);
  const [autoApproveProducts, setAutoApproveProducts] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [gwResp, bankResp, revResp] = await Promise.all([
        fetch('/api/admin/gateways', { headers: { Authorization: `Bearer ${adminToken}` } }),
        fetch('/api/admin/bank-accounts', { headers: { Authorization: `Bearer ${adminToken}` } }),
        fetch('/api/admin/revenue-settings', { headers: { Authorization: `Bearer ${adminToken}` } }),
      ]);
      const gwData = await gwResp.json();
      const bankData = await bankResp.json();
      const revData = await revResp.json();
      if (gwData.success) setGateways(gwData.gateways || []);
      if (bankData.success) {
        setBankAccounts(bankData.bankAccounts || []);
        setSettlementHistory(bankData.settlementHistory || []);
      }
      if (revData.success && revData.settings) {
        setSubscriptionPriceNgn(revData.settings.subscriptionPriceNgn);
        setCommissionEnabled(revData.settings.commissionEnabled);
        setCommissionPercent(revData.settings.commissionPercent);
        setAutoApproveSellers(revData.settings.autoApproveSellers);
        setAutoApproveProducts(revData.settings.autoApproveProducts);
      }
    } catch {
      addToast('Failed to load financial gateway configuration.', 'error');
    } finally {
      setLoading(false);
    }
  }, [adminToken, addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveGateway = async (gw: AdminGatewayItem) => {
    try {
      const resp = await fetch(`/api/admin/gateways/${gw.provider}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          isActive: gw.isActive,
          isDefault: gw.isDefault,
          publicKey: gw.publicKey,
          contractCode: gw.contractCode,
          displayName: gw.displayName,
          publicInstructions: gw.publicInstructions,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast(`${gw.displayName} configuration saved.`, 'success');
        await loadData();
        await loadPublicGateways();
      } else {
        addToast(data.error || 'Could not update gateway.', 'error');
      }
    } catch {
      addToast('Server error updating gateway.', 'error');
    }
  };

  const handleTestGateway = async (provider: string) => {
    try {
      const resp = await fetch(`/api/admin/gateways/${provider}/test`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json();
      addToast(data.message || 'Gateway test completed.', data.success ? 'success' : 'info');
      await loadData();
    } catch {
      addToast('Failed to test gateway connectivity.', 'error');
    }
  };

  const handleAddBank = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const resp = await fetch('/api/admin/bank-accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          bankName: newBankName,
          bankCode: newBankCode,
          accountNumber: newAccountNumber,
          accountName: newAccountName,
          isPrimary: newSetPrimary,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast('Settlement bank account added safely.', 'success');
        setNewBankName('');
        setNewBankCode('');
        setNewAccountNumber('');
        setNewAccountName('');
        setNewSetPrimary(false);
        await loadData();
      } else {
        addToast(data.error || 'Invalid bank details.', 'error');
      }
    } catch {
      addToast('Error saving settlement bank account.', 'error');
    }
  };

  const handleVerifyBank = async (id: string) => {
    try {
      const resp = await fetch(`/api/admin/bank-accounts/${id}/verify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast('Bank account verified via Paystack NUBAN resolution!', 'success');
        await loadData();
      } else {
        addToast(data.error || 'Bank verification requires PAYSTACK_SECRET_KEY on server.', 'info');
      }
    } catch {
      addToast('Bank verification request failed.', 'error');
    }
  };

  const confirmPrimarySwitch = async () => {
    if (!pendingPrimarySwitchId) return;
    try {
      const resp = await fetch(`/api/admin/bank-accounts/${pendingPrimarySwitchId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ setPrimary: true, confirmPrimaryChange: true }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast('Default settlement account updated.', 'success');
        setPendingPrimarySwitchId(null);
        await loadData();
      } else {
        addToast(data.error || 'Failed to switch default bank.', 'error');
      }
    } catch {
      addToast('Error updating primary settlement account.', 'error');
    }
  };

  const handleDeleteBank = async (id: string) => {
    try {
      const resp = await fetch(`/api/admin/bank-accounts/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast('Bank account removed.', 'info');
        await loadData();
      } else {
        addToast(data.error || 'Cannot remove bank account.', 'error');
      }
    } catch {
      addToast('Failed to remove bank account.', 'error');
    }
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const resp = await fetch('/api/admin/revenue-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          subscriptionPriceNgn: Number(subscriptionPriceNgn),
          commissionEnabled,
          commissionPercent: Number(commissionPercent),
          autoApproveSellers,
          autoApproveProducts,
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        updatePlatformSettings({
          subscription_price_ngn: Number(subscriptionPriceNgn),
          free_trial_days: 0,
          commission_enabled: commissionEnabled,
          commission_percent: Number(commissionPercent),
          auto_approve_first_time_sellers: autoApproveSellers,
          auto_approve_products: autoApproveProducts,
        });
        await syncRevenueSettings();
        addToast('Marketplace subscription & pricing settings updated.', 'success');
      } else {
        addToast(data.error || 'Failed to update pricing settings.', 'error');
      }
    } catch {
      addToast('Server error updating pricing settings.', 'error');
    }
  };

  if (loading && gateways.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
        Loading authenticated financial configuration...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* SECTION: PAYMENT GATEWAYS */}
      {section === 'gateways' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h2 className="text-lg font-extrabold text-[#17202B] flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#F47B20]" />
              <span>Payment Gateways Manager</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Customers and sellers see only gateways toggled active here. Secret keys live strictly in server environment variables (<code className="font-mono">PAYSTACK_SECRET_KEY</code>, <code className="font-mono">MONNIFY_SECRET_KEY</code>) and never touch browser storage.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {gateways.map((gw) => (
              <div key={gw.provider} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 text-xs">
                <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-[#142B4A]">{gw.displayName}</h3>
                    <span className="text-[11px] font-mono text-slate-400">{gw.provider}</span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                      gw.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {gw.isActive ? 'ACTIVE' : 'INACTIVE'}
                  </span>
                </div>

                <div className="space-y-2.5">
                  <label className="flex items-center justify-between font-bold text-slate-700 cursor-pointer">
                    <span>Enable for Checkout & Renewals</span>
                    <input
                      type="checkbox"
                      checked={gw.isActive}
                      onChange={(e) =>
                        setGateways((prev) =>
                          prev.map((item) =>
                            item.provider === gw.provider ? { ...item, isActive: e.target.checked } : item
                          )
                        )
                      }
                      className="w-4 h-4 accent-[#142B4A]"
                    />
                  </label>

                  <label className="flex items-center justify-between font-bold text-slate-700 cursor-pointer">
                    <span>Default Payment Gateway</span>
                    <input
                      type="radio"
                      name="defaultGateway"
                      checked={gw.isDefault}
                      onChange={() =>
                        setGateways((prev) =>
                          prev.map((item) => ({
                            ...item,
                            isDefault: item.provider === gw.provider,
                            isActive: item.provider === gw.provider ? true : item.isActive,
                          }))
                        )
                      }
                      className="accent-[#F47B20]"
                    />
                  </label>

                  {gw.provider !== 'bank_transfer' && (
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Public API Key</label>
                      <input
                        type="text"
                        value={gw.publicKey}
                        onChange={(e) =>
                          setGateways((prev) =>
                            prev.map((item) =>
                              item.provider === gw.provider ? { ...item, publicKey: e.target.value } : item
                            )
                          )
                        }
                        placeholder={gw.provider === 'paystack' ? 'pk_live_...' : 'MK_PROD_...'}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                      />
                    </div>
                  )}

                  {gw.provider === 'monnify' && (
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Monnify Contract Code</label>
                      <input
                        type="text"
                        value={gw.contractCode || ''}
                        onChange={(e) =>
                          setGateways((prev) =>
                            prev.map((item) =>
                              item.provider === gw.provider ? { ...item, contractCode: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Contract Code"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
                      />
                    </div>
                  )}

                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Server Secret Key:</span>
                      <span className={gw.serverSecretConfigured ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                        {gw.serverSecretConfigured ? `Set (${gw.serverSecretPreview})` : 'Not set in .env'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Webhook: <code className="font-mono">{gw.webhookUrl}</code></span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(`${window.location.origin}${gw.webhookUrl}`);
                          addToast('Webhook URL copied!', 'info');
                        }}
                        className="text-[#142B4A] hover:underline flex items-center gap-0.5 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                    </div>
                    {gw.testMessage && (
                      <div className="text-[11px] text-slate-600 pt-1 border-t border-slate-200">
                        Test: <strong>{gw.testStatus}</strong> — {gw.testMessage}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleSaveGateway(gw)}
                    className="flex-1 py-2 rounded-xl bg-[#142B4A] hover:bg-[#1b3a63] text-white font-bold cursor-pointer"
                  >
                    Save Gateway
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTestGateway(gw.provider)}
                    className="px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Test</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION: PRIVATE SETTLEMENT BANK ACCOUNTS */}
      {section === 'banks' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#17202B] flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-[#142B4A]" />
                    <span>Owner Settlement Bank Accounts (Private Admin Vault)</span>
                  </h2>
                  <p className="text-slate-500 mt-0.5">
                    Strictly isolated from public pages, footer, and customer checkout. Only Super Admin & authorized payout auditors can access this vault.
                  </p>
                </div>
              </div>

              {bankAccounts.map((acc) => (
                <div
                  key={acc.id}
                  className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    acc.isPrimary ? 'border-[#142B4A] bg-[#142B4A]/5' : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-sm text-[#17202B]">{acc.bankName}</span>
                      {acc.isPrimary && (
                        <span className="px-2 py-0.5 rounded bg-[#142B4A] text-white text-[10px] font-bold">
                          PRIMARY SETTLEMENT
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          acc.verificationStatus === 'verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {acc.verificationStatus.toUpperCase()}
                      </span>
                    </div>
                    <div className="font-mono text-base font-extrabold text-[#142B4A]">{acc.accountNumber}</div>
                    <div className="text-slate-700 font-semibold">{acc.accountName}</div>
                    {acc.notes && <div className="text-[11px] text-slate-500">{acc.notes}</div>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {acc.verificationStatus !== 'verified' && (
                      <button
                        type="button"
                        onClick={() => handleVerifyBank(acc.id)}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Verify NUBAN</span>
                      </button>
                    )}
                    {!acc.isPrimary && (
                      <button
                        type="button"
                        onClick={() => setPendingPrimarySwitchId(acc.id)}
                        className="px-3 py-2 rounded-xl border border-[#142B4A] text-[#142B4A] hover:bg-white font-bold cursor-pointer"
                      >
                        Set Primary
                      </button>
                    )}
                    {!acc.isPrimary && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBank(acc.id)}
                        className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Confirmation Modal for Primary Account Switch */}
            {pendingPrimarySwitchId && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                  <div>
                    <div className="font-extrabold text-amber-950">Confirm Settlement Bank Change</div>
                    <div className="text-amber-800">
                      Future platform subscription settlements will be routed to the selected account. Continue?
                    </div>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={confirmPrimarySwitch}
                    className="px-4 py-2 rounded-xl bg-[#142B4A] text-white font-bold cursor-pointer"
                  >
                    Yes, Switch Primary
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingPrimarySwitchId(null)}
                    className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Settlement History */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-[#17202B]">Verified Settlement Ledger</h3>
              {settlementHistory.length === 0 ? (
                <p className="text-slate-500">No verified gateway settlements recorded yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="border-b border-slate-200 text-slate-500">
                      <tr>
                        <th className="py-2 pr-3">Reference</th>
                        <th className="py-2 pr-3">Destination</th>
                        <th className="py-2 pr-3">Source</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2 pr-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {settlementHistory.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2.5 pr-3 font-mono font-bold">{row.reference}</td>
                          <td className="py-2.5 pr-3">{row.bankLabel}</td>
                          <td className="py-2.5 pr-3">{row.sourceType}</td>
                          <td className="py-2.5 pr-3 font-bold tabular-nums">{formatCurrency(row.amountNgn, currency)}</td>
                          <td className="py-2.5 pr-3">
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Add New Settlement Bank Form */}
          <form onSubmit={handleAddBank} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
            <h3 className="text-sm font-extrabold text-[#17202B] flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#F47B20]" />
              <span>Add Settlement Bank</span>
            </h3>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Bank Name *</label>
              <input
                type="text"
                required
                value={newBankName}
                onChange={(e) => setNewBankName(e.target.value)}
                placeholder="e.g. Zenith Bank"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">NIP Bank Code (for NUBAN Resolve)</label>
              <input
                type="text"
                value={newBankCode}
                onChange={(e) => setNewBankCode(e.target.value)}
                placeholder="e.g. 033 (UBA), 057 (Zenith), 058 (GTB)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">10-Digit Account Number *</label>
              <input
                type="text"
                required
                maxLength={10}
                value={newAccountNumber}
                onChange={(e) => setNewAccountNumber(e.target.value.replace(/\D/g, ''))}
                placeholder="0000000000"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Account Holder Name *</label>
              <input
                type="text"
                required
                value={newAccountName}
                onChange={(e) => setNewAccountName(e.target.value)}
                placeholder="Full legal account name"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={newSetPrimary}
                onChange={(e) => setNewSetPrimary(e.target.checked)}
                className="accent-[#142B4A]"
              />
              <span>Set as primary settlement bank</span>
            </label>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#142B4A] hover:bg-[#1b3a63] text-white font-bold cursor-pointer"
            >
              Add Bank Account
            </button>
          </form>
        </div>
      )}

      {/* SECTION: SUBSCRIPTION PRICING SETTINGS */}
      {section === 'pricing' && (
        <form onSubmit={handleSavePricing} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 text-xs max-w-3xl">
          <div>
            <h2 className="text-lg font-extrabold text-[#17202B]">Subscription Pricing &amp; Marketplace Rules</h2>
            <p className="text-slate-500 mt-0.5">
              Seller registration is permanently free. Configure the monthly subscription price required to publish products and actively sell.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Monthly Seller Subscription (NGN / month)</label>
              <input
                type="number"
                min="0"
                value={subscriptionPriceNgn}
                onChange={(e) => setSubscriptionPriceNgn(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold"
              />
            </div>
            <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 flex flex-col justify-center">
              <div className="font-bold text-emerald-900">Seller Registration Fee: ₦0 (Free)</div>
              <div className="text-[11px] text-emerald-700 mt-0.5">
                Sellers register free and subscribe for ₦{subscriptionPriceNgn.toLocaleString()}/month before publishing products.
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 space-y-2">
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={commissionEnabled}
                  onChange={(e) => setCommissionEnabled(e.target.checked)}
                  className="accent-[#142B4A]"
                />
                <span>Enable Per-Order Commission (%)</span>
              </label>
              {commissionEnabled && (
                <input
                  type="number"
                  min="0"
                  max="50"
                  step="0.5"
                  value={commissionPercent}
                  onChange={(e) => setCommissionPercent(Number(e.target.value))}
                  placeholder="Commission %"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 font-bold"
                />
              )}
              <p className="text-[11px] text-slate-500">
                When OFF, sellers keep 100% of product sales and only pay the monthly subscription fee.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 space-y-3">
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoApproveSellers}
                  onChange={(e) => setAutoApproveSellers(e.target.checked)}
                  className="accent-[#142B4A]"
                />
                <span>Auto-approve new seller stores</span>
              </label>
              <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoApproveProducts}
                  onChange={(e) => setAutoApproveProducts(e.target.checked)}
                  className="accent-[#142B4A]"
                />
                <span>Auto-approve new product uploads</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Save Subscription & Pricing Settings</span>
          </button>
        </form>
      )}
    </div>
  );
}
