import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  CheckCircle2,
  Copy,
  CreditCard,
  Database,
  DollarSign,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Megaphone,
  MessageSquare,
  Package,
  Palette,
  Phone,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  ShoppingCart,
  Sliders,
  Sparkles,
  Store as StoreIcon,
  Trash2,
  TrendingUp,
  Truck,
  Users,
  XCircle,
} from 'lucide-react';
import { canSellerSell, slugifyStoreName, useStore } from '../../store';
import { AdminSidebar } from '../../components/AdminSidebar';
import { formatCurrency } from '../../lib/utils';
import { AdminCmsEditor } from '../../components/admin/AdminCmsEditor';
import { AdminFinanceGateways } from '../../components/admin/AdminFinanceGateways';
import { AdminNotifications } from '../../components/admin/AdminNotifications';
import { AdminLogisticsTab } from '../../components/admin/AdminLogisticsTab';
import { AdminMessagingTab } from '../../components/admin/AdminMessagingTab';
import { AdminEarningsTab } from '../../components/admin/AdminEarningsTab';
import { AdminExperienceTab } from '../../components/admin/AdminExperienceTab';
import { AdminCybersecurityTab } from '../../components/admin/AdminCybersecurityTab';
import { AdminAdsCampaignManager } from '../../components/admin/AdminAdsCampaignManager';
import SupabaseSetup from '../SupabaseSetup';
import completeSchemaSql from '../../../supabase-complete-schema.sql?raw';

type AdminTab =
  | 'overview'
  | 'supabase'
  | 'sellers'
  | 'products'
  | 'orders'
  | 'messages'
  | 'earnings'
  | 'logistics'
  | 'ads_manager'
  | 'subscriptions'
  | 'cms'
  | 'experience'
  | 'cybersecurity'
  | 'gateways'
  | 'banks'
  | 'pricing'
  | 'notifications'
  | 'security';

