import React, { useState } from 'react';
import jsPDF from 'jspdf';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  DollarSign,
  Download,
  Search,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { AdminSidebar } from '../../components/AdminSidebar';
import { formatCurrency } from '../../lib/utils';
import { useStore } from '../../store';
import { Order } from '../../types';

export default function BookkeeperPanel() {
  const {
    orders,
    stores,
    adminRevenueNgn,
    currency,
    activeStaffRole,
    loginStaffWithPin,
    addToast,
  } = useStore();

  const isAuthorized = activeStaffRole === 'bookkeeper' || activeStaffRole === 'super_admin';

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const totalGrossSales = orders.reduce((acc, o) => acc + o.total_amount, 0);
  const totalSubscriptionRevenue = stores.reduce((sum, s) => {
    const hist = s.subscription?.payment_history || [];
    return sum + hist.reduce((hSum, item) => hSum + item.amount_ngn, 0);
  }, 0);
  const totalSellerPayouts = orders.reduce(
    (acc, o) => acc + (o.seller_payout_amount || o.total_amount - (o.platform_fee || 0)),
    0
  );

  const handlePinLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setIsLoggingIn(true);
    const res = await loginStaffWithPin('bookkeeper', pinInput);
    if (!res.success) {
      setPinError(res.message || 'Incorrect staff PIN.');
    }
    setIsLoggingIn(false);
  };

  const handleDownloadOrderPdf = (o: Order) => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();

      doc.setFillColor(20, 43, 74);
      doc.rect(0, 0, pageWidth, 40, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('MEGA STORE MARKETPLACE', 14, 20);

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(203, 213, 225);
      doc.text('FINANCIAL BOOKKEEPING & ESCROW AUDIT CERTIFICATE', 14, 28);
      doc.text(`DATE GENERATED: ${new Date().toLocaleDateString()} | REF: AUD-${o.order_number}`, 14, 34);

      let y = 55;
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('TRANSACTION AUDIT SUMMARY', 14, y);
      y += 10;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Order Number: ${o.order_number}`, 14, y);
      y += 8;
      doc.text(`Customer: ${o.customer_name} (${o.customer_phone})`, 14, y);
      y += 8;
      doc.text(`Payment Channel: ${(o.payment_method || 'Gateway').toUpperCase()}`, 14, y);
      y += 8;
      doc.text(`Gross Order Total: NGN ${o.total_amount.toLocaleString()}`, 14, y);
      y += 8;
      doc.text(`Platform Fee / Commission: NGN ${(o.platform_fee || 0).toLocaleString()}`, 14, y);
      y += 8;
      doc.text(
        `Net Seller Settlement: NGN ${(o.seller_payout_amount || o.total_amount - (o.platform_fee || 0)).toLocaleString()}`,
        14,
        y
      );

      doc.save(`MegaStore-Audit-${o.order_number}.pdf`);
      addToast(`Downloaded audit PDF for ${o.order_number}.`, 'success');
    } catch {
      addToast('Unable to generate PDF report.', 'error');
    }
  };

  const handleDownloadConsolidatedPdf = () => {
    try {
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      doc.setFillColor(20, 43, 74);
      doc.rect(0, 0, pageWidth, 40, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('MEGA STORE CONSOLIDATED LEDGER', 14, 20);
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 30);

      let y = 55;
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(11);
      doc.text(`Gross Marketplace Sales: NGN ${totalGrossSales.toLocaleString()}`, 14, y);
      y += 8;
      doc.text(`Seller Payout Allocation: NGN ${totalSellerPayouts.toLocaleString()}`, 14, y);
      y += 8;
      doc.text(`Seller Subscription Revenue: NGN ${totalSubscriptionRevenue.toLocaleString()}`, 14, y);
      y += 12;

      orders.slice(0, 20).forEach((o) => {
        if (y > 270) return;
        doc.setFontSize(9);
        doc.text(
          `${o.order_number} | ${o.customer_name} | NGN ${o.total_amount.toLocaleString()} | ${o.status.toUpperCase()}`,
          14,
          y
        );
        y += 7;
      });

      doc.save(`MegaStore-Consolidated-Ledger-${new Date().toISOString().slice(0, 10)}.pdf`);
      addToast('Consolidated financial ledger downloaded!', 'success');
    } catch {
      addToast('Unable to generate consolidated PDF.', 'error');
    }
  };

  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen bg-[#142B4A]">
        <AdminSidebar activeRole="bookkeeper" />
        <main className="flex-1 p-6 sm:p-12 flex items-center justify-center">
          <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-slate-200 shadow-2xl text-center space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-[#142B4A] text-white flex items-center justify-center mx-auto shadow-lg">
              <BookOpen className="w-7 h-7 text-[#F47B20]" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">Bookkeeper Portal (/@admin)</h2>
              <p className="text-xs text-slate-500 mt-1">
                Enter your assigned staff PIN configured by the Super Admin to audit sales and download financial statements.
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
                className="w-full text-center text-2xl tracking-[0.4em] font-mono py-3.5 px-4 rounded-2xl border-2 border-slate-200 focus:border-[#142B4A] focus:outline-none bg-slate-50 font-bold"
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
                className="w-full bg-[#142B4A] hover:bg-[#1b3a63] text-white font-bold py-3.5 rounded-2xl text-xs transition cursor-pointer"
              >
                {isLoggingIn ? 'Verifying...' : 'Unlock Bookkeeper Console'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const filteredOrders = orders.filter(
    (o) =>
      o.order_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.customer_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex min-h-screen bg-[#F3F5F8]">
      <AdminSidebar activeRole="bookkeeper" />
      <main className="flex-1 p-6 sm:p-10 space-y-6 overflow-y-auto">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#17202B]">
              Financial Bookkeeping & Ledger Audit
            </h1>
            <p className="text-xs text-slate-500">
              Reconcile marketplace transactions, multi-vendor sub-order splits, and subscription revenue.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadConsolidatedPdf}
            className="px-4 py-2.5 rounded-xl bg-[#142B4A] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Master Ledger PDF</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-[#142B4A]" /> Gross Volume
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-1">{formatCurrency(totalGrossSales, currency)}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" /> Seller Payouts
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-1">{formatCurrency(totalSellerPayouts, currency)}</div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#F47B20]" /> Subscription Revenue
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-1">
              {formatCurrency(Math.max(totalSubscriptionRevenue, adminRevenueNgn), currency)}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#142B4A]" /> Audited Orders
            </div>
            <div className="text-xl font-extrabold tabular-nums mt-1">{orders.length}</div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-extrabold text-[#17202B]">Transaction Audit Journal</h2>
            <div className="relative w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search order # or customer..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Order #</th>
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Gross</th>
                  <th className="py-2.5 pr-4">Seller Net</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((o) => (
                  <tr key={o.id}>
                    <td className="py-3 pr-4 font-mono font-bold text-[#142B4A]">{o.order_number}</td>
                    <td className="py-3 pr-4">{o.customer_name}</td>
                    <td className="py-3 pr-4 font-bold tabular-nums">{formatCurrency(o.total_amount, currency)}</td>
                    <td className="py-3 pr-4 font-bold tabular-nums">
                      {formatCurrency(o.seller_payout_amount || o.total_amount - (o.platform_fee || 0), currency)}
                    </td>
                    <td className="py-3 pr-4 uppercase font-bold">{o.status}</td>
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => handleDownloadOrderPdf(o)}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Certificate</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
