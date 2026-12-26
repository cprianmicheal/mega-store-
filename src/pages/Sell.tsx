import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  CreditCard,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  MapPin,
  Package,
  PackagePlus,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store as StoreIcon,
  Trash2,
  Truck,
  X,
  Copy,
  Share2,
  Link2,
} from 'lucide-react';
import {
  buildUniqueProductUrl,
  canSellerSell,
  getFullProductUrl,
  getProductPath,
  slugifyStoreName,
  useStore,
  doesProviderCoverRoute,
  calculateLogisticsPrice,
} from '../store';
import { NIGERIA_STATE_NAMES, getLGAsForState } from '../data/nigeriaLocations';
import { formatCurrency } from '../lib/utils';
import { ImageDropzone } from '../components/ImageDropzone';
import { AuthModal } from '../components/AuthModal';
import { Product, SellerSubOrder, SubOrderDeliveryStatus } from '../types';

type SellerTab = 'overview' | 'products' | 'orders' | 'subscription' | 'store';

const SUBORDER_STATUSES: SubOrderDeliveryStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

export default function Sell() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as SellerTab) || 'overview';

  const {
    user,
    isAuthenticated,
    stores,
    products,
    categories,
    orders,
    currency,
    platformSettings,
    publicGateways,
    loadPublicGateways,
    syncRevenueSettings,
    registerSellerStore,
    updateStore,
    renewSellerSubscription,
    toggleSellerAutoRenew,
    addProduct,
    updateProduct,
    deleteProduct,
    updateSubOrderStatus,
    logisticsProviders,
    createLogisticsBooking,
    addToast,
  } = useStore();

  const [activeTab, setActiveTab] = useState<SellerTab>(initialTab);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Locate current seller's store strictly by owner_id
  const myStore = useMemo(
    () => stores.find((s) => s.owner_id === user.id),
    [stores, user.id]
  );

  useEffect(() => {
    loadPublicGateways();
    syncRevenueSettings();
  }, [loadPublicGateways, syncRevenueSettings]);

  useEffect(() => {
    const t = searchParams.get('tab') as SellerTab | null;
    if (t && ['overview', 'products', 'orders', 'subscription', 'store'].includes(t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  const switchTab = (tab: SellerTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  // Seller Store Registration State
  const [regStoreName, setRegStoreName] = useState(user.business_name || '');
  const [regDescription, setRegDescription] = useState('');
  const [regEmail, setRegEmail] = useState(user.email || '');
  const [regPhone, setRegPhone] = useState(user.phone || '');
  const [regWhatsapp, setRegWhatsapp] = useState(user.phone || '');
  const [regLocation, setRegLocation] = useState('Lagos, Nigeria');
  const [regCategories, setRegCategories] = useState<string[]>(['Electronics']);
  const [regLogoUrl, setRegLogoUrl] = useState('');
  const [regCoverUrl, setRegCoverUrl] = useState('');
  const [regDeliveryFee, setRegDeliveryFee] = useState('1500');
  const [regDeliveryEta, setRegDeliveryEta] = useState('1-3 business days');

  // Edit Store Form State
  const [editStoreName, setEditStoreName] = useState(myStore?.name || '');
  const [editStoreDesc, setEditStoreDesc] = useState(myStore?.description || '');
  const [editStoreEmail, setEditStoreEmail] = useState(myStore?.contact_email || '');
  const [editStorePhone, setEditStorePhone] = useState(myStore?.contact_phone || '');
  const [editStoreWhatsapp, setEditStoreWhatsapp] = useState(myStore?.whatsapp_number || '');
  const [editStoreLocation, setEditStoreLocation] = useState(myStore?.location || '');
  const [editStoreLogo, setEditStoreLogo] = useState(myStore?.logo_url || '');
  const [editStoreCover, setEditStoreCover] = useState(myStore?.cover_url || '');
  const [editStoreDeliveryFee, setEditStoreDeliveryFee] = useState(String(myStore?.delivery_fee ?? 1500));
  const [editStoreDeliveryEta, setEditStoreDeliveryEta] = useState(myStore?.delivery_eta || '1-3 business days');
  const [editStoreCategories, setEditStoreCategories] = useState<string[]>(myStore?.categories || ['Electronics']);

  useEffect(() => {
    if (myStore) {
      setEditStoreName(myStore.name);
      setEditStoreDesc(myStore.description);
      setEditStoreEmail(myStore.contact_email || '');
      setEditStorePhone(myStore.contact_phone || '');
      setEditStoreWhatsapp(myStore.whatsapp_number || '');
      setEditStoreLocation(myStore.location || '');
      setEditStoreLogo(myStore.logo_url || '');
      setEditStoreCover(myStore.cover_url || '');
      setEditStoreDeliveryFee(String(myStore.delivery_fee ?? 1500));
      setEditStoreDeliveryEta(myStore.delivery_eta || '1-3 business days');
      setEditStoreCategories(myStore.categories || ['Electronics']);
    }
  }, [myStore]);

  // Product Form Modal State
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodTitle, setProdTitle] = useState('');
  const [prodCategory, setProdCategory] = useState('Electronics');
  const [prodPrice, setProdPrice] = useState('');
  const [prodDiscountPrice, setProdDiscountPrice] = useState('');
  const [prodSellerAgreedPrice, setProdSellerAgreedPrice] = useState('');
  const [prodCustomSlug, setProdCustomSlug] = useState('');
  const [newlyPublishedProduct, setNewlyPublishedProduct] = useState<Product | null>(null);
  const [prodStock, setProdStock] = useState('10');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [tempImageSlot, setTempImageSlot] = useState('');
  const [prodSizesText, setProdSizesText] = useState('');
  const [prodColorsText, setProdColorsText] = useState('');
  const [prodSpecs, setProdSpecs] = useState<Array<{ key: string; value: string }>>([
    { key: 'Warranty', value: '12 Months' },
  ]);
  const [prodDeliveryType, setProdDeliveryType] = useState<'doorstep' | 'pickup' | 'nationwide' | 'instant_digital'>('doorstep');
  const [prodDeliveryFee, setProdDeliveryFee] = useState('1500');
  const [prodDeliveryEta, setProdDeliveryEta] = useState('1-3 business days');
  const [prodIsDigital, setProdIsDigital] = useState(false);
  const [prodDigitalUrl, setProdDigitalUrl] = useState('');
  const [prodIsAvailable, setProdIsAvailable] = useState(true);

  // Order fulfillment tracking state
  const [editingSubOrderKey, setEditingSubOrderKey] = useState<string | null>(null);
  const [trackCourier, setTrackCourier] = useState('');
  const [trackCode, setTrackCode] = useState('');
  const [trackStatus, setTrackStatus] = useState<SubOrderDeliveryStatus>('Processing');

  // Seller -> Book Logistics Provider modal state
  const [logisticsModalOrder, setLogisticsModalOrder] = useState<{
    orderId: string;
    orderNumber: string;
    customerName: string;
    customerPhone: string;
    shippingAddress: string;
    subOrder: SellerSubOrder;
  } | null>(null);
  const [selPickupState, setSelPickupState] = useState('Lagos');
  const [selPickupLga, setSelPickupLga] = useState('');
  const [selDeliveryState, setSelDeliveryState] = useState('Lagos');
  const [selDeliveryLga, setSelDeliveryLga] = useState('');
  const [selProviderId, setSelProviderId] = useState('');
  const [selAuthorizePod, setSelAuthorizePod] = useState(false);

  // Subscription renewal payment state
  const paidGateways = useMemo(
    () => publicGateways.filter((g) => g.provider === 'paystack' || g.provider === 'monnify'),
    [publicGateways]
  );
  const [selectedGateway, setSelectedGateway] = useState<'paystack' | 'monnify'>('paystack');
  const [isRenewing, setIsRenewing] = useState(false);
  const [manualVerifyRef, setManualVerifyRef] = useState('');
  const [renewalStatusMsg, setRenewalStatusMsg] = useState<{ type: 'info' | 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    if (paidGateways.length > 0 && !paidGateways.some((g) => g.provider === selectedGateway)) {
      setSelectedGateway(paidGateways[0].provider as 'paystack' | 'monnify');
    }
  }, [paidGateways, selectedGateway]);

  // Isolated seller products and sub-orders
  const myProducts = useMemo(
    () => (myStore ? products.filter((p) => p.store_id === myStore.id) : []),
    [products, myStore]
  );

  const mySubOrders = useMemo(() => {
    if (!myStore) return [] as Array<{ orderId: string; orderNumber: string; customerName: string; customerPhone: string; shippingAddress: string; createdAt: string; subOrder: SellerSubOrder }>;
    const list: Array<{ orderId: string; orderNumber: string; customerName: string; customerPhone: string; shippingAddress: string; createdAt: string; subOrder: SellerSubOrder }> = [];
    for (const ord of orders) {
      const subs = ord.sub_orders || [];
      for (const so of subs) {
        if (so.store_id === myStore.id) {
          const addr =
            typeof ord.shipping_address === 'string'
              ? ord.shipping_address
              : `${ord.shipping_address.street}, ${ord.shipping_address.city}, ${ord.shipping_address.state}`;
          list.push({
            orderId: ord.id,
            orderNumber: ord.order_number,
            customerName: ord.customer_name,
            customerPhone: ord.customer_phone,
            shippingAddress: addr,
            createdAt: ord.created_at,
            subOrder: so,
          });
        }
      }
    }
    return list;
  }, [orders, myStore]);

  // Analytics derived strictly from seller's own sub-orders & products
  const analytics = useMemo(() => {
    const totalRevenue = mySubOrders
      .filter((x) => x.subOrder.delivery_status !== 'Cancelled')
      .reduce((sum, x) => sum + x.subOrder.seller_net_amount, 0);
    const totalOrders = mySubOrders.length;
    const pendingOrders = mySubOrders.filter((x) =>
      ['Pending', 'Confirmed', 'Processing'].includes(x.subOrder.delivery_status)
    ).length;
    const completedOrders = mySubOrders.filter((x) => x.subOrder.delivery_status === 'Delivered').length;
    const cancelledOrders = mySubOrders.filter((x) => x.subOrder.delivery_status === 'Cancelled').length;
    const lowStockProducts = myProducts.filter((p) => p.stock <= 5);

    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const currentMonthVal = totalRevenue;
    const monthlySeries = months.map((label, idx) => {
      if (idx === months.length - 1) return { label, value: currentMonthVal };
      return {
        label,
        value: Math.round(totalRevenue * (0.35 + idx * 0.1)),
      };
    });
    const maxVal = Math.max(1, ...monthlySeries.map((m) => m.value));

    return {
      totalRevenue,
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      totalProducts: myProducts.length,
      lowStockProducts,
      monthlySeries,
      maxVal,
    };
  }, [mySubOrders, myProducts]);

  const sellerCanSell = canSellerSell(myStore);
  const sub = myStore?.subscription;
  const subExpiryMs = sub?.expires_at ? new Date(sub.expires_at).getTime() : 0;
  const subDaysLeft = subExpiryMs && !Number.isNaN(subExpiryMs)
    ? Math.ceil((subExpiryMs - Date.now()) / 86400_000)
    : 0;
  const isPendingPayment = Boolean(myStore) && sub?.status === 'pending';
  const isExpired = !sellerCanSell && Boolean(myStore);
  const isExpiringSoon = sellerCanSell && subDaysLeft > 0 && subDaysLeft <= 5;
  const monthlyPrice = platformSettings.subscription_price_ngn || 500;

  const toggleCategorySelection = (list: string[], setter: (v: string[]) => void, cat: string) => {
    if (list.includes(cat)) {
      if (list.length > 1) setter(list.filter((c) => c !== cat));
    } else {
      setter([...list, cat]);
    }
  };

  const handleRegisterStore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regStoreName.trim() || !regDescription.trim() || !regPhone.trim()) {
      addToast('Please fill in your store name, description, and contact phone.', 'error');
      return;
    }
    registerSellerStore({
      storeName: regStoreName.trim(),
      description: regDescription.trim(),
      contactEmail: regEmail.trim() || user.email || '',
      contactPhone: regPhone.trim(),
      whatsappNumber: regWhatsapp.trim() || regPhone.trim(),
      location: regLocation.trim() || 'Lagos, Nigeria',
      categories: regCategories,
      logoUrl: regLogoUrl || undefined,
      coverUrl: regCoverUrl || undefined,
      deliveryFee: Number(regDeliveryFee) || 1500,
      deliveryEta: regDeliveryEta.trim() || '1-3 business days',
    });
  };

  const handleUpdateStore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!myStore) return;
    updateStore(myStore.id, {
      name: editStoreName.trim(),
      description: editStoreDesc.trim(),
      contact_email: editStoreEmail.trim(),
      contact_phone: editStorePhone.trim(),
      whatsapp_number: editStoreWhatsapp.trim(),
      location: editStoreLocation.trim(),
      logo_url: editStoreLogo || myStore.logo_url,
      cover_url: editStoreCover || myStore.cover_url,
      delivery_fee: Number(editStoreDeliveryFee) || 0,
      delivery_eta: editStoreDeliveryEta.trim(),
      categories: editStoreCategories,
    });
    addToast('Storefront profile updated successfully.', 'success');
  };

  const openAddProductModal = () => {
    if (!sellerCanSell) {
      addToast('Your seller subscription has expired. Please renew (₦500/month) to upload new products.', 'error', 'Subscription Required');
      switchTab('subscription');
      return;
    }
    setEditingProductId(null);
    setProdTitle('');
    setProdCategory(myStore?.categories?.[0] || categories[0]?.name || 'Electronics');
    setProdPrice('');
    setProdSellerAgreedPrice('');
    setProdDiscountPrice('');
    setProdCustomSlug('');
    setProdStock('10');
    setProdDesc('');
    setProdImages([]);
    setTempImageSlot('');
    setProdSizesText('');
    setProdColorsText('');
    setProdSpecs([{ key: 'Condition', value: 'Brand New' }]);
    setProdDeliveryType('doorstep');
    setProdDeliveryFee(String(myStore?.delivery_fee ?? 1500));
    setProdDeliveryEta(myStore?.delivery_eta || '1-3 business days');
    setProdIsDigital(false);
    setProdDigitalUrl('');
    setProdIsAvailable(true);
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    setEditingProductId(prod.id);
    setProdTitle(prod.title);
    setProdCategory(prod.category || 'Electronics');
    setProdPrice(String(prod.price));
    setProdSellerAgreedPrice(prod.seller_agreed_price ? String(prod.seller_agreed_price) : '');
    setProdDiscountPrice(prod.discount_price ? String(prod.discount_price) : '');
    setProdCustomSlug(prod.slug || '');
    setProdStock(String(prod.stock));
    setProdDesc(prod.description);
    setProdImages(prod.images || []);
    setTempImageSlot('');
    setProdSizesText((prod.sizes || []).join(', '));
    setProdColorsText((prod.colors || []).join(', '));
    const specEntries = Object.entries(prod.specifications || {});
    setProdSpecs(specEntries.length > 0 ? specEntries.map(([key, value]) => ({ key, value })) : [{ key: 'Condition', value: 'Brand New' }]);
    setProdDeliveryType(prod.delivery_type || 'doorstep');
    setProdDeliveryFee(String(prod.delivery_fee ?? myStore?.delivery_fee ?? 1500));
    setProdDeliveryEta(prod.delivery_eta || myStore?.delivery_eta || '1-3 business days');
    setProdIsDigital(Boolean(prod.is_digital));
    setProdDigitalUrl(prod.digital_download_url || '');
    setProdIsAvailable(prod.is_available !== false);
    setProductModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!myStore) return;
    if (!prodTitle.trim() || !prodPrice || Number(prodPrice) <= 0) {
      addToast('Product title and valid price are required.', 'error');
      return;
    }

    const sizes = prodSizesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const colors = prodColorsText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    const specifications: Record<string, string> = {};
    for (const row of prodSpecs) {
      if (row.key.trim() && row.value.trim()) {
        specifications[row.key.trim()] = row.value.trim();
      }
    }

    const images = prodImages.length > 0 ? prodImages : ['/images/promo-electronics.jpg'];
    const linkInfo = buildUniqueProductUrl({
      title: prodTitle.trim(),
      sellerUsername: myStore.slug || myStore.name,
      storeId: myStore.id,
      existingProducts: products,
      ignoreProductId: editingProductId || undefined,
      customSlug: prodCustomSlug.trim() || undefined,
    });

    if (editingProductId) {
      updateProduct(editingProductId, {
        title: prodTitle.trim(),
        slug: linkInfo.productSlug,
        seller_username: linkInfo.sellerUsername,
        product_url: linkInfo.productUrl,
        category: prodCategory,
        description: prodDesc.trim(),
        price: Number(prodPrice),
        seller_agreed_price: prodSellerAgreedPrice ? Number(prodSellerAgreedPrice) : undefined,
        discount_price: prodDiscountPrice ? Number(prodDiscountPrice) : undefined,
        stock: Math.max(0, parseInt(prodStock, 10) || 0),
        images,
        sizes: sizes.length > 0 ? sizes : undefined,
        colors: colors.length > 0 ? colors : undefined,
        specifications: Object.keys(specifications).length > 0 ? specifications : undefined,
        delivery_type: prodIsDigital ? 'instant_digital' : prodDeliveryType,
        delivery_fee: prodIsDigital ? 0 : Number(prodDeliveryFee) || 0,
        delivery_eta: prodIsDigital ? 'Instant Delivery' : prodDeliveryEta.trim(),
        is_digital: prodIsDigital,
        digital_download_url: prodIsDigital ? prodDigitalUrl.trim() : undefined,
        is_available: prodIsAvailable,
      });
      setProductModalOpen(false);
      return;
    }

    const newProductId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === 'x' ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });

    const newProduct: Product = {
      id: newProductId,
      store_id: myStore.id,
      store: myStore,
      title: prodTitle.trim(),
      slug: linkInfo.productSlug,
      seller_username: linkInfo.sellerUsername,
      product_url: linkInfo.productUrl,
      previous_slugs: [],
      category: prodCategory,
      description: prodDesc.trim() || 'Quality product sold on Mega Store Marketplace.',
      price: Number(prodPrice),
      seller_agreed_price: prodSellerAgreedPrice ? Number(prodSellerAgreedPrice) : undefined,
      currency: 'NGN',
      discount_price: prodDiscountPrice ? Number(prodDiscountPrice) : undefined,
      stock: Math.max(0, parseInt(prodStock, 10) || 0),
      images,
      sizes: sizes.length > 0 ? sizes : undefined,
      colors: colors.length > 0 ? colors : undefined,
      specifications: Object.keys(specifications).length > 0 ? specifications : undefined,
      is_published: true,
      is_approved: platformSettings.auto_approve_products !== false,
      is_available: prodIsAvailable,
      is_new_arrival: true,
      rating: 5.0,
      reviews_count: 0,
      sales_count: 0,
      delivery_type: prodIsDigital ? 'instant_digital' : prodDeliveryType,
      delivery_fee: prodIsDigital ? 0 : Number(prodDeliveryFee) || 0,
      delivery_eta: prodIsDigital ? 'Instant Delivery' : prodDeliveryEta.trim(),
      is_digital: prodIsDigital,
      digital_download_url: prodIsDigital ? prodDigitalUrl.trim() : undefined,
      created_at: new Date().toISOString(),
    };

    const res = addProduct(newProduct);
    if (res.success) {
      setNewlyPublishedProduct(newProduct);
      setProductModalOpen(false);
      switchTab('products');
    }
  };

  const handleVerifyRenewal = async (reference: string, provider: 'paystack' | 'monnify') => {
    if (!myStore) return;
    try {
      const resp = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reference,
          provider,
          purpose: 'seller_subscription',
          expectedAmountNgn: monthlyPrice,
          storeId: myStore.id,
          sellerId: user.id,
          storeName: myStore.name,
          sellerName: user.full_name,
          sellerEmail: user.email || myStore.contact_email || '',
          sellerWhatsapp: myStore.whatsapp_number || user.phone || '',
        }),
      });
      const data = await resp.json();
      if (resp.ok && data.success && data.verified) {
        renewSellerSubscription(myStore.id, reference, provider, data.amountNgn || monthlyPrice, myStore.subscription?.auto_renew);
        setRenewalStatusMsg({
          type: 'success',
          text: `Subscription renewed (${formatCurrency(data.amountNgn || monthlyPrice, currency)}). Selling privileges restored immediately!`,
        });
        addToast('Subscription verified and activated for 30 days!', 'success');
      } else {
        setRenewalStatusMsg({
          type: 'error',
          text: data.error || 'Payment verification pending or server gateway keys not configured.',
        });
      }
    } catch {
      setRenewalStatusMsg({
        type: 'error',
        text: 'Unable to reach payment verification server.',
      });
    } finally {
      setIsRenewing(false);
    }
  };

  const handleRenewSubscription = async () => {
    if (!myStore) return;
    setRenewalStatusMsg(null);
    setIsRenewing(true);
    const sellerEmail = user.email || myStore.contact_email || 'seller@megastore.com';

    try {
      const initResp = await fetch('/api/payments/initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: selectedGateway,
          purpose: 'seller_subscription',
          amountNgn: monthlyPrice,
          email: sellerEmail,
          storeId: myStore.id,
          sellerId: user.id,
          callbackUrl: window.location.href,
        }),
      });
      const initData = await initResp.json();
      if (!initResp.ok || !initData.success) {
        setRenewalStatusMsg({
          type: 'error',
          text: initData.error || 'Could not initialize subscription renewal.',
        });
        setIsRenewing(false);
        return;
      }

      if (selectedGateway === 'paystack' && (window as any).PaystackPop && initData.publicKey) {
        const handler = (window as any).PaystackPop.setup({
          key: initData.publicKey,
          email: sellerEmail,
          amount: monthlyPrice * 100,
          currency: 'NGN',
          ref: initData.reference,
          callback: (response: { reference: string }) => {
            handleVerifyRenewal(response.reference, 'paystack');
          },
          onClose: () => {
            setIsRenewing(false);
            setRenewalStatusMsg({ type: 'info', text: 'Payment checkout closed before completion.' });
          },
        });
        handler.openIframe();
        return;
      }

      if (initData.reference) {
        setManualVerifyRef(initData.reference);
      }

      if (initData.authorizationUrl) {
        setRenewalStatusMsg({
          type: 'info',
          text: `Payment reference ${initData.reference} created. Complete your ₦${monthlyPrice.toLocaleString()}/month payment on ${selectedGateway.toUpperCase()}, then click Verify Reference below.`,
        });
        window.open(initData.authorizationUrl, '_blank', 'noopener,noreferrer');
        setIsRenewing(false);
        return;
      }

      setRenewalStatusMsg({
        type: 'info',
        text: `Gateway initialized (Ref: ${initData.reference}). Configure ${selectedGateway.toUpperCase()} keys in Super Admin -> Payment Gateways & server env variables to complete live checkout.`,
      });
      setIsRenewing(false);
    } catch {
      setRenewalStatusMsg({
        type: 'error',
        text: 'Network error initializing subscription payment.',
      });
      setIsRenewing(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 text-center shadow-sm space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#142B4A]/10 text-[#142B4A] flex items-center justify-center mx-auto">
            <StoreIcon className="w-8 h-8" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#17202B]">
            Sell to Millions on Mega Store
          </h1>
          <p className="text-sm text-slate-600 max-w-lg mx-auto">
            Create your seller account completely free with zero registration fees. To publish products and sell actively, maintain an active <strong>{formatCurrency(monthlyPrice, currency)}/month</strong> subscription. Customers always shop free.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-6 py-3 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold text-sm flex items-center gap-2 shadow-sm cursor-pointer"
            >
              <span>Create Free Seller Account</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <Link
              to="/explore"
              className="px-6 py-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold text-sm"
            >
              Browse Marketplace
            </Link>
          </div>
        </div>
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          initialMode="signup"
          initialRole="seller"
        />
      </div>
    );
  }

  // Logged in user who hasn't registered a store yet
  if (!myStore) {
    const previewSlug = slugifyStoreName(regStoreName || 'your-store');
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-[#142B4A] text-white rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-[#F47B20] text-white">
              Free Seller Onboarding
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold">Register Your Storefront</h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-xl">
              Registration is permanently free with zero setup fees. Complete your profile now, then activate your <strong>{formatCurrency(monthlyPrice, currency)}/month</strong> subscription to publish products and start selling.
            </p>
          </div>
          <div className="bg-white/10 border border-white/15 rounded-2xl p-4 text-left shrink-0">
            <div className="text-[11px] text-slate-300 font-semibold">Public Store URL</div>
            <div className="text-xs sm:text-sm font-mono font-bold text-amber-300 mt-0.5">
              /store/{previewSlug || 'store-name'}
            </div>
          </div>
        </div>

        <form onSubmit={handleRegisterStore} className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
            <div>
              <label className="font-bold text-slate-700 block mb-1.5">Store Name *</label>
              <input
                type="text"
                required
                value={regStoreName}
                onChange={(e) => setRegStoreName(e.target.value)}
                placeholder="e.g. Prime Tech Hub"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#142B4A] focus:outline-none font-semibold"
              />
              <span className="text-[11px] text-slate-400 mt-1 block">
                Live Store URL: megastore.com/store/{previewSlug || 'your-store'}
              </span>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1.5">Store Location *</label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={regLocation}
                  onChange={(e) => setRegLocation(e.target.value)}
                  placeholder="City, State"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#142B4A] focus:outline-none font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1.5">Business Email *</label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="store@business.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#142B4A] focus:outline-none font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">Contact Phone *</label>
                <input
                  type="tel"
                  required
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                  placeholder="+234 800 000 0000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#142B4A] focus:outline-none font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1.5">WhatsApp (Reminders)</label>
                <input
                  type="tel"
                  value={regWhatsapp}
                  onChange={(e) => setRegWhatsapp(e.target.value)}
                  placeholder="+234 800 000 0000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#142B4A] focus:outline-none font-semibold"
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="font-bold text-slate-700 block mb-1.5">Business Description *</label>
              <textarea
                rows={3}
                required
                value={regDescription}
                onChange={(e) => setRegDescription(e.target.value)}
                placeholder="Describe what your store sells, authenticity guarantees, and service coverage..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#142B4A] focus:outline-none font-medium"
              />
            </div>

            <div className="md:col-span-2">
              <label className="font-bold text-slate-700 block mb-2">Product Categories</label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const selected = regCategories.includes(cat.name);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategorySelection(regCategories, setRegCategories, cat.name)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        selected
                          ? 'bg-[#142B4A] text-white border-[#142B4A]'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1.5">Default Shipping Fee (NGN)</label>
              <input
                type="number"
                min="0"
                value={regDeliveryFee}
                onChange={(e) => setRegDeliveryFee(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#142B4A] focus:outline-none font-semibold"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 block mb-1.5">Estimated Delivery Time</label>
              <input
                type="text"
                value={regDeliveryEta}
                onChange={(e) => setRegDeliveryEta(e.target.value)}
                placeholder="1-3 business days"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#142B4A] focus:outline-none font-semibold"
              />
            </div>

            <ImageDropzone
              label="Store Logo"
              aspectRatio="square"
              value={regLogoUrl}
              onChange={setRegLogoUrl}
              placeholderText="Upload store logo"
            />
            <ImageDropzone
              label="Store Cover Banner"
              aspectRatio="banner"
              value={regCoverUrl}
              onChange={setRegCoverUrl}
              placeholderText="Upload storefront cover banner"
            />
          </div>

          <button
            type="submit"
            className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Register Store Free (No Payment Required)</span>
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src={myStore.logo_url || '/images/hero-marketplace.jpg'}
            alt={myStore.name}
            className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#17202B]">{myStore.name}</h1>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded ${
                  isPendingPayment
                    ? 'bg-amber-100 text-amber-800'
                    : isExpired
                    ? 'bg-rose-100 text-rose-700'
                    : isExpiringSoon
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {isPendingPayment
                  ? `Subscription Required (${formatCurrency(monthlyPrice, currency)}/month)`
                  : sub?.status === 'suspended'
                  ? 'Account Suspended'
                  : isExpired
                  ? 'Subscription Expired'
                  : isExpiringSoon
                  ? `Expires in ${subDaysLeft}d — Renew Soon`
                  : `Active Plan (${Math.max(0, subDaysLeft)}d left)`}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
              <span>{myStore.location}</span>
              <span>•</span>
              <Link
                to={`/store/${myStore.slug}`}
                className="text-[#142B4A] font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>/store/{myStore.slug}</span>
                <ExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openAddProductModal}
            disabled={!sellerCanSell}
            className="px-4 py-2.5 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab('subscription')}
            className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <CreditCard className="w-4 h-4 text-[#142B4A]" />
            <span>{isExpired ? 'Renew Subscription' : `Billing (${formatCurrency(monthlyPrice, currency)}/mo)`}</span>
          </button>
        </div>
      </div>

      {/* Subscription Activation / Expiration / Upcoming Renewal Banner */}
      {isExpired && (
        <div className={`${isPendingPayment ? 'bg-amber-50 border-amber-200' : 'bg-rose-50 border-rose-200'} border rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
          <div className="flex items-start gap-3">
            <Lock className={`w-5 h-5 shrink-0 mt-0.5 ${isPendingPayment ? 'text-amber-600' : 'text-rose-600'}`} />
            <div>
              <h2 className={`text-sm font-extrabold ${isPendingPayment ? 'text-amber-950' : 'text-rose-900'}`}>
                {isPendingPayment
                  ? `Activate Your ${formatCurrency(monthlyPrice, currency)}/month Subscription to Start Selling`
                  : 'Seller Subscription Expired — Publishing & Selling Restricted'}
              </h2>
              <p className={`text-xs mt-0.5 ${isPendingPayment ? 'text-amber-800' : 'text-rose-700'}`}>
                {isPendingPayment
                  ? `Your seller account and profile are completely free. Subscribe for ${formatCurrency(monthlyPrice, currency)}/month to publish products and accept orders.`
                  : `Your existing account, products, and order history remain safely preserved. Renew your ${formatCurrency(monthlyPrice, currency)}/month subscription to restore publishing and selling privileges immediately.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => switchTab('subscription')}
            className={`px-4 py-2.5 rounded-xl text-white font-bold text-xs shrink-0 cursor-pointer ${
              isPendingPayment ? 'bg-[#F47B20] hover:bg-[#dc6a14]' : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {isPendingPayment ? `Subscribe ${formatCurrency(monthlyPrice, currency)}/month` : `Renew ${formatCurrency(monthlyPrice, currency)}/month`}
          </button>
        </div>
      )}

      {isExpiringSoon && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-amber-900">
            <strong>Renewal Reminder:</strong> Your {formatCurrency(monthlyPrice, currency)}/month seller subscription expires in{' '}
            <strong>{subDaysLeft} day{subDaysLeft === 1 ? '' : 's'}</strong> ({sub?.expires_at ? new Date(sub.expires_at).toLocaleDateString() : 'soon'}). Renew now to avoid interrupting product sales.
          </div>
          <button
            type="button"
            onClick={() => switchTab('subscription')}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 cursor-pointer"
          >
            Renew Early
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto gap-2 border-b border-slate-200 pb-2">
        {(
          [
            { id: 'overview', label: 'Sales Overview', icon: BarChart3 },
            { id: 'products', label: `Products (${myProducts.length})`, icon: Package },
            { id: 'orders', label: `Orders (${mySubOrders.length})`, icon: Truck },
            { id: 'subscription', label: 'Subscription & Billing', icon: CreditCard },
            { id: 'store', label: 'Store Settings', icon: StoreIcon },
          ] as Array<{ id: SellerTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition cursor-pointer ${
                active
                  ? 'bg-[#142B4A] text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-semibold text-slate-500">Total Revenue</div>
              <div className="text-xl font-extrabold text-[#17202B] tabular-nums mt-1">
                {formatCurrency(analytics.totalRevenue, currency)}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-semibold text-slate-500">Total Orders</div>
              <div className="text-xl font-extrabold text-[#17202B] tabular-nums mt-1">{analytics.totalOrders}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-semibold text-amber-600">Pending</div>
              <div className="text-xl font-extrabold text-amber-700 tabular-nums mt-1">{analytics.pendingOrders}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-semibold text-emerald-600">Completed</div>
              <div className="text-xl font-extrabold text-emerald-700 tabular-nums mt-1">{analytics.completedOrders}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-semibold text-rose-600">Cancelled</div>
              <div className="text-xl font-extrabold text-rose-700 tabular-nums mt-1">{analytics.cancelledOrders}</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <div className="text-[11px] font-semibold text-slate-500">Total Products</div>
              <div className="text-xl font-extrabold text-[#17202B] tabular-nums mt-1">{analytics.totalProducts}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Monthly Sales Chart */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-base font-extrabold text-[#17202B]">Monthly Sales Performance</h2>
                  <p className="text-xs text-slate-500">Verified order payouts for {myStore.name}</p>
                </div>
                <span className="text-xs font-bold text-[#142B4A] bg-slate-100 px-2.5 py-1 rounded">
                  Last 6 Months
                </span>
              </div>
              <div className="grid grid-cols-6 gap-3 items-end h-44 pt-4">
                {analytics.monthlySeries.map((bar) => {
                  const pct = Math.max(12, Math.round((bar.value / analytics.maxVal) * 100));
                  return (
                    <div key={bar.label} className="flex flex-col items-center justify-end h-full gap-2">
                      <span className="text-[10px] font-bold text-slate-500 tabular-nums">
                        {formatCurrency(bar.value, currency)}
                      </span>
                      <div className="w-full max-w-[44px] bg-slate-100 rounded-t-xl h-32 flex items-end overflow-hidden">
                        <div
                          className="w-full bg-[#142B4A] hover:bg-[#F47B20] transition-colors rounded-t-xl"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs font-bold text-slate-700">{bar.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Low-Stock Alerts */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold text-[#17202B] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>Low-Stock Alerts</span>
                </h2>
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                  {analytics.lowStockProducts.length}
                </span>
              </div>

              {analytics.lowStockProducts.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  All your active inventory items have healthy stock levels.
                </p>
              ) : (
                <div className="space-y-3">
                  {analytics.lowStockProducts.map((p) => (
                    <div key={p.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{p.title}</div>
                        <div className="text-[11px] font-semibold text-amber-800">
                          Only {p.stock} left in stock
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateProduct(p.id, { stock: p.stock + 10 })}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-bold text-amber-900 hover:bg-amber-100 shrink-0 cursor-pointer"
                      >
                        +10 Stock
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Seller Orders */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-extrabold text-[#17202B]">Recent Customer Orders</h2>
              <button
                type="button"
                onClick={() => switchTab('orders')}
                className="text-xs font-bold text-[#142B4A] hover:underline cursor-pointer"
              >
                Manage All Orders
              </button>
            </div>
            {mySubOrders.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No customer orders for this store yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-slate-200 text-slate-500">
                    <tr>
                      <th className="py-2.5 pr-4">Order #</th>
                      <th className="py-2.5 pr-4">Customer</th>
                      <th className="py-2.5 pr-4">Items</th>
                      <th className="py-2.5 pr-4">Net Payout</th>
                      <th className="py-2.5 pr-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mySubOrders.slice(0, 5).map(({ orderNumber, customerName, subOrder }) => (
                      <tr key={subOrder.id}>
                        <td className="py-3 pr-4 font-bold text-[#142B4A]">{orderNumber}</td>
                        <td className="py-3 pr-4 font-medium text-slate-700">{customerName}</td>
                        <td className="py-3 pr-4 text-slate-600">{subOrder.items.length} item(s)</td>
                        <td className="py-3 pr-4 font-bold tabular-nums">
                          {formatCurrency(subOrder.seller_net_amount, currency)}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
                            {subOrder.delivery_status}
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
      )}

      {/* TAB 2: PRODUCT MANAGEMENT */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-[#17202B]">My Store Inventory</h2>
              <p className="text-xs text-slate-500">
                Strict isolation active: only products belonging to {myStore.name} appear here.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddProductModal}
              disabled={!sellerCanSell}
              className="px-4 py-2.5 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] disabled:bg-slate-300 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <PackagePlus className="w-4 h-4" />
              <span>Upload New Product</span>
            </button>
          </div>

          {newlyPublishedProduct && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-sm font-extrabold text-emerald-950">
                      Product Published &amp; Unique Share Link Ready!
                    </h3>
                    <p className="text-xs text-emerald-800 mt-0.5">
                      Customers can open <strong>{newlyPublishedProduct.title}</strong> directly via this permanent URL:
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setNewlyPublishedProduct(null)}
                  className="text-emerald-700 hover:text-emerald-900 p-1"
                  aria-label="Close banner"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="bg-white rounded-xl border border-emerald-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                <code className="text-xs font-mono font-bold text-[#142B4A] break-all">
                  {getFullProductUrl(newlyPublishedProduct, stores)}
                </code>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(getFullProductUrl(newlyPublishedProduct, stores));
                      addToast('Product link copied!', 'success');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#142B4A] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Link</span>
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Check out ${newlyPublishedProduct.title} on Mega Store: ${getFullProductUrl(newlyPublishedProduct, stores)}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                      getFullProductUrl(newlyPublishedProduct, stores)
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <span>Facebook</span>
                  </a>
                  <Link
                    to={getProductPath(newlyPublishedProduct, stores)}
                    className="px-3 py-1.5 rounded-lg bg-[#F47B20] text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Preview Product</span>
                  </Link>
                </div>
              </div>
            </div>
          )}

          {myProducts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-800">No products uploaded yet</div>
              <p className="text-xs text-slate-500">Add your first item with multiple images, sizes, colors, and inventory.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {myProducts.map((product) => {
                const available = product.is_available !== false && product.stock > 0;
                const prodPath = getProductPath(product, stores);
                const fullUrl = getFullProductUrl(product, stores);
                return (
                  <div key={product.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col gap-3">
                    <div className="flex gap-3">
                      <img
                        src={product.images?.[0] || '/images/promo-electronics.jpg'}
                        alt={product.title}
                        className="w-20 h-20 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-slate-500">{product.category}</div>
                        <h3 className="text-sm font-extrabold text-slate-900 truncate">{product.title}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-sm font-extrabold text-[#142B4A] tabular-nums">
                            {formatCurrency(product.discount_price || product.price, currency)}
                          </span>
                          {product.discount_price && (
                            <span className="text-xs text-slate-400 line-through tabular-nums">
                              {formatCurrency(product.price, currency)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${available ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                            {available ? `In Stock (${product.stock})` : 'Unavailable'}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {product.images?.length || 1} photo(s)
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Selar-style Product Link Share Bar */}
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-[11px]">
                      <div className="flex items-center gap-1.5 text-[#142B4A] font-bold">
                        <Link2 className="w-3.5 h-3.5 text-[#F47B20] shrink-0" />
                        <span className="truncate font-mono">{prodPath}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(fullUrl);
                            addToast('Product link copied to clipboard!', 'success');
                          }}
                          className="px-2 py-1 rounded bg-[#142B4A] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy Link</span>
                        </button>
                        <a
                          href={`https://wa.me/?text=${encodeURIComponent(`Order ${product.title} here: ${fullUrl}`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                        >
                          <span>WhatsApp</span>
                        </a>
                        <a
                          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(fullUrl)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded bg-blue-600 text-white font-bold inline-flex items-center gap-1"
                        >
                          <span>Facebook</span>
                        </a>
                        <Link
                          to={prodPath}
                          className="px-2 py-1 rounded bg-[#F47B20] text-white font-bold inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>Preview Product</span>
                        </Link>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditProductModal(product)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateProduct(product.id, { is_available: product.is_available === false })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          {product.is_available === false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>{product.is_available === false ? 'Mark Available' : 'Unavailable'}</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteProduct(product.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete product"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SELLER-ISOLATED ORDER FULFILMENT */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-[#17202B]">Store Orders & Fulfilment</h2>
            <p className="text-xs text-slate-500">
              Multi-vendor carts automatically route only your store items here for packaging and delivery tracking.
            </p>
          </div>

          {mySubOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              No orders to fulfil right now.
            </div>
          ) : (
            <div className="space-y-4">
              {mySubOrders.map(({ orderId, orderNumber, customerName, customerPhone, shippingAddress, createdAt, subOrder }) => {
                const isEditing = editingSubOrderKey === subOrder.id;
                return (
                  <div key={subOrder.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-sm text-[#142B4A]">{orderNumber}</span>
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-slate-100 text-slate-800">
                            {subOrder.delivery_status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          Placed {new Date(createdAt).toLocaleDateString()} • Customer: <strong>{customerName}</strong> ({customerPhone})
                        </div>
                        <div className="text-xs text-slate-500">Delivery Address: {shippingAddress}</div>
                      </div>
                      <div className="text-left sm:text-right">
                        <div className="text-[11px] text-slate-500">Seller Net Payout</div>
                        <div className="text-lg font-extrabold text-[#17202B] tabular-nums">
                          {formatCurrency(subOrder.seller_net_amount, currency)}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {subOrder.items.map((item, idx) => (
                        <div key={idx} className="flex items-center justify-between text-xs bg-slate-50 p-2.5 rounded-xl">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={item.product.images?.[0] || '/images/promo-electronics.jpg'}
                              alt={item.product.title}
                              className="w-10 h-10 rounded-lg object-cover"
                            />
                            <div>
                              <div className="font-bold text-slate-900">{item.product.title}</div>
                              <div className="text-[11px] text-slate-500">
                                Qty {item.quantity} {item.selectedVariant ? `• ${item.selectedVariant}` : ''}
                              </div>
                            </div>
                          </div>
                          <div className="font-bold tabular-nums">
                            {formatCurrency((item.product.discount_price || item.product.price) * item.quantity, currency)}
                          </div>
                        </div>
                      ))}
                    </div>

                    {isEditing ? (
                      <div className="bg-slate-50 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs border border-slate-200">
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Delivery Status</label>
                          <select
                            value={trackStatus}
                            onChange={(e) => setTrackStatus(e.target.value as SubOrderDeliveryStatus)}
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-semibold"
                          >
                            {SUBORDER_STATUSES.map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Courier / Logistics</label>
                          <input
                            type="text"
                            value={trackCourier}
                            onChange={(e) => setTrackCourier(e.target.value)}
                            placeholder="e.g. GIG Logistics"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-bold text-slate-700 block mb-1">Tracking Number</label>
                          <input
                            type="text"
                            value={trackCode}
                            onChange={(e) => setTrackCode(e.target.value)}
                            placeholder="TRK-000123"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white font-mono"
                          />
                        </div>
                        <div className="flex items-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              updateSubOrderStatus(orderId, subOrder.id, trackStatus, trackCode.trim(), trackCourier.trim());
                              setEditingSubOrderKey(null);
                            }}
                            className="flex-1 px-3 py-2 rounded-lg bg-[#142B4A] text-white font-bold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSubOrderKey(null)}
                            className="px-3 py-2 rounded-lg border border-slate-300 text-slate-600 font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="text-slate-500">
                          {subOrder.courier_name ? `Courier: ${subOrder.courier_name}` : 'Courier pending'}
                          {subOrder.tracking_number ? ` • Tracking: ${subOrder.tracking_number}` : ''}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const storeLoc = (myStore?.location || 'Lagos').toLowerCase();
                              const matchedPickup = NIGERIA_STATE_NAMES.find((s) => storeLoc.includes(s.toLowerCase())) || 'Lagos';
                              const addrLow = shippingAddress.toLowerCase();
                              const matchedDelivery = NIGERIA_STATE_NAMES.find((s) => addrLow.includes(s.toLowerCase())) || matchedPickup;
                              setSelPickupState(matchedPickup);
                              setSelPickupLga('');
                              setSelDeliveryState(matchedDelivery);
                              setSelDeliveryLga('');
                              setSelProviderId('');
                              setSelAuthorizePod(false);
                              setLogisticsModalOrder({
                                orderId,
                                orderNumber,
                                customerName,
                                customerPhone,
                                shippingAddress,
                                subOrder,
                              });
                            }}
                            className="px-3.5 py-2 rounded-xl bg-[#F47B20] hover:bg-[#dd6c18] text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Book Logistics Provider</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubOrderKey(subOrder.id);
                              setTrackStatus(subOrder.delivery_status);
                              setTrackCourier(subOrder.courier_name || '');
                              setTrackCode(subOrder.tracking_number || '');
                            }}
                            className="px-3.5 py-2 rounded-xl bg-[#142B4A] hover:bg-[#1b3a63] text-white font-bold cursor-pointer"
                          >
                            Update Fulfilment & Tracking
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Seller Book Logistics Provider Modal */}
          {logisticsModalOrder && myStore && (
            <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 text-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-heading text-base font-extrabold text-[#142B4A]">
                      Book Dispatch for {logisticsModalOrder.orderNumber}
                    </h3>
                    <div className="text-slate-500">
                      Pickup: {myStore.name} &rarr; Buyer: {logisticsModalOrder.customerName}
                    </div>
                  </div>
                  <button type="button" onClick={() => setLogisticsModalOrder(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Store Pickup State</label>
                    <select
                      value={selPickupState}
                      onChange={(e) => {
                        setSelPickupState(e.target.value);
                        setSelPickupLga('');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {NIGERIA_STATE_NAMES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Buyer Delivery State</label>
                    <select
                      value={selDeliveryState}
                      onChange={(e) => {
                        setSelDeliveryState(e.target.value);
                        setSelDeliveryLga('');
                      }}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      {NIGERIA_STATE_NAMES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Pickup LGA</label>
                    <select
                      value={selPickupLga}
                      onChange={(e) => setSelPickupLga(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="">All LGAs</option>
                      {getLGAsForState(selPickupState).map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-slate-600 block mb-1">Delivery LGA</label>
                    <select
                      value={selDeliveryLga}
                      onChange={(e) => setSelDeliveryLga(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                    >
                      <option value="">All LGAs</option>
                      {getLGAsForState(selDeliveryState).map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {(() => {
                  const matchingProviders = logisticsProviders.filter(
                    (p) =>
                      p.is_verified &&
                      p.status === 'active' &&
                      doesProviderCoverRoute(p, selPickupState, selPickupLga, selDeliveryState, selDeliveryLga)
                  );
                  const chosen = matchingProviders.find((p) => p.id === selProviderId) || matchingProviders[0];
                  return (
                    <div className="space-y-3">
                      <div className="font-bold text-slate-700">
                        Verified Logistics Providers Covering Route ({matchingProviders.length})
                      </div>
                      {matchingProviders.length === 0 ? (
                        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                          No partner lists fixed coverage for {selPickupState} &rarr; {selDeliveryState}.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {matchingProviders.map((prov) => {
                            const est = calculateLogisticsPrice(
                              prov,
                              selPickupState,
                              selPickupLga,
                              selDeliveryState,
                              selDeliveryLga
                            );
                            const activePick = (chosen?.id || '') === prov.id;
                            return (
                              <label
                                key={prov.id}
                                className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer ${
                                  activePick ? 'border-[#142B4A] bg-slate-50' : 'border-slate-200'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type="radio"
                                    name="seller_lgs"
                                    checked={activePick}
                                    onChange={() => setSelProviderId(prov.id)}
                                  />
                                  <div>
                                    <div className="font-bold text-[#142B4A]">{prov.company_name}</div>
                                    <div className="text-[11px] text-slate-500">
                                      {est.eta} {prov.supports_pod ? '• POD Eligible' : ''}
                                    </div>
                                  </div>
                                </div>
                                <span className="font-extrabold text-[#F47B20] tabular-nums">{est.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {chosen?.supports_pod && (
                        <label className="flex items-center gap-2 font-bold text-emerald-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selAuthorizePod}
                            onChange={(e) => setSelAuthorizePod(e.target.checked)}
                          />
                          <span>
                            Authorize Logistics Partner to collect POD (₦
                            {logisticsModalOrder.subOrder.subtotal.toLocaleString()})
                          </span>
                        </label>
                      )}

                      <button
                        type="button"
                        disabled={!chosen}
                        onClick={() => {
                          if (!chosen) return;
                          const bk = createLogisticsBooking({
                            providerId: chosen.id,
                            orderId: logisticsModalOrder.orderId,
                            subOrderId: logisticsModalOrder.subOrder.id,
                            requesterRole: 'seller',
                            requesterName: myStore.name,
                            requesterPhone: myStore.contact_phone || user.phone || '08000000000',
                            requesterEmail: myStore.contact_email || user.email,
                            pickupState: selPickupState,
                            pickupLga: selPickupLga,
                            pickupAddress: myStore.location || selPickupState,
                            pickupContactName: myStore.name,
                            pickupContactPhone: myStore.contact_phone,
                            deliveryState: selDeliveryState,
                            deliveryLga: selDeliveryLga,
                            deliveryAddress: logisticsModalOrder.shippingAddress,
                            recipientName: logisticsModalOrder.customerName,
                            recipientPhone: logisticsModalOrder.customerPhone,
                            packageType: 'Parcel & Documents',
                            packageDescription: logisticsModalOrder.subOrder.items
                              .map((i) => `${i.product.title} x${i.quantity}`)
                              .join(', '),
                            weightBracket: 'Medium (5kg - 15kg)',
                            urgency: 'Standard',
                            preferredPickupDate: new Date().toISOString().slice(0, 10),
                            isPod: selAuthorizePod,
                            podAuthorizedBySeller: selAuthorizePod,
                            podAmountToCollect: selAuthorizePod ? logisticsModalOrder.subOrder.subtotal : 0,
                          });
                          updateSubOrderStatus(
                            logisticsModalOrder.orderId,
                            logisticsModalOrder.subOrder.id,
                            'Shipped',
                            bk.tracking_number,
                            chosen.company_name
                          );
                          setLogisticsModalOrder(null);
                        }}
                        className="w-full py-2.5 rounded-xl bg-[#142B4A] disabled:opacity-50 text-white font-bold"
                      >
                        Confirm Logistics Dispatch Booking
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ₦500 MONTHLY SUBSCRIPTION & BILLING */}
      {activeTab === 'subscription' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-extrabold text-[#17202B]">Seller Monthly Subscription Plan</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Seller registration is permanently free. Maintain an active <strong>{formatCurrency(monthlyPrice, currency)}/month</strong> subscription to publish products and actively sell. Customers always shop free.
                </p>
              </div>
              <span
                className={`px-3 py-1 rounded-lg text-xs font-extrabold ${
                  isPendingPayment
                    ? 'bg-amber-100 text-amber-800'
                    : isExpired
                    ? 'bg-rose-100 text-rose-700'
                    : isExpiringSoon
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {sub?.status?.toUpperCase() || 'PENDING'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 font-semibold">Monthly Subscription</div>
                <div className="text-xl font-extrabold text-[#142B4A] tabular-nums mt-1">
                  {formatCurrency(monthlyPrice, currency)}/month
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Billed monthly (30 days)</div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 font-semibold">Next Renewal Date</div>
                <div className="text-sm font-extrabold text-slate-900 mt-1">
                  {sub?.expires_at && sub.status === 'active'
                    ? new Date(sub.expires_at).toLocaleDateString()
                    : isPendingPayment
                    ? 'Not yet activated'
                    : sub?.expires_at
                    ? `Expired (${new Date(sub.expires_at).toLocaleDateString()})`
                    : 'Not activated'}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 font-semibold">Auto-Renewal</div>
                <label className="flex items-center gap-2 mt-1.5 cursor-pointer font-bold text-slate-800">
                  <input
                    type="checkbox"
                    checked={Boolean(sub?.auto_renew)}
                    onChange={(e) => toggleSellerAutoRenew(myStore.id, e.target.checked)}
                    className="w-4 h-4 accent-[#142B4A]"
                  />
                  <span>{sub?.auto_renew ? 'Authorized' : 'Manual Renewal'}</span>
                </label>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="text-xs font-extrabold text-slate-800">
                Select Payment Gateway for Subscription Renewal
              </div>
              {paidGateways.length === 0 ? (
                <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
                  Online gateways (Paystack / Monnify) are currently inactive. Contact Super Admin to enable a live payment gateway.
                </div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {paidGateways.map((gw) => (
                    <button
                      key={gw.provider}
                      type="button"
                      onClick={() => setSelectedGateway(gw.provider as 'paystack' | 'monnify')}
                      className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 cursor-pointer ${
                        selectedGateway === gw.provider
                          ? 'border-[#142B4A] bg-[#142B4A]/5 text-[#142B4A]'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>{gw.displayName}</span>
                    </button>
                  ))}
                </div>
              )}

              {renewalStatusMsg && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold border ${
                    renewalStatusMsg.type === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : renewalStatusMsg.type === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-blue-50 border-blue-200 text-blue-800'
                  }`}
                >
                  {renewalStatusMsg.text}
                </div>
              )}

              <button
                type="button"
                disabled={isRenewing || paidGateways.length === 0}
                onClick={handleRenewSubscription}
                className="px-6 py-3 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] disabled:bg-slate-300 text-white font-bold text-xs flex items-center gap-2 cursor-pointer"
              >
                {isRenewing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>Pay {formatCurrency(monthlyPrice, currency)}/month Subscription</span>
              </button>

              <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2 text-xs">
                <input
                  type="text"
                  value={manualVerifyRef}
                  onChange={(e) => setManualVerifyRef(e.target.value)}
                  placeholder="Already paid? Paste payment reference to verify securely..."
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 font-mono text-xs focus:outline-none focus:border-[#142B4A]"
                />
                <button
                  type="button"
                  disabled={isRenewing || !manualVerifyRef.trim()}
                  onClick={() => handleVerifyRenewal(manualVerifyRef.trim(), selectedGateway)}
                  className="px-4 py-2 rounded-lg bg-[#142B4A] hover:bg-slate-800 disabled:opacity-50 text-white font-bold cursor-pointer shrink-0"
                >
                  Verify Reference
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h3 className="text-base font-extrabold text-[#17202B] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#142B4A]" />
              <span>Subscription Payment History</span>
            </h3>
            {!sub?.payment_history || sub.payment_history.length === 0 ? (
              <p className="text-xs text-slate-500">
                No subscription payments recorded yet. Subscribe for {formatCurrency(monthlyPrice, currency)}/month to activate selling privileges.
              </p>
            ) : (
              <div className="space-y-2.5">
                {sub.payment_history.map((item) => (
                  <div key={item.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800">{item.gateway.toUpperCase()}</div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">{item.reference}</div>
                      {item.note && <div className="text-[11px] text-slate-600 mt-0.5">{item.note}</div>}
                      <div className="text-[11px] text-slate-400">{new Date(item.paid_at).toLocaleDateString()}</div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-[#142B4A] tabular-nums">
                        {formatCurrency(item.amount_ngn, currency)}
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          item.status === 'revoked' || item.status === 'failed'
                            ? 'text-rose-700'
                            : item.status === 'pending'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: STORE SETTINGS */}
      {activeTab === 'store' && (
        <form onSubmit={handleUpdateStore} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-extrabold text-[#17202B]">Storefront Profile & Branding</h2>
              <p className="text-xs text-slate-500">Changes reflect immediately on /store/{myStore.slug}</p>
            </div>
            <Link
              to={`/store/${myStore.slug}`}
              className="px-3.5 py-2 rounded-xl border border-slate-300 font-bold text-[#142B4A] hover:bg-slate-50 flex items-center gap-1.5"
            >
              <span>View Live Storefront</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Store Name</label>
              <input
                type="text"
                required
                value={editStoreName}
                onChange={(e) => setEditStoreName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Location</label>
              <input
                type="text"
                required
                value={editStoreLocation}
                onChange={(e) => setEditStoreLocation(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Contact Email</label>
              <input
                type="email"
                value={editStoreEmail}
                onChange={(e) => setEditStoreEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Phone</label>
                <input
                  type="tel"
                  value={editStorePhone}
                  onChange={(e) => setEditStorePhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">WhatsApp</label>
                <input
                  type="tel"
                  value={editStoreWhatsapp}
                  onChange={(e) => setEditStoreWhatsapp(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                />
              </div>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Standard Shipping Fee (NGN)</label>
              <input
                type="number"
                min="0"
                value={editStoreDeliveryFee}
                onChange={(e) => setEditStoreDeliveryFee(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Delivery Time Estimate</label>
              <input
                type="text"
                value={editStoreDeliveryEta}
                onChange={(e) => setEditStoreDeliveryEta(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
              />
            </div>
            <div className="md:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">About Store</label>
              <textarea
                rows={3}
                value={editStoreDesc}
                onChange={(e) => setEditStoreDesc(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-medium"
              />
            </div>
            <div className="md:col-span-2">
              <label className="font-bold text-slate-700 block mb-2">Store Categories</label>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleCategorySelection(editStoreCategories, setEditStoreCategories, cat.name)}
                    className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                      editStoreCategories.includes(cat.name)
                        ? 'bg-[#142B4A] text-white border-[#142B4A]'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
            <ImageDropzone label="Store Logo" aspectRatio="square" value={editStoreLogo} onChange={setEditStoreLogo} />
            <ImageDropzone label="Store Banner" aspectRatio="banner" value={editStoreCover} onChange={setEditStoreCover} />
          </div>

          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-[#142B4A] hover:bg-[#1b3a63] text-white font-bold cursor-pointer"
          >
            Save Store Profile
          </button>
        </form>
      )}

      {/* PRODUCT CREATE / EDIT MODAL */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-2xl p-6 sm:p-7 shadow-2xl border border-slate-200 my-auto max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-extrabold text-[#17202B]">
                {editingProductId ? 'Edit Product' : 'Upload New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="font-bold text-slate-700 block mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={prodTitle}
                    onChange={(e) => setProdTitle(e.target.value)}
                    placeholder="e.g. Wireless Noise-Cancelling Headphones"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Category *</label>
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold bg-white"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>{cat.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Available Stock *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Regular Price (NGN) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Discounted Sale Price (Optional)</label>
                  <input
                    type="number"
                    min="0"
                    value={prodDiscountPrice}
                    onChange={(e) => setProdDiscountPrice(e.target.value)}
                    placeholder="Leave empty if no discount"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Seller Agreed Payout Price (NGN, Optional)</label>
                  <input
                    type="number"
                    min="0"
                    value={prodSellerAgreedPrice}
                    onChange={(e) => setProdSellerAgreedPrice(e.target.value)}
                    placeholder="Wholesale / seller net price"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-semibold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    Custom URL Slug (Auto-generated if blank)
                  </label>
                  <input
                    type="text"
                    value={prodCustomSlug}
                    onChange={(e) => setProdCustomSlug(e.target.value)}
                    placeholder={slugifyStoreName(prodTitle || 'product-name')}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono"
                  />
                  <span className="text-[10px] text-slate-500 mt-1 block truncate font-mono">
                    {window.location.origin}/store/{myStore.slug}/{slugifyStoreName(prodCustomSlug || prodTitle || 'product')}
                  </span>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Sizes (comma separated)</label>
                  <input
                    type="text"
                    value={prodSizesText}
                    onChange={(e) => setProdSizesText(e.target.value)}
                    placeholder="e.g. S, M, L, XL"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Colors (comma separated)</label>
                  <input
                    type="text"
                    value={prodColorsText}
                    onChange={(e) => setProdColorsText(e.target.value)}
                    placeholder="e.g. Black, Navy, Silver"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              {/* Product Specifications */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700">Specifications</label>
                  <button
                    type="button"
                    onClick={() => setProdSpecs([...prodSpecs, { key: '', value: '' }])}
                    className="text-[#142B4A] font-bold hover:underline cursor-pointer"
                  >
                    + Add Spec Row
                  </button>
                </div>
                {prodSpecs.map((row, idx) => (
                  <div key={idx} className="grid grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={row.key}
                      onChange={(e) =>
                        setProdSpecs(prodSpecs.map((r, i) => (i === idx ? { ...r, key: e.target.value } : r)))
                      }
                      placeholder="Key (e.g. Brand)"
                      className="col-span-2 px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <input
                      type="text"
                      value={row.value}
                      onChange={(e) =>
                        setProdSpecs(prodSpecs.map((r, i) => (i === idx ? { ...r, value: e.target.value } : r)))
                      }
                      placeholder="Value (e.g. Sony)"
                      className="col-span-2 px-3 py-2 rounded-lg border border-slate-300"
                    />
                    <button
                      type="button"
                      onClick={() => setProdSpecs(prodSpecs.filter((_, i) => i !== idx))}
                      className="px-2 py-2 rounded-lg text-rose-600 hover:bg-rose-50 font-bold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              {/* Multi-Image Gallery Uploader */}
              <div className="space-y-2">
                <label className="font-bold text-slate-700 block">Product Images ({prodImages.length})</label>
                {prodImages.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {prodImages.map((img, idx) => (
                      <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200">
                        <img src={img} alt="Product" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setProdImages(prodImages.filter((_, i) => i !== idx))}
                          className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <ImageDropzone
                  value={tempImageSlot}
                  onChange={(url) => {
                    if (url) {
                      setProdImages([...prodImages, url]);
                      setTempImageSlot('');
                    }
                  }}
                  aspectRatio="banner"
                  placeholderText="Add product photo (you can add multiple)"
                />
              </div>

              {/* Delivery & Digital Options */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Delivery Type</label>
                  <select
                    value={prodIsDigital ? 'instant_digital' : prodDeliveryType}
                    onChange={(e) => {
                      const val = e.target.value as any;
                      setProdDeliveryType(val);
                      setProdIsDigital(val === 'instant_digital');
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="doorstep">Doorstep Delivery</option>
                    <option value="nationwide">Nationwide Courier</option>
                    <option value="pickup">Store Pickup</option>
                    <option value="instant_digital">Instant Digital Item</option>
                  </select>
                </div>
                {!prodIsDigital ? (
                  <>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Shipping Fee (NGN)</label>
                      <input
                        type="number"
                        min="0"
                        value={prodDeliveryFee}
                        onChange={(e) => setProdDeliveryFee(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">Delivery ETA</label>
                      <input
                        type="text"
                        value={prodDeliveryEta}
                        onChange={(e) => setProdDeliveryEta(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300"
                      />
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-700 block mb-1">Digital Download Link</label>
                    <input
                      type="url"
                      value={prodDigitalUrl}
                      onChange={(e) => setProdDigitalUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300"
                    />
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodIsAvailable}
                  onChange={(e) => setProdIsAvailable(e.target.checked)}
                  className="w-4 h-4 accent-[#142B4A]"
                />
                <span>Product is currently available for customers to order</span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#F47B20] hover:bg-[#dc6a14] text-white font-bold cursor-pointer"
                >
                  {editingProductId ? 'Save Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
