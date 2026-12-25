import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  DollarSign,
  ShieldCheck,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { useStore } from '../../store';
import { formatCurrency } from '../../lib/utils';

export const AdminEarningsTab: React.FC = () => {
  const {
    orders,
    marketplaceCommissions,
    paymentConfirmations,
    currency,
    confirmPodOrderPayment,
  } = useStore();

  const [filterStatus, setFilterStatus] = useState<'all' | 'earned' | 'pending'>('all');

  const summary = useMemo(() => {
    const earnedCommission = marketplaceCommissions
      .filter((c) => c.status === 'earned')
      .reduce((s, c) => s + c.admin_earnings_ngn, 0);
    const pendingCommission = marketplaceCommissions
      .filter((c) => c.status === 'pending')
      .reduce((s, c) => s + c.admin_earnings_ngn, 0);
    const sellerAgreedTotal = marketplaceCommissions
      .filter((c) => c.status !== 'cancelled')
      .reduce((s, c) => s + c.seller_agreed_total, 0);
    const customerDiscountTotal = marketplaceCommissions
      .filter((c) => c.status !== 'cancelled')
      .reduce((s, c) => s + c.customer_discount_total, 0);

    const paidOrdersCount = orders.filter((o) => o.payment_status === 'paid').length;
    const unpaidPodOrdersCount = orders.filter((o) => o.payment_status !== 'paid' && o.status !== 'cancelled').length;

    return {
      earnedCommission,
      pendingCommission,
      sellerAgreedTotal,
      customerDiscountTotal,
      paidOrdersCount,
      unpaidPodOrdersCount,
    };
  }, [marketplaceCommissions, orders]);

  const filteredRecords = useMemo(() => {
    return marketplaceCommissions.filter((rec) => {
      if (filterStatus === 'all') return true;
      return rec.status === filterStatus;
    });
  }, [marketplaceCommissions, filterStatus]);

  return (
    <div className="space-y-6 text-xs">
      {/* Separation Notice */}
      <div className="p-4 rounded-2xl bg-[#142B4A] text-white flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-[#F47B20] shrink-0 mt-0.5" />
          <div>
            <div className="font-extrabold text-sm">
              Marketplace Commissions &amp; Earnings (Strictly Separated Accounting)
            </div>
            <p className="text-slate-200 mt-0.5">
              Customer-facing Discounts (Product Sale / Promo Codes) are tracked independently from Seller Agreed Payouts and Mega Store Commission Earnings. Pay on Delivery commissions move from Pending to Earned immediately when confirmed paid.
            </p>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 font-semibold">
            <span>Admin Earned (Paid)</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-extrabold text-emerald-700 tabular-nums mt-1">
            {formatCurrency(summary.earnedCommission, currency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{summary.paidOrdersCount} Paid order(s)</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 font-semibold">
            <span>Pending POD Commission</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-extrabold text-amber-700 tabular-nums mt-1">
            {formatCurrency(summary.pendingCommission, currency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{summary.unpaidPodOrdersCount} Unpaid / POD order(s)</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 font-semibold">
            <span>Seller Agreed Payouts</span>
            <DollarSign className="w-4 h-4 text-[#142B4A]" />
          </div>
          <div className="text-xl font-extrabold text-[#142B4A] tabular-nums mt-1">
            {formatCurrency(summary.sellerAgreedTotal, currency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Net owed to vendors</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 font-semibold">
            <span>Customer Discounts Given</span>
            <Tag className="w-4 h-4 text-[#F47B20]" />
          </div>
          <div className="text-xl font-extrabold text-[#F47B20] tabular-nums mt-1">
            {formatCurrency(summary.customerDiscountTotal, currency)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Buyer savings (separate from margin)</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-slate-500 font-semibold">
            <span>POD Payment Audits</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-extrabold text-[#17202B] tabular-nums mt-1">
            {paymentConfirmations.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Verified POD settlements</div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {(['all', 'earned', 'pending'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatus(status)}
              className={`px-3.5 py-2 rounded-xl font-bold capitalize cursor-pointer ${
                filterStatus === status
                  ? 'bg-[#142B4A] text-white'
                  : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              {status === 'all' ? 'All Entries' : status === 'earned' ? 'Earned (Paid)' : 'Pending (Unpaid POD)'}
            </button>
          ))}
        </div>
      </div>

      {/* Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b border-slate-200 text-slate-500 bg-slate-50">
            <tr>
              <th className="p-4">Order #</th>
              <th className="p-4">Seller Store</th>
              <th className="p-4">Catalog Original</th>
              <th className="p-4">Customer Paid</th>
              <th className="p-4">Buyer Discount</th>
              <th className="p-4">Seller Agreed</th>
              <th className="p-4">Admin Earnings</th>
              <th className="p-4">Ledger Status</th>
              <th className="p-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-8 text-center text-slate-500">
                  No commission ledger entries recorded yet.
                </td>
              </tr>
            ) : (
              filteredRecords.map((rec) => {
                const ord = orders.find((o) => o.id === rec.order_id || o.order_number === rec.order_number);
                const isPaid = ord?.payment_status === 'paid' || rec.status === 'earned';
                return (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="p-4 font-mono font-bold text-[#142B4A]">
                      <div>{rec.order_number}</div>
                      {ord?.is_pod && (
                        <span className="text-[10px] font-sans font-bold text-amber-700">Pay on Delivery</span>
                      )}
                    </td>
                    <td className="p-4 font-semibold text-slate-800">{rec.store_name}</td>
                    <td className="p-4 tabular-nums">{formatCurrency(rec.original_price_total, currency)}</td>
                    <td className="p-4 font-bold tabular-nums">{formatCurrency(rec.customer_selling_total, currency)}</td>
                    <td className="p-4 font-semibold text-[#F47B20] tabular-nums">
                      -{formatCurrency(rec.customer_discount_total, currency)}
                    </td>
                    <td className="p-4 font-bold text-[#142B4A] tabular-nums">
                      {formatCurrency(rec.seller_agreed_total, currency)}
                    </td>
                    <td className="p-4 font-extrabold text-emerald-700 tabular-nums">
                      {formatCurrency(rec.admin_earnings_ngn, currency)}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                          isPaid
                            ? 'bg-emerald-100 text-emerald-800'
                            : rec.status === 'cancelled'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isPaid ? 'Earned (Paid)' : rec.status === 'cancelled' ? 'Cancelled' : 'Pending POD'}
                      </span>
                    </td>
                    <td className="p-4">
                      {!isPaid && rec.status !== 'cancelled' && ord ? (
                        <button
                          type="button"
                          onClick={() => confirmPodOrderPayment(ord.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Confirm Payment Received</span>
                        </button>
                      ) : (
                        <span className="text-slate-400 font-semibold">
                          {ord?.confirmed_by ? `By ${ord.confirmed_by}` : 'Settled'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
