import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Truck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileText,
  Banknote,
  Flag,
  Sliders,
} from 'lucide-react';
import { useStore } from '../../store';
import { LOGISTICS_CATEGORIES } from '../../data/nigeriaLocations';

export const AdminLogisticsTab: React.FC = () => {
  const {
    logisticsProviders,
    logisticsBookings,
    logisticsReports,
    logisticsCategoriesEnabled,
    verifyLogisticsProvider,
    toggleLogisticsCategory,
    confirmPodSettlement,
    resolveLogisticsReport,
  } = useStore();

  const [section, setSection] = useState<'providers' | 'bookings' | 'categories' | 'reports'>('providers');
  const [providerFilter, setProviderFilter] = useState<'all' | 'pending' | 'verified' | 'rejected' | 'suspended'>('all');

  const stats = useMemo(() => {
    const pendingProviders = logisticsProviders.filter((p) => p.verification_status === 'pending').length;
    const verifiedProviders = logisticsProviders.filter((p) => p.verification_status === 'verified').length;
    const totalFees = logisticsBookings.reduce((s, b) => s + (b.confirmed_fee_ngn || b.quoted_fee_ngn || 0), 0);
    const totalPod = logisticsBookings
      .filter((b) => b.is_pod)
      .reduce((s, b) => s + b.pod_amount_to_collect, 0);
    const failedCount = logisticsBookings.filter(
      (b) => b.shipment_status === 'Delivery Failed' || b.shipment_status === 'Returned'
    ).length;
    const openReports = logisticsReports.filter((r) => r.status !== 'resolved').length;
    return { pendingProviders, verifiedProviders, totalFees, totalPod, failedCount, openReports };
  }, [logisticsProviders, logisticsBookings, logisticsReports]);

  const visibleProviders = logisticsProviders.filter((p) =>
    providerFilter === 'all' ? true : p.verification_status === providerFilter
  );

  return (
    <div className="space-y-6 text-xs">
      {/* KPI Strip — Clearly separating Logistics Fees & POD from Product Revenue */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Verified Fleets</div>
          <div className="text-2xl font-extrabold text-[#142B4A] mt-1 tabular-nums">{stats.verifiedProviders}</div>
          <div className="text-[11px] text-amber-700 font-semibold">{stats.pendingProviders} pending review</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Total Dispatches</div>
          <div className="text-2xl font-extrabold text-[#142B4A] mt-1 tabular-nums">{logisticsBookings.length}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Logistics Revenue</div>
          <div className="text-2xl font-extrabold text-[#F47B20] mt-1 tabular-nums">
            ₦{stats.totalFees.toLocaleString()}
          </div>
          <div className="text-[10px] text-slate-400">Separate from seller sales</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] font-bold text-slate-500 uppercase">POD Collections</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">
            ₦{stats.totalPod.toLocaleString()}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 col-span-2 lg:col-span-1">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Failed / Reports</div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1 tabular-nums">
            {stats.failedCount + stats.openReports}
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'providers', label: `Partners & Verification (${logisticsProviders.length})` },
          { id: 'bookings', label: `Shipments & POD Ledger (${logisticsBookings.length})` },
          { id: 'categories', label: 'Logistics Categories (12)' },
          { id: 'reports', label: `Partner Reports (${logisticsReports.length})` },
        ].map((item) => (
          <button
            type="button"
            key={item.id}
            onClick={() => setSection(item.id as typeof section)}
            className={`px-4 py-2 rounded-xl font-bold ${
              section === item.id ? 'bg-[#142B4A] text-white' : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 1. PROVIDERS & DOCUMENT VERIFICATION */}
      {section === 'providers' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-extrabold text-[#142B4A] flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#F47B20]" />
              <span>Logistics Providers &amp; Independent Dispatch Riders</span>
            </h3>
            <div className="flex gap-1.5">
              {(['all', 'pending', 'verified', 'rejected', 'suspended'] as const).map((f) => (
                <button
                  type="button"
                  key={f}
                  onClick={() => setProviderFilter(f)}
                  className={`px-2.5 py-1 rounded-lg uppercase font-bold text-[10px] ${
                    providerFilter === f ? 'bg-[#F47B20] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {visibleProviders.map((prov) => (
              <div key={prov.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/logistics/${prov.slug}`}
                        className="font-extrabold text-sm text-[#142B4A] hover:underline"
                      >
                        {prov.company_name}
                      </Link>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          prov.verification_status === 'verified'
                            ? 'bg-emerald-100 text-emerald-800'
                            : prov.verification_status === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {prov.verification_status}
                      </span>
                    </div>
                    <div className="text-slate-600 mt-0.5">
                      Owner: <strong>{prov.full_name}</strong> • {prov.email} • {prov.phone}
                    </div>
                    <div className="text-slate-500">
                      Base: {prov.lga}, {prov.state} • Vehicles: {prov.vehicle_types.join(', ')}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => verifyLogisticsProvider(prov.id, 'verified')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Verify / Approve</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => verifyLogisticsProvider(prov.id, 'suspended')}
                      className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold inline-flex items-center gap-1"
                    >
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>Suspend</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => verifyLogisticsProvider(prov.id, 'rejected')}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold inline-flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200/80">
                  {prov.documents.length === 0 ? (
                    <span className="text-slate-400">No verification documents attached yet.</span>
                  ) : (
                    prov.documents.map((d) => (
                      <span
                        key={d.id}
                        className="px-2.5 py-1 rounded bg-white border border-slate-200 text-slate-700 inline-flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3 text-[#142B4A]" />
                        <span>
                          {d.doc_type}: <strong>{d.doc_number}</strong>
                        </span>
                      </span>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. BOOKINGS, FAILED DELIVERIES & POD LEDGER */}
      {section === 'bookings' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 overflow-x-auto">
          <h3 className="font-heading text-sm font-extrabold text-[#142B4A]">
            All Dispatch Shipments &amp; POD Settlement Monitor
          </h3>
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase">
                <th className="py-2 pr-3">Ref / Tracking</th>
                <th className="py-2 pr-3">Carrier</th>
                <th className="py-2 pr-3">Route</th>
                <th className="py-2 pr-3">Shipment Status</th>
                <th className="py-2 pr-3">Delivery Fee</th>
                <th className="py-2 pr-3">POD Collection</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logisticsBookings.map((bk) => (
                <tr key={bk.id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-mono font-bold text-[#142B4A]">{bk.booking_reference}</div>
                    <Link to={`/track?tracking=${bk.tracking_number}`} className="font-mono text-[#F47B20] underline">
                      {bk.tracking_number}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-3 font-semibold">{bk.provider_name}</td>
                  <td className="py-2.5 pr-3">
                    {bk.pickup_state} &rarr; {bk.delivery_state}
                  </td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                        bk.shipment_status === 'Delivered'
                          ? 'bg-emerald-50 text-emerald-700'
                          : bk.shipment_status === 'Delivery Failed' || bk.shipment_status === 'Returned'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-orange-50 text-[#F47B20]'
                      }`}
                    >
                      {bk.shipment_status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 font-bold tabular-nums">
                    ₦{(bk.confirmed_fee_ngn || bk.quoted_fee_ngn || 0).toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3">
                    {bk.is_pod ? (
                      <span className="font-bold text-emerald-700 tabular-nums">
                        ₦{bk.pod_amount_to_collect.toLocaleString()} ({bk.pod_collection_status})
                      </span>
                    ) : (
                      <span className="text-slate-400">Prepaid / Standard</span>
                    )}
                  </td>
                  <td className="py-2.5">
                    {bk.is_pod && bk.pod_collection_status !== 'settled' && (
                      <button
                        type="button"
                        onClick={() => confirmPodSettlement(bk.id, 'settled')}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                      >
                        <Banknote className="w-3 h-3" />
                        <span>Mark Settled</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 3. LOGISTICS CATEGORIES CONTROL */}
      {section === 'categories' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-heading text-sm font-extrabold text-[#142B4A] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#F47B20]" />
            <span>Enable / Disable National Logistics Categories</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {LOGISTICS_CATEGORIES.map((cat) => {
              const enabled = logisticsCategoriesEnabled[cat] !== false;
              return (
                <label
                  key={cat}
                  className="p-3 rounded-xl border border-slate-200 flex items-center justify-between cursor-pointer"
                >
                  <span className="font-bold text-[#142B4A]">{cat}</span>
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => toggleLogisticsCategory(cat, e.target.checked)}
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* 4. CUSTOMER REPORTS */}
      {section === 'reports' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-heading text-sm font-extrabold text-[#142B4A] flex items-center gap-2">
            <Flag className="w-4 h-4 text-rose-600" />
            <span>Logistics Provider Incident Reports ({logisticsReports.length})</span>
          </h3>
          {logisticsReports.length === 0 ? (
            <div className="py-6 text-center text-slate-500">No open logistics incident reports.</div>
          ) : (
            logisticsReports.map((rep) => (
              <div key={rep.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-[#142B4A]">
                    {rep.provider_name} — <span className="text-rose-700">{rep.reason}</span>
                  </div>
                  <div className="text-slate-600">{rep.details}</div>
                  <div className="text-[11px] text-slate-400">
                    Reported by {rep.reporter_name} • {new Date(rep.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => resolveLogisticsReport(rep.id, 'reviewing')}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold"
                  >
                    Mark Reviewing
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveLogisticsReport(rep.id, 'resolved')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                  >
                    Resolve Report
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