export default function SuperAdminPanel() {
  const {
    isAdminAuthenticated,
    adminToken,
    verifyAdminPassword,
    bootstrapAdminPassword,
    logoutAdmin,
    registeredUsers,
    stores,
    updateStore,
    renewSellerSubscription,
    revokeSellerSubscription,
    products,
    updateProduct,
    deleteProduct,
    categories,
    addCategory,
    updateCategory,
    deleteCategory,
    orders,
    updateOrderStatus,
    confirmPodOrderPayment,
    conversations,
    ensureOrderConversation,
    marketplaceCommissions,
    disputes,
    updateDisputeStatus,
    platformSettings,
    currency,
    addToast,
  } = useStore();

  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [passwordInput, setPasswordInput] = useState('');
  const [setupEmail, setSetupEmail] = useState('admin@megastore.com');
  const [setupName, setSetupName] = useState('Mega Store Owner');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [focusedConversationId, setFocusedConversationId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [subFilter, setSubFilter] = useState<'all' | 'active' | 'pending' | 'expired' | 'suspended'>('all');
  const [subHistoryStoreId, setSubHistoryStoreId] = useState<string | null>(null);
  const [revokeReasonInput, setRevokeReasonInput] = useState('Subscription payment unverified / revoked by admin');

  // Category creator
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Inline product edit
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [editProdPrice, setEditProdPrice] = useState('');
  const [editProdStock, setEditProdStock] = useState('');

  // Server security / staff / transactions state
  const [staffList, setStaffList] = useState<Array<{ id: string; name: string; role: string; route: string; hasPin: boolean }>>([]);
  const [staffPins, setStaffPins] = useState<Record<string, string>>({});
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; actorId: string; action: string; details: string; createdAt: string }>>([]);
  const [serverTransactions, setServerTransactions] = useState<Array<{ id: string; reference: string; provider: string; purpose: string; amountNgn: number; status: string; createdAt: string }>>([]);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');

  useEffect(() => {
    const checkAuthStatus = async () => {
      try {
        const resp = await fetch('/api/auth/admin/status');
        const data = await resp.json();
        if (resp.ok && data.success) {
          setNeedsBootstrap(Boolean(data.needsBootstrap));
          if (data.adminEmail) setSetupEmail(data.adminEmail);
          if (data.adminName) setSetupName(data.adminName);
        }
      } catch {
        // Ignore
      } finally {
        setCheckingStatus(false);
      }
    };
    checkAuthStatus();
  }, []);

  const loadSecurityAndTx = useCallback(async () => {
    if (!adminToken) return;
    try {
      const [staffResp, logResp, txResp] = await Promise.all([
        fetch('/api/admin/staff', { headers: { Authorization: `Bearer ${adminToken}` } }),
        fetch('/api/admin/audit-logs', { headers: { Authorization: `Bearer ${adminToken}` } }),
        fetch('/api/admin/transactions', { headers: { Authorization: `Bearer ${adminToken}` } }),
      ]);
      const staffData = await staffResp.json();
      const logData = await logResp.json();
      const txData = await txResp.json();
      if (staffData.success) setStaffList(staffData.staff || []);
      if (logData.success) setAuditLogs(logData.logs || []);
      if (txData.success) setServerTransactions(txData.transactions || []);
    } catch {
      // Ignore
    }
  }, [adminToken]);

  useEffect(() => {
    if (isAdminAuthenticated && adminToken) {
      loadSecurityAndTx();
    }
  }, [isAdminAuthenticated, adminToken, loadSecurityAndTx]);

  const handleLoginOrBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    if (needsBootstrap) {
      if (passwordInput.trim().length < 8) {
        setAuthError('Create a strong administrator password (minimum 8 characters).');
        setAuthLoading(false);
        return;
      }
      const res = await bootstrapAdminPassword(passwordInput.trim(), setupEmail.trim(), setupName.trim());
      if (!res.success) setAuthError(res.error || 'Could not initialize password.');
      else setPasswordInput('');
    } else {
      const res = await verifyAdminPassword(passwordInput.trim());
      if (!res.success) setAuthError(res.error || 'Invalid credentials.');
      else setPasswordInput('');
    }
    setAuthLoading(false);
  };

  const metrics = useMemo(() => {
    const customers = registeredUsers.filter((u) => u.role === 'customer');
    const sellers = registeredUsers.filter((u) => u.role === 'seller');
    const activeSellers = stores.filter((s) => canSellerSell(s));
    const expiredSubs = stores.filter((s) => !canSellerSell(s));
    const totalSales = orders.reduce((sum, o) => sum + o.total_amount, 0);
    const subRevenue = stores.reduce((sum, s) => {
      const hist = s.subscription?.payment_history || [];
      return sum + hist.reduce((hSum, item) => hSum + item.amount_ngn, 0);
    }, 0);

    const pendingOrdersCount = orders.filter((o) => o.status === 'pending_payment').length;
    const processingOrdersCount = orders.filter((o) => o.status === 'processing' || o.status === 'paid').length;
    const inTransitOrdersCount = orders.filter((o) => o.status === 'in_transit').length;
    const deliveredOrdersCount = orders.filter((o) => o.status === 'delivered').length;
    const paidOrdersCount = orders.filter((o) => o.payment_status === 'paid').length;
    const unpaidPodOrdersCount = orders.filter((o) => o.payment_status !== 'paid' && o.status !== 'cancelled').length;

    const earnedCommissions = marketplaceCommissions
      .filter((c) => c.status === 'earned')
      .reduce((s, c) => s + c.admin_earnings_ngn, 0);
    const pendingCommissions = marketplaceCommissions
      .filter((c) => c.status === 'pending')
      .reduce((s, c) => s + c.admin_earnings_ngn, 0);
    const adminUnreadMessages = conversations.reduce((s, c) => s + (c.unread_admin_count || 0), 0);

    return {
      totalUsers: registeredUsers.length,
      totalCustomers: customers.length,
      totalSellers: Math.max(sellers.length, stores.length),
      activeSellers: activeSellers.length,
      expiredSubs: expiredSubs.length,
      totalProducts: products.length,
      totalOrders: orders.length,
      totalSales,
      monthlySubRevenue: subRevenue,
      pendingOrdersCount,
      processingOrdersCount,
      inTransitOrdersCount,
      deliveredOrdersCount,
      paidOrdersCount,
      unpaidPodOrdersCount,
      earnedCommissions,
      pendingCommissions,
      adminUnreadMessages,
    };
  }, [registeredUsers, stores, products, orders, marketplaceCommissions, conversations]);

  const handleManualActivateSub = async (storeId: string) => {
    const store = stores.find((s) => s.id === storeId);
    if (!store || !adminToken) return;
    try {
      await fetch(`/api/admin/subscriptions/${storeId}/activate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          storeName: store.name,
          sellerId: store.owner_id,
          sellerEmail: store.contact_email,
          sellerWhatsapp: store.whatsapp_number,
          days: 30,
        }),
      });
    } catch {
      // Sync local fallback state too
    }
    renewSellerSubscription(
      storeId,
      `ADM-ACT-${Date.now()}`,
      'manual_admin',
      platformSettings.subscription_price_ngn || 500,
      store.subscription?.auto_renew
    );
    addToast(`Activated 30-day subscription for ${store.name}.`, 'success');
  };

  const handleRevokeSub = async (storeId: string) => {
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;
    const reason = revokeReasonInput.trim() || 'Access revoked by administrator';
    if (adminToken) {
      try {
        await fetch(`/api/admin/subscriptions/${storeId}/revoke`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({
            storeName: store.name,
            sellerId: store.owner_id,
            sellerEmail: store.contact_email,
            reason,
          }),
        });
      } catch {
        // Local fallback sync below
      }
    }
    revokeSellerSubscription(storeId, reason);
    addToast(`Revoked selling subscription for ${store.name}. Account and products preserved.`, 'info');
    loadSecurityAndTx();
  };

  const handleSuspendSub = async (storeId: string) => {
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;
    if (adminToken) {
      fetch(`/api/admin/subscriptions/${storeId}/suspend`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => {});
    }
    updateStore(storeId, {
      status: 'suspended',
      subscription: store.subscription ? { ...store.subscription, status: 'suspended' } : undefined,
    });
    addToast(`Suspended store & subscription for ${store.name}.`, 'info');
  };

  const handleUpdateStaffPin = async (role: string) => {
    const pin = (staffPins[role] || '').trim();
    if (!adminToken || pin.length < 4) {
      addToast('PIN must be 4 to 12 characters.', 'error');
      return;
    }
    try {
      const resp = await fetch(`/api/admin/staff/${role}/pin`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ pin }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast(`Updated PIN for ${role.replace('_', ' ')}.`, 'success');
        setStaffPins((prev) => ({ ...prev, [role]: '' }));
        loadSecurityAndTx();
      } else {
        addToast(data.error || 'Could not update staff PIN.', 'error');
      }
    } catch {
      addToast('Error updating staff PIN.', 'error');
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    try {
      const resp = await fetch('/api/auth/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
      });
      const data = await resp.json();
      if (resp.ok && data.success) {
        addToast('Super Admin password updated securely.', 'success');
        setCurrentPw('');
        setNewPw('');
      } else {
        addToast(data.error || 'Password update failed.', 'error');
      }
    } catch {
      addToast('Error reaching authentication server.', 'error');
    }
  };

  if (!isAdminAuthenticated || !adminToken) {
    return (
      <div className="flex min-h-screen bg-[#142B4A]">
        <AdminSidebar activeRole="super_admin" />
        <main className="flex-1 p-6 sm:p-12 flex items-center justify-center">
          <div className="w-full max-w-md bg-white rounded-3xl p-8 border border-slate-200 shadow-2xl space-y-6">
            <div className="w-14 h-14 rounded-2xl bg-[#142B4A] text-white flex items-center justify-center mx-auto shadow-md">
              <Lock className="w-7 h-7 text-[#F47B20]" />
            </div>

            <div className="text-center">
              <h1 className="text-2xl font-extrabold text-[#17202B]">
                {checkingStatus
                  ? 'Checking Admin Security...'
                  : needsBootstrap
                  ? 'Initialize Super Admin Access'
                  : 'Super Admin Control Center'}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                {needsBootstrap
                  ? 'First-run security setup: create your encrypted administrator password to lock this dashboard.'
                  : 'Enter your administrator password to access marketplace governance, CMS design editor, payment gateways, and settlement accounts.'}
              </p>
            </div>

            {!checkingStatus && (
              <form onSubmit={handleLoginOrBootstrap} className="space-y-4 text-xs">
                {needsBootstrap && (
                  <>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Owner Full Name</label>
                      <input
                        type="text"
                        required
                        value={setupName}
                        onChange={(e) => setSetupName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Owner Admin Email</label>
                      <input
                        type="email"
                        required
                        value={setupEmail}
                        onChange={(e) => setSetupEmail(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    {needsBootstrap ? 'Create Administrator Password (8+ chars)' : 'Administrator Password'}
                  </label>
                  <input
                    type="password"
                    required
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      setAuthError('');
                    }}
                    placeholder="••••••••••••"
                    className="w-full px-3.5 py-3 rounded-xl border-2 border-slate-200 focus:border-[#142B4A] focus:outline-none font-mono text-sm"
                    autoFocus
                  />
                </div>

                {authError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{authError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-3.5 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] text-white font-extrabold text-sm cursor-pointer shadow-sm"
                >
                  {authLoading
                    ? 'Verifying...'
                    : needsBootstrap
                    ? 'Set Admin Password & Enter Control Center'
                    : 'Sign In to Super Admin'}
                </button>
              </form>
            )}
          </div>
        </main>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'supabase', label: 'Supabase Setup', icon: Database },
    { id: 'orders', label: 'Orders & Disputes', icon: ShoppingCart, badge: metrics.unpaidPodOrdersCount },
    { id: 'messages', label: 'Customer Messaging', icon: MessageSquare, badge: metrics.adminUnreadMessages },
    { id: 'earnings', label: 'Commissions & Earnings', icon: TrendingUp },
    { id: 'sellers', label: 'Sellers', icon: StoreIcon },
    { id: 'products', label: 'Products & Categories', icon: Package },
    { id: 'logistics', label: 'Logistics & Dispatch', icon: Truck },
    { id: 'ads_manager', label: 'Ads Campaign Manager', icon: Megaphone },
    { id: 'subscriptions', label: 'Subscriptions', icon: Users },
    { id: 'cms', label: 'Website Design & Content Manager', icon: Palette },
    { id: 'experience', label: 'Website Experience & Policies', icon: Sparkles },
    { id: 'cybersecurity', label: 'Cybersecurity & Verification', icon: ShieldAlert },
    { id: 'gateways', label: 'Payment Gateways', icon: CreditCard },
    { id: 'banks', label: 'Settlement Bank Accounts', icon: Building2 },
    { id: 'pricing', label: 'Pricing & Subscription Rules', icon: Sliders },
    { id: 'notifications', label: 'WhatsApp & Email Reminders', icon: Bell },
    { id: 'security', label: 'Staff PINs & Security Logs', icon: Shield },
  ];

  const filteredStores = stores.filter((s) =>
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.location?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredProducts = products.filter((p) =>
    p.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.category || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const newUnconfirmedOrders = orders.filter((o) => o.status === 'pending_payment');

  const filteredOrders = orders.filter((o) => {
    const q = searchTerm.toLowerCase();
    const matchesQuery =
      !q ||
      o.order_number.toLowerCase().includes(q) ||
      (o.delivery_code || '').toLowerCase().includes(q) ||
      o.customer_name.toLowerCase().includes(q) ||
      (o.customer_phone || '').toLowerCase().includes(q);
    const matchesStatus =
      orderStatusFilter === 'all'
        ? true
        : orderStatusFilter === 'unpaid'
        ? o.payment_status !== 'paid' && o.status !== 'cancelled'
        : orderStatusFilter === 'paid'
        ? o.payment_status === 'paid'
        : o.status === orderStatusFilter;
    return matchesQuery && matchesStatus;
  });

  const filteredSubscriptions = stores.filter((s) => {
    if (subFilter === 'all') return true;
    const status = s.subscription?.status || 'pending';
    return status === subFilter;
  });

  return (
    <div className="flex min-h-screen bg-[#F3F5F8]">
      <AdminSidebar activeRole="super_admin" />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 overflow-x-hidden">
        {/* Top Admin Header */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#17202B]">
              Mega Store Super Admin Control Center
            </h1>
            <p className="text-xs text-slate-500">
              Full marketplace operations, vendor subscriptions, live storefront design CMS, gateways, and settlement accounts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/"
              className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-[#142B4A] hover:bg-slate-50 flex items-center gap-1.5"
            >
              <span>View Storefront</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={logoutAdmin}
              className="px-3.5 py-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock Console</span>
            </button>
          </div>
        </div>

        {/* Instant Owner Notification Banner for New Pay After Delivery Orders */}
        {newUnconfirmedOrders.length > 0 && (() => {
          const latestOrder = newUnconfirmedOrders[0];
          const latestItems = (latestOrder.sub_orders?.length
            ? latestOrder.sub_orders.flatMap((so) => so.items)
            : latestOrder.items || []
          );
          const latestAddress =
            typeof latestOrder.shipping_address === 'string'
              ? latestOrder.shipping_address
              : [
                  latestOrder.shipping_address?.street,
                  latestOrder.shipping_address?.city,
                  latestOrder.shipping_address?.state,
                ]
                  .filter(Boolean)
                  .join(', ');

          return (
            <div className="bg-gradient-to-r from-[#142B4A] to-[#1e3d66] text-white rounded-2xl p-4 sm:p-5 border border-[#F47B20]/40 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F47B20] text-white font-extrabold text-[10px] uppercase inline-flex items-center gap-1">
                    <Bell className="w-3 h-3" />
                    <span>{newUnconfirmedOrders.length} New Incoming POD Order{newUnconfirmedOrders.length > 1 ? 's' : ''}</span>
                  </span>
                  <span className="font-mono font-extrabold text-orange-300">{latestOrder.order_number}</span>
                  {latestOrder.delivery_code && (
                    <span className="font-mono text-[11px] bg-white/10 px-2 py-0.5 rounded">
                      Code: {latestOrder.delivery_code}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-bold text-[10px]">
                    UNPAID — Pay After Delivery
                  </span>
                </div>
                <div className="text-slate-100">
                  <strong>{latestOrder.customer_name}</strong> ({latestOrder.customer_phone}) •{' '}
                  <span className="text-slate-200">{latestAddress}</span>
                </div>
                <div className="text-slate-300">
                  Items: {latestItems.map((it) => `${it.product.title} ×${it.quantity}`).join(', ')} •{' '}
                  <strong className="text-white">
                    Payable on Delivery: {formatCurrency(latestOrder.total_amount, currency)}
                  </strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => updateOrderStatus(latestOrder.id, 'processing')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Confirm Order</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const conv = ensureOrderConversation(latestOrder);
                    setFocusedConversationId(conv.id);
                    setActiveTab('messages');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Message Buyer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrderStatusFilter('pending_payment');
                    setActiveTab('orders');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] text-white font-extrabold cursor-pointer"
                >
                  Open Orders Queue
                </button>
              </div>
            </div>
          );
        })()}

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-[#142B4A] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#F47B20] text-white text-[10px] font-extrabold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 1. OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-semibold text-slate-500">Total Users</div>
                <div className="text-2xl font-extrabold text-[#17202B] tabular-nums mt-1">{metrics.totalUsers}</div>
                <div className="text-[11px] text-slate-500 mt-1">{metrics.totalCustomers} Customers</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-semibold text-slate-500">Sellers & Stores</div>
                <div className="text-2xl font-extrabold text-[#142B4A] tabular-nums mt-1">{stores.length}</div>
                <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                  {metrics.activeSellers} Active • {metrics.expiredSubs} Expired
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-semibold text-slate-500">Catalog Products</div>
                <div className="text-2xl font-extrabold text-[#17202B] tabular-nums mt-1">{metrics.totalProducts}</div>
                <div className="text-[11px] text-slate-500 mt-1">{categories.length} Categories</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-semibold text-slate-500">Marketplace Sales</div>
                <div className="text-2xl font-extrabold text-[#17202B] tabular-nums mt-1">
                  {formatCurrency(metrics.totalSales, currency)}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">{metrics.totalOrders} Total Orders</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-semibold text-[#F47B20]">Subscription Revenue</div>
                <div className="text-2xl font-extrabold text-[#F47B20] tabular-nums mt-1">
                  {formatCurrency(metrics.monthlySubRevenue, currency)}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {formatCurrency(platformSettings.subscription_price_ngn, currency)}/mo plan
                </div>
              </div>
            </div>

            {/* Order Status, POD vs Paid, and Commission Breakdown */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  setOrderStatusFilter('pending_payment');
                  setActiveTab('orders');
                }}
                className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-[#F47B20] cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-slate-500">New / Pending POD</div>
                <div className="text-xl font-extrabold text-amber-700 tabular-nums mt-1">{metrics.pendingOrdersCount}</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrderStatusFilter('processing');
                  setActiveTab('orders');
                }}
                className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-[#142B4A] cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-slate-500">Processing</div>
                <div className="text-xl font-extrabold text-[#142B4A] tabular-nums mt-1">{metrics.processingOrdersCount}</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrderStatusFilter('in_transit');
                  setActiveTab('orders');
                }}
                className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-[#142B4A] cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-slate-500">Dispatched / Transit</div>
                <div className="text-xl font-extrabold text-[#F47B20] tabular-nums mt-1">{metrics.inTransitOrdersCount}</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrderStatusFilter('delivered');
                  setActiveTab('orders');
                }}
                className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-emerald-600 cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-slate-500">Delivered</div>
                <div className="text-xl font-extrabold text-emerald-700 tabular-nums mt-1">{metrics.deliveredOrdersCount}</div>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('earnings')}
                className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-emerald-600 cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-slate-500">Paid vs Unpaid POD</div>
                <div className="text-xl font-extrabold text-[#17202B] tabular-nums mt-1">
                  {metrics.paidOrdersCount} / {metrics.unpaidPodOrdersCount}
                </div>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('earnings')}
                className="bg-white rounded-2xl border border-slate-200 p-4 text-left hover:border-emerald-600 cursor-pointer"
              >
                <div className="text-[11px] font-semibold text-slate-500">Earned Commissions</div>
                <div className="text-xl font-extrabold text-emerald-700 tabular-nums mt-1">
                  {formatCurrency(metrics.earnedCommissions, currency)}
                </div>
                <div className="text-[10px] text-amber-700 font-semibold">
                  Pending POD: {formatCurrency(metrics.pendingCommissions, currency)}
                </div>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
              {/* Recent Registrations */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-[#17202B] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#142B4A]" />
                  <span>Recent Registrations</span>
                </h2>
                <div className="divide-y divide-slate-100">
                  {registeredUsers.slice(0, 6).map((u) => (
                    <div key={u.id} className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-900">{u.full_name}</div>
                        <div className="text-[11px] text-slate-500">{u.email || u.phone}</div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded bg-slate-100 font-bold uppercase text-[10px] text-slate-700">
                        {u.role}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent Transactions */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-[#17202B] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#F47B20]" />
                  <span>Recent Platform Transactions</span>
                </h2>
                {serverTransactions.length === 0 && orders.length === 0 ? (
                  <p className="text-slate-500 py-4">No transactions recorded yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {(serverTransactions.length > 0 ? serverTransactions : orders.map((o) => ({
                      id: o.id,
                      reference: o.order_number,
                      provider: o.payment_method,
                      purpose: 'order_checkout',
                      amountNgn: o.total_amount,
                      status: o.payment_status,
                      createdAt: o.created_at,
                    }))).slice(0, 6).map((tx) => (
                      <div key={tx.id} className="py-2.5 flex items-center justify-between">
                        <div>
                          <div className="font-mono font-bold text-[#142B4A]">{tx.reference}</div>
                          <div className="text-[11px] text-slate-500">
                            {tx.provider} • {tx.purpose}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-extrabold tabular-nums">{formatCurrency(tx.amountNgn, currency)}</div>
                          <span className="text-[10px] font-bold uppercase text-emerald-700">{tx.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. SELLERS MANAGEMENT */}
        {activeTab === 'sellers' && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search stores or cities..."
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredStores.map((store) => {
                const storeProducts = products.filter((p) => p.store_id === store.id);
                const storeSales = orders.reduce((sum, ord) => {
                  const matched = (ord.sub_orders || []).filter((so) => so.store_id === store.id);
                  return sum + matched.reduce((sSum, m) => sSum + m.subtotal, 0);
                }, 0);
                const subStatus = store.subscription?.status || 'pending';

                return (
                  <div key={store.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={store.logo_url || '/images/hero-marketplace.jpg'}
                          alt={store.name}
                          className="w-12 h-12 rounded-xl object-cover border border-slate-200"
                        />
                        <div>
                          <div className="font-extrabold text-sm text-[#17202B]">{store.name}</div>
                          <div className="text-slate-500">{store.location} • {store.contact_email || store.contact_phone}</div>
                          <Link
                            to={`/store/${store.slug}`}
                            className="text-[#142B4A] font-bold hover:underline inline-flex items-center gap-1 mt-0.5"
                          >
                            <span>/store/{store.slug}</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded text-[10px] font-extrabold uppercase ${
                          store.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {store.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <div>
                        <div className="text-slate-500">Products</div>
                        <div className="font-extrabold text-slate-900">{storeProducts.length}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Sales</div>
                        <div className="font-extrabold text-slate-900 tabular-nums">
                          {formatCurrency(storeSales, currency)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Subscription</div>
                        <div className="font-extrabold uppercase text-[#F47B20]">{subStatus}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {store.status !== 'active' && (
                        <button
                          type="button"
                          onClick={() => updateStore(store.id, { status: 'active', is_approved: true, is_verified: true })}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                        >
                          Approve / Reactivate
                        </button>
                      )}
                      {store.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => updateStore(store.id, { status: 'suspended' })}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                        >
                          Suspend Seller
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleManualActivateSub(store.id)}
                        className="px-3 py-1.5 rounded-lg border border-[#142B4A] text-[#142B4A] font-bold hover:bg-[#142B4A]/5 cursor-pointer"
                      >
                        Activate 30d Sub
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. PRODUCTS & CATEGORIES MANAGEMENT */}
        {activeTab === 'products' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-xs">
            <div className="lg:col-span-2 space-y-4">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search catalog products..."
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                />
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
                {filteredProducts.map((p) => (
                  <div key={p.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={p.images?.[0] || '/images/promo-electronics.jpg'}
                        alt={p.title}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="font-extrabold text-slate-900 truncate">{p.title}</div>
                        <div className="text-slate-500">
                          {p.category} • {formatCurrency(p.discount_price || p.price, currency)} • Stock: {p.stock}
                        </div>
                        <span
                          className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            p.is_approved && p.is_published
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {p.is_approved && p.is_published ? 'Approved & Live' : 'Pending / Rejected'}
                        </span>
                      </div>
                    </div>

                    {editingProdId === p.id ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          value={editProdPrice}
                          onChange={(e) => setEditProdPrice(e.target.value)}
                          className="w-24 px-2 py-1.5 rounded-lg border border-slate-300 font-bold"
                          placeholder="Price"
                        />
                        <input
                          type="number"
                          value={editProdStock}
                          onChange={(e) => setEditProdStock(e.target.value)}
                          className="w-16 px-2 py-1.5 rounded-lg border border-slate-300 font-bold"
                          placeholder="Stock"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            updateProduct(p.id, {
                              price: Number(editProdPrice) || p.price,
                              stock: Number(editProdStock) || p.stock,
                            });
                            setEditingProdId(null);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#142B4A] text-white font-bold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateProduct(p.id, { is_approved: true, is_published: true })}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => updateProduct(p.id, { is_approved: false, is_published: false })}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-white font-bold cursor-pointer"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProdId(p.id);
                            setEditProdPrice(String(p.price));
                            setEditProdStock(String(p.stock));
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProduct(p.id)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Category Manager */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
              <h3 className="text-sm font-extrabold text-[#17202B]">Manage Categories</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newCatName.trim()) return;
                  addCategory({
                    name: newCatName.trim(),
                    slug: slugifyStoreName(newCatName),
                    description: newCatDesc.trim() || `${newCatName.trim()} products`,
                    image_url: '/images/promo-electronics.jpg',
                    is_active: true,
                  });
                  setNewCatName('');
                  setNewCatDesc('');
                }}
                className="space-y-2.5"
              >
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="New category name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
                />
                <input
                  type="text"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="Short description"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-[#142B4A] text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Category</span>
                </button>
              </form>

              <div className="divide-y divide-slate-100">
                {categories.map((cat) => (
                  <div key={cat.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-800">{cat.name}</div>
                      <div className="text-[11px] text-slate-400">/{cat.slug}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateCategory(cat.id, { is_active: !cat.is_active })}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                          cat.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {cat.is_active ? 'Active' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCategory(cat.id)}
                        className="text-rose-600 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. ORDERS & DISPUTES */}
        {activeTab === 'orders' && (
          <div className="space-y-6 text-xs">
            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by order #, delivery code, customer name, or phone..."
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-bold"
              >
                <option value="all">All Orders ({orders.length})</option>
                <option value="pending_payment">New / Awaiting Confirmation ({metrics.pendingOrdersCount})</option>
                <option value="processing">Confirmed / Processing ({metrics.processingOrdersCount})</option>
                <option value="in_transit">Dispatched / In Transit ({metrics.inTransitOrdersCount})</option>
                <option value="delivered">Delivered ({metrics.deliveredOrdersCount})</option>
                <option value="unpaid">Unpaid POD ({metrics.unpaidPodOrdersCount})</option>
                <option value="paid">Paid &amp; Settled ({metrics.paidOrdersCount})</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {/* Quick Status Filter Pills */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'all', label: 'All Orders' },
                { id: 'pending_payment', label: 'New Orders' },
                { id: 'processing', label: 'Confirmed' },
                { id: 'in_transit', label: 'Dispatched' },
                { id: 'delivered', label: 'Delivered' },
                { id: 'unpaid', label: 'Unpaid POD' },
                { id: 'paid', label: 'Paid' },
                { id: 'cancelled', label: 'Cancelled' },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setOrderStatusFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition ${
                    orderStatusFilter === pill.id
                      ? 'bg-[#142B4A] text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {filteredOrders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-slate-500">
                  No orders match the current filter.
                </div>
              ) : (
                filteredOrders.map((ord) => {
                  const allItems = ord.sub_orders?.length
                    ? ord.sub_orders.flatMap((so) => so.items)
                    : ord.items || [];
                  const fullAddress =
                    typeof ord.shipping_address === 'string'
                      ? ord.shipping_address
                      : [
                          ord.shipping_address?.street,
                          ord.shipping_address?.city,
                          ord.shipping_address?.state,
                        ]
                          .filter(Boolean)
                          .join(', ');
                  const deliveryNote =
                    ord.delivery_instructions ||
                    (typeof ord.shipping_address === 'object' && ord.shipping_address !== null
                      ? ord.shipping_address.instructions
                      : undefined);
                  const cleanPhone = (ord.customer_phone || '').replace(/[^+\d]/g, '');
                  const whatsappPhone = cleanPhone.startsWith('0')
                    ? `234${cleanPhone.slice(1)}`
                    : cleanPhone.replace(/^\+/, '');

                  return (
                    <div key={ord.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                      {/* Header Row */}
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                        <div className="space-y-1">
                          <div className="font-extrabold text-sm text-[#142B4A] flex flex-wrap items-center gap-2">
                            <span className="font-mono">{ord.order_number}</span>
                            {ord.delivery_code && (
                              <span className="px-2 py-0.5 rounded bg-orange-50 border border-orange-200 text-[#F47B20] font-mono text-[11px]">
                                Delivery Code: {ord.delivery_code}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                ord.payment_status === 'paid'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {ord.payment_status === 'paid' ? 'PAID' : 'UNPAID (Pay After Delivery)'}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-[#17202B] text-[10px] font-bold uppercase">
                              {ord.status === 'pending_payment'
                                ? 'Awaiting Confirmation'
                                : ord.status.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Placed {new Date(ord.created_at).toLocaleString()}
                            {ord.confirmed_by ? ` • Payment confirmed by ${ord.confirmed_by}` : ''}
                          </div>
                        </div>

                        <div className="text-right">
                          <div className="text-[11px] text-slate-500 font-semibold">Total Payable Upon Delivery</div>
                          <div className="font-extrabold text-base text-[#142B4A] tabular-nums">
                            {formatCurrency(ord.total_amount, currency)}
                          </div>
                        </div>
                      </div>

                      {/* Customer Contact, Address & Ordered Items */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                        <div className="lg:col-span-5 bg-[#F3F5F8] rounded-xl p-3.5 space-y-2">
                          <div className="font-extrabold text-[#142B4A]">Customer &amp; Delivery Destination</div>
                          <div className="text-slate-800 font-bold">{ord.customer_name}</div>
                          <div className="flex flex-wrap items-center gap-2 text-slate-700">
                            <span className="font-mono font-semibold">{ord.customer_phone || 'No phone'}</span>
                            {cleanPhone && (
                              <>
                                <a
                                  href={`tel:${cleanPhone}`}
                                  className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[#142B4A] font-bold inline-flex items-center gap-1 hover:bg-slate-50"
                                >
                                  <Phone className="w-3 h-3 text-[#F47B20]" />
                                  <span>Call</span>
                                </a>
                                {whatsappPhone && (
                                  <a
                                    href={`https://wa.me/${whatsappPhone}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold inline-flex items-center gap-1 hover:bg-emerald-100"
                                  >
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                              </>
                            )}
                          </div>
                          {ord.customer_email && <div className="text-slate-500">{ord.customer_email}</div>}
                          <div className="flex items-start gap-1.5 text-slate-700 pt-1">
                            <MapPin className="w-3.5 h-3.5 text-[#F47B20] shrink-0 mt-0.5" />
                            <div>
                              <div>{fullAddress || 'Address not specified'}</div>
                              {deliveryNote && (
                                <div className="text-[11px] text-slate-500 mt-0.5">
                                  Instructions: {deliveryNote}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="lg:col-span-7 bg-slate-50 rounded-xl border border-slate-200 p-3.5 space-y-2">
                          <div className="font-extrabold text-[#142B4A]">
                            Ordered Products &amp; Quantities ({allItems.reduce((s, i) => s + i.quantity, 0)} unit(s))
                          </div>
                          <div className="divide-y divide-slate-200/70">
                            {allItems.map((item, idx) => {
                              const unitPrice = item.product.discount_price || item.product.price;
                              return (
                                <div key={`${ord.id}-item-${idx}`} className="py-1.5 flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <span className="font-bold text-slate-800">{item.product.title}</span>
                                    <span className="ml-2 px-1.5 py-0.5 rounded bg-white border border-slate-200 font-extrabold text-[#142B4A]">
                                      ×{item.quantity}
                                    </span>
                                  </div>
                                  <span className="font-bold text-[#142B4A] tabular-nums shrink-0">
                                    {formatCurrency(unitPrice * item.quantity, currency)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                          {(ord.sub_orders || []).length > 0 && (
                            <div className="pt-2 border-t border-slate-200/70 flex flex-wrap gap-2">
                              {ord.sub_orders!.map((so) => (
                                <span
                                  key={so.id}
                                  className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600"
                                >
                                  <strong className="text-[#142B4A]">{so.store_name}</strong> • {so.delivery_status}
                                  {so.tracking_number ? ` • ${so.tracking_number}` : ''}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Owner Action Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <div className="flex flex-wrap items-center gap-2">
                          {ord.status === 'pending_payment' && (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(ord.id, 'processing')}
                              className="px-3 py-1.5 rounded-lg bg-[#142B4A] hover:bg-[#0e2038] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Confirm Order</span>
                            </button>
                          )}
                          {ord.status !== 'in_transit' && ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(ord.id, 'in_transit')}
                              className="px-3 py-1.5 rounded-lg bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              <span>Mark Dispatched</span>
                            </button>
                          )}
                          {ord.status !== 'delivered' && ord.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(ord.id, 'delivered')}
                              className="px-3 py-1.5 rounded-lg border border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Package className="w-3.5 h-3.5" />
                              <span>Mark Delivered</span>
                            </button>
                          )}
                          {ord.payment_status !== 'paid' && ord.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => confirmPodOrderPayment(ord.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Confirm Payment Received (PAID)</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const conv = ensureOrderConversation(ord);
                              setFocusedConversationId(conv.id);
                              setActiveTab('messages');
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 text-[#142B4A] hover:bg-slate-50 font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>Message Customer</span>
                          </button>
                          {ord.status !== 'cancelled' && ord.payment_status !== 'paid' && (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(ord.id, 'cancelled')}
                              className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Cancel Order</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-semibold text-slate-500">Delivery Status:</span>
                          <select
                            value={ord.status === 'paid' ? 'processing' : ord.status}
                            onChange={(e) => updateOrderStatus(ord.id, e.target.value as any)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-bold"
                          >
                            <option value="pending_payment">Awaiting Confirmation</option>
                            <option value="processing">Confirmed / Processing</option>
                            <option value="in_transit">Dispatched / In Transit</option>
                            <option value="delivered">Delivered (Keeps UNPAID until confirmed)</option>
                            <option value="cancelled">Cancelled</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Disputes Resolution */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h3 className="text-sm font-extrabold text-[#17202B]">Disputes & Cancellations ({disputes.length})</h3>
              {disputes.length === 0 ? (
                <p className="text-slate-500">No open order disputes.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {disputes.map((d) => (
                    <div key={d.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="font-bold">{d.order_number} — {d.store_name}</div>
                        <div className="text-slate-500">{d.customer_name}: {d.reason}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold tabular-nums">{formatCurrency(d.amount, currency)}</span>
                        <select
                          value={d.status}
                          onChange={(e) => updateDisputeStatus(d.id, e.target.value as any)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
                        >
                          <option value="open">Open</option>
                          <option value="reviewing">Reviewing</option>
                          <option value="resolved">Resolved</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. SUBSCRIPTIONS MANAGEMENT */}
        {activeTab === 'subscriptions' && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-semibold text-slate-500">Active (₦500/month)</div>
                <div className="text-xl font-extrabold text-emerald-700 mt-1">
                  {stores.filter((s) => s.subscription?.status === 'active').length}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-semibold text-slate-500">Pending First Payment</div>
                <div className="text-xl font-extrabold text-amber-700 mt-1">
                  {stores.filter((s) => (s.subscription?.status || 'pending') === 'pending').length}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-semibold text-slate-500">Expired / Revoked</div>
                <div className="text-xl font-extrabold text-rose-700 mt-1">
                  {stores.filter((s) => s.subscription?.status === 'expired').length}
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-[11px] font-semibold text-slate-500">Suspended</div>
                <div className="text-xl font-extrabold text-slate-700 mt-1">
                  {stores.filter((s) => s.subscription?.status === 'suspended').length}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(['all', 'active', 'pending', 'expired', 'suspended'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSubFilter(f)}
                    className={`px-3.5 py-2 rounded-xl font-bold capitalize cursor-pointer ${
                      subFilter === f ? 'bg-[#142B4A] text-white' : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('pricing')}
                className="px-4 py-2 rounded-xl bg-[#F47B20] text-white font-bold cursor-pointer"
              >
                Edit Price ({formatCurrency(platformSettings.subscription_price_ngn, currency)}/month)
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="font-bold text-slate-700 shrink-0">Audit Note for Revoke Action:</label>
              <input
                type="text"
                value={revokeReasonInput}
                onChange={(e) => setRevokeReasonInput(e.target.value)}
                placeholder="Reason recorded in admin audit log when revoking access"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 focus:outline-none focus:border-[#142B4A]"
              />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="p-4">Store</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Next Renewal / Expiry</th>
                    <th className="p-4">Auto-Renew</th>
                    <th className="p-4">Payments</th>
                    <th className="p-4">Actions (Audit Logged)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubscriptions.map((store) => {
                    const sub = store.subscription;
                    const statusLabel = sub?.status || 'pending';
                    return (
                      <React.Fragment key={store.id}>
                        <tr>
                          <td className="p-4">
                            <div className="font-bold text-slate-900">{store.name}</div>
                            <div className="text-slate-500">{store.contact_email || store.contact_phone}</div>
                          </td>
                          <td className="p-4">
                            <span
                              className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] ${
                                statusLabel === 'active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : statusLabel === 'pending'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {statusLabel}
                            </span>
                          </td>
                          <td className="p-4">
                            {sub?.expires_at ? new Date(sub.expires_at).toLocaleDateString() : 'Not activated'}
                          </td>
                          <td className="p-4 font-semibold">{sub?.auto_renew ? 'Yes' : 'No'}</td>
                          <td className="p-4">
                            <button
                              type="button"
                              onClick={() =>
                                setSubHistoryStoreId((prev) => (prev === store.id ? null : store.id))
                              }
                              className="font-bold text-[#142B4A] hover:underline cursor-pointer"
                            >
                              {sub?.payment_history?.length || 0} record(s)
                            </button>
                          </td>
                          <td className="p-4 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => handleManualActivateSub(store.id)}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Grant +30d</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRevokeSub(store.id)}
                              className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Revoke</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSuspendSub(store.id)}
                              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                            >
                              Suspend
                            </button>
                          </td>
                        </tr>
                        {subHistoryStoreId === store.id && (
                          <tr className="bg-slate-50/70">
                            <td colSpan={6} className="p-4">
                              <div className="font-bold text-[#142B4A] mb-2">
                                Payment &amp; Access History — {store.name}
                              </div>
                              {!sub?.payment_history || sub.payment_history.length === 0 ? (
                                <p className="text-slate-500">No payments or manual adjustments recorded yet.</p>
                              ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                  {sub.payment_history.map((item) => (
                                    <div key={item.id} className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2">
                                      <div className="min-w-0">
                                        <div className="font-mono font-bold text-slate-800 truncate">{item.reference}</div>
                                        <div className="text-[11px] text-slate-500">
                                          {item.gateway} • {new Date(item.paid_at).toLocaleString()}
                                        </div>
                                        {item.note && <div className="text-[11px] text-slate-600">{item.note}</div>}
                                      </div>
                                      <div className="text-right shrink-0">
                                        <div className="font-bold tabular-nums">{formatCurrency(item.amount_ngn, currency)}</div>
                                        <span className="text-[10px] font-bold uppercase text-slate-600">{item.status}</span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* CUSTOMER MESSAGING INBOX */}
        {activeTab === 'messages' && (
          <AdminMessagingTab
            initialConversationId={focusedConversationId}
            onJumpToOrder={(orderNo) => {
              setSearchTerm(orderNo);
              setOrderStatusFilter('all');
              setActiveTab('orders');
            }}
          />
        )}

        {/* MARKETPLACE COMMISSIONS & EARNINGS LEDGER */}
        {activeTab === 'earnings' && <AdminEarningsTab />}

        {/* LOGISTICS & DISPATCH MANAGEMENT */}
        {activeTab === 'logistics' && <AdminLogisticsTab />}

        {/* SOCIAL MEDIA ADS CAMPAIGN MANAGER */}
        {activeTab === 'ads_manager' && <AdminAdsCampaignManager authToken={adminToken} canEditPricing />}

        {/* 6. WEBSITE DESIGN & CONTENT MANAGER */}
        {activeTab === 'cms' && <AdminCmsEditor adminToken={adminToken} />}

        {/* 6B. WEBSITE EXPERIENCE, POLICIES & ORDER ALERTS */}
        {activeTab === 'experience' && <AdminExperienceTab adminToken={adminToken} />}

        {/* 6C. CYBERSECURITY, VERIFICATION & FRAUD ALERTS */}
        {activeTab === 'cybersecurity' && <AdminCybersecurityTab adminToken={adminToken} />}

        {/* 7, 8, 9. GATEWAYS, SETTLEMENT BANKS, PRICING */}
        {activeTab === 'gateways' && <AdminFinanceGateways adminToken={adminToken} section="gateways" />}
        {activeTab === 'banks' && <AdminFinanceGateways adminToken={adminToken} section="banks" />}
        {activeTab === 'pricing' && <AdminFinanceGateways adminToken={adminToken} section="pricing" />}

        {/* 10. WHATSAPP & EMAIL AUTOMATION */}
        {activeTab === 'notifications' && <AdminNotifications adminToken={adminToken} />}

        {/* 11. STAFF PINS, PASSWORD CHANGE, AUDIT LOGS & SUPABASE SQL */}
        {activeTab === 'security' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
            {/* Staff PIN Manager */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-extrabold text-[#17202B] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#F47B20]" />
                <span>Staff Role PIN Access Control</span>
              </h3>
              <p className="text-slate-500">
                Assign encrypted PINs for Bookkeeper (/@admin), Money Checker (/$admin), and Ad Manager (/%admin). PINs are stored exclusively as salted scrypt hashes on the server.
              </p>
              <div className="space-y-3">
                {staffList.map((member) => (
                  <div key={member.id} className="p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">{member.name}</div>
                      <div className="text-[11px] text-slate-500">
                        Route: <code className="font-mono">{member.route}</code> • Status:{' '}
                        <strong className={member.hasPin ? 'text-emerald-700' : 'text-amber-700'}>
                          {member.hasPin ? 'PIN Configured' : 'Not Set'}
                        </strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        maxLength={12}
                        value={staffPins[member.role] || ''}
                        onChange={(e) => setStaffPins((prev) => ({ ...prev, [member.role]: e.target.value }))}
                        placeholder="New PIN (4-12 chars)"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 font-mono w-36"
                      />
                      <button
                        type="button"
                        onClick={() => handleUpdateStaffPin(member.role)}
                        className="px-3 py-1.5 rounded-lg bg-[#142B4A] text-white font-bold cursor-pointer"
                      >
                        Set PIN
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleChangeAdminPassword} className="pt-4 border-t border-slate-100 space-y-3">
                <h4 className="font-extrabold text-slate-900">Change Super Admin Password</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="password"
                    required
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    placeholder="Current password"
                    className="px-3 py-2 rounded-xl border border-slate-300"
                  />
                  <input
                    type="password"
                    required
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="New password (8+ chars)"
                    className="px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <button type="submit" className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold cursor-pointer">
                  Update Super Admin Password
                </button>
              </form>
            </div>

            {/* Security Audit Logs & Supabase Upgrade SQL */}
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#17202B] flex items-center gap-2">
                    <Database className="w-4 h-4 text-emerald-600" />
                    <span>Complete Supabase Setup &amp; Full SQL (55 Tables)</span>
                  </h3>
                  <div className="flex items-center gap-2">
                    <Link
                      to="/supabase-setup"
                      className="px-3 py-1.5 rounded-lg bg-[#142B4A] text-white font-bold flex items-center gap-1 hover:bg-[#1E3B63] transition-colors"
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>Open Paste &amp; Apply Setup</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(completeSchemaSql);
                        addToast('Complete 55-table SQL script copied!', 'success');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Full SQL</span>
                    </button>
                  </div>
                </div>
                <p className="text-slate-500">
                  Use the visual Paste &amp; Apply setup screen to input your Supabase Project URL and Anon Key, or copy the full 55-table non-destructive SQL script for your Supabase SQL Editor.
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-extrabold text-[#17202B] flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-[#142B4A]" />
                  <span>Server Security Audit Logs ({auditLogs.length})</span>
                </h3>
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
          </div>
        )}

        {activeTab === 'supabase' && (
          <div className="-my-6 -mx-2 sm:-mx-4">
            <SupabaseSetup />
          </div>
        )}
      </main>
    </div>
  );
}
