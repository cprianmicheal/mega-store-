import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  DollarSign,
  PackageCheck,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { AdminSidebar } from '../../components/AdminSidebar';
import { formatCurrency } from '../../lib/utils';
import { useStore } from '../../store';

export default function MoneyCheckerPanel() {
  const {
    orders,
    products,
    deletedProductIds = [],
    updateProduct,
    deleteProduct,
    adminRevenueNgn,
    currency,
    activeStaffRole,
    staffToken,
    loginStaffWithPin,
    approveSellerPayout,
    addToast,
  } = useStore();

  const isAuthorized = activeStaffRole === 'money_checker' || activeStaffRole === 'super_admin';

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [activeTab, setActiveTab] = useState<'pending_listings' | 'settlements' | 'live_products'>('pending_listings');
  const [searchTerm, setSearchTerm] = useState('');
  const [primaryBankLabel, setPrimaryBankLabel] = useState('Private Admin Settlement Vault');

  useEffect(() => {
    if (!isAuthorized || !staffToken) return;
    fetch('/api/admin/bank-accounts', {
      headers: { Authorization: `Bearer ${staffToken}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success && Array.isArray(data.bankAccounts)) {
          const primary = data.bankAccounts.find((b: any) => b.isPrimary) || data.bankAccounts[0];
          if (primary) {
            setPrimaryBankLabel(`${primary.bankName} •••${String(primary.accountNumber).slice(-4)}`);
          }
        }
      })
      .catch(() => {});
  }, [isAuthorized, staffToken]);

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setIsLoggingIn(true);
    const res = await loginStaffWithPin('money_checker', pinInput);
    if (!res.success) {
      setPinError(res.message || 'Incorrect PIN.');
    }
    setIsLoggingIn(false);
  };

  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen bg-[#142B4A]">
        <AdminSidebar activeRole="money_checker" />
        <main className="flex-1 p-6 sm:p-12 flex items-center justify-center">
          <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-slate-200 shadow-2xl text-center space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg">
              <DollarSign className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">Money Checker Portal (/$admin)</h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your assigned staff PIN configured by the Super Admin to verify escrow releases and approve seller listings.
              </p>
            </div>

            <form onSubmit={handlePinLogin} className="space-y-4">
              <input
                type="password"
                maxLength={12}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                placeholder="••••"
                className="w-full text-center text-2xl tracking-[0.4em] font-mono py-3.5 px-4 rounded-2xl border-2 border-slate-200 focus:border-emerald-600 focus:outline-none bg-slate-50 font-bold"
                autoFocus
              />

              {pinError && (
                <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{pinError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3.5 rounded-2xl text-xs transition cursor-pointer"
              >
                {isLoggingIn ? 'Verifying...' : 'Unlock Money Checker Console'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const validProducts = products.filter((p) => !deletedProductIds.includes(p.id));
  const pendingProducts = validProducts.filter((p) => !p.is_approved);
  const liveProducts = validProducts.filter((p) => p.is_approved);

  const filteredPending = pendingProducts.filter(
    (p) =>
      p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.category || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex min-h-screen bg-[#F3F5F8]">
      <AdminSidebar activeRole="money_checker" />
      <main className="flex-1 p-6 sm:p-10 space-y-6 overflow-y-auto">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#17202B]">
              Payout Verification & Catalog Compliance
            </h1>
            <p className="text-xs text-slate-500">
              Audit escrow payouts, approve seller product listings, and monitor primary clearing route ({primaryBankLabel}).
            </p>
          </div>
          <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 text-right">
            <span className="text-[10px] font-bold text-emerald-700 uppercase block">Platform Subscription Pool</span>
            <div className="text-xl font-extrabold text-emerald-800 tabular-nums">
              {formatCurrency(adminRevenueNgn, currency)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pending_listings')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              activeTab === 'pending_listings' ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            Pending Approvals ({pendingProducts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settlements')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              activeTab === 'settlements' ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            Order Escrow Settlements ({orders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('live_products')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
              activeTab === 'live_products' ? 'bg-emerald-600 text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            Live Catalog ({liveProducts.length})
          </button>
        </div>

        {activeTab === 'pending_listings' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-extrabold text-[#17202B]">Products Awaiting Verification</h2>
              <div className="relative w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search listings..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            {filteredPending.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">No pending product approvals in queue.</div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredPending.map((p) => (
                  <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">{p.title}</div>
                      <div className="text-slate-500">{p.category} • {formatCurrency(p.price, currency)}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          updateProduct(p.id, { is_approved: true, is_published: true });
                          addToast(`Approved "${p.title}" live.`, 'success');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Approve & Publish</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProduct(p.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'settlements' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h2 className="text-sm font-extrabold text-[#17202B] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Order Escrow Release Queue</span>
            </h2>
            <div className="divide-y divide-slate-100">
              {orders.map((o) => (
                <div key={o.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-mono font-bold text-[#142B4A]">{o.order_number}</div>
                    <div className="text-slate-500">
                      {o.customer_name} • {formatCurrency(o.total_amount, currency)} • Escrow: {o.escrow_status || 'funds_held_in_escrow'}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={o.escrow_status === 'released_to_seller'}
                    onClick={() => approveSellerPayout(o.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#142B4A] disabled:bg-slate-200 disabled:text-slate-500 text-white font-bold cursor-pointer"
                  >
                    {o.escrow_status === 'released_to_seller' ? 'Released' : 'Release Escrow'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'live_products' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
            <h2 className="text-sm font-extrabold text-[#17202B] flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-[#142B4A]" />
              <span>Published Live Catalog ({liveProducts.length})</span>
            </h2>
            <div className="divide-y divide-slate-100">
              {liveProducts.map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-slate-900">{p.title}</div>
                    <div className="text-slate-500">{p.category} • {formatCurrency(p.price, currency)} • Stock: {p.stock}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateProduct(p.id, { is_approved: false, is_published: false })}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 font-bold text-slate-700 cursor-pointer"
                  >
                    Unpublish
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
