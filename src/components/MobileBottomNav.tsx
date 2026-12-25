import React, { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  ShoppingBag,
  Wrench,
  Briefcase,
  Truck,
  User,
  LayoutGrid,
  X,
  Package,
  Heart,
  ShoppingCart,
  Star,
  Store,
  FileCheck2,
  Settings,
  HelpCircle,
  Info,
  ChevronRight,
  MessageSquare,
  Megaphone,
} from 'lucide-react';
import { useStore } from '../store';

export const MobileBottomNav: React.FC = () => {
  const { cart, notifications, conversations, isAuthenticated, user, markAllNotificationsRead } = useStore();
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const lastNavTimeRef = useRef<{ path: string; time: number }>({ path: '', time: 0 });

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const unreadNotifications = notifications.filter((n) => !n.isRead).length;
  const unreadMessages = conversations.reduce((sum, c) => sum + (c.unread_customer_count || 0), 0);

  const safeNavigate = (target: string) => {
    const now = Date.now();
    if (
      lastNavTimeRef.current.path === target &&
      now - lastNavTimeRef.current.time < 320
    ) {
      return;
    }
    lastNavTimeRef.current = { path: target, time: now };
    setMoreOpen(false);
    navigate(target);
  };

  const isRouteActive = (key: string) => {
    const path = location.pathname;
    switch (key) {
      case 'home':
        return path === '/';
      case 'shop':
        return path.startsWith('/explore') || path.startsWith('/product') || path.startsWith('/cart') || path.startsWith('/checkout');
      case 'services':
        return path.startsWith('/services');
      case 'jobs':
        return path.startsWith('/jobs') || path.startsWith('/apply');
      case 'logistics':
        return path.startsWith('/logistics') || path.startsWith('/track');
      case 'profile':
        return path.startsWith('/account');
      default:
        return false;
    }
  };

  const navItems = [
    { key: 'home', label: 'Home', path: '/', icon: Home },
    { key: 'shop', label: 'Shop', path: '/explore', icon: ShoppingBag, badge: cartCount },
    { key: 'services', label: 'Services', path: '/services', icon: Wrench },
    { key: 'jobs', label: 'Jobs', path: '/jobs', icon: Briefcase },
    { key: 'logistics', label: 'Logistics', path: '/logistics', icon: Truck },
    { key: 'profile', label: 'Profile', path: '/account', icon: User, dot: unreadNotifications > 0 || unreadMessages > 0 },
  ];

  const moreLinks = [
    { label: 'My Orders', path: '/account?tab=orders', icon: Package },
    { label: 'My Messages', path: '/account?tab=messages', icon: MessageSquare, badge: unreadMessages },
    { label: 'My Wishlist', path: '/wishlist', icon: Heart },
    { label: 'My Cart', path: '/cart', icon: ShoppingCart, badge: cartCount },
    { label: 'My Reviews', path: '/account?tab=reviews', icon: Star },
    { label: 'Become a Seller', path: '/sell', icon: Store },
    { label: 'My Services', path: '/services', icon: Wrench },
    { label: 'My Job Applications', path: '/jobs', icon: FileCheck2 },
    { label: 'My Logistics Bookings', path: '/account?tab=logistics', icon: Truck },
    { label: 'Advertise With Us', path: '/advertise', icon: Megaphone },
    { label: 'My Advertisements', path: '/account?tab=ads', icon: Megaphone },
    { label: 'Settings', path: '/account?tab=profile', icon: Settings },
    { label: 'Help and Support', path: '/track', icon: HelpCircle },
    { label: 'About Mega Store', path: '/about', icon: Info },
  ];

  return (
    <>
      {/* More Bottom Sheet Backdrop & Panel */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#142B4A]/45 backdrop-blur-xs flex items-end"
          onClick={() => setMoreOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="More navigation links"
        >
          <div
            className="w-full bg-white rounded-t-2xl border-t border-slate-200 shadow-2xl max-h-[82vh] flex flex-col pb-[env(safe-area-inset-bottom)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div>
                <h3 className="font-heading font-bold text-sm text-[#142B4A]">
                  {isAuthenticated ? `Menu · ${user.full_name.split(' ')[0]}` : 'More on Mega Store'}
                </h3>
                <p className="text-[11px] text-slate-500">Quick access to your marketplace tools & bookings</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="w-9 h-9 rounded-full bg-[#F3F5F8] text-[#142B4A] flex items-center justify-center"
                aria-label="Close navigation panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-3 py-2 divide-y divide-slate-100">
              {moreLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => safeNavigate(item.path)}
                    className="w-full flex items-center justify-between px-3 py-3.5 text-left hover:bg-[#F3F5F8] rounded-xl transition-colors min-h-[46px]"
                  >
                    <span className="flex items-center gap-3 text-xs font-semibold text-[#142B4A]">
                      <Icon className="w-4 h-4 text-[#F47B20] shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      {typeof item.badge === 'number' && item.badge > 0 && (
                        <span className="bg-[#F47B20] text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums">
                          {item.badge}
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 text-slate-400" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Fixed 7-Item Mobile App Bottom Navigation Bar (hidden on lg+ desktop) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_18px_rgba(20,43,74,0.08)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-7 w-full">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = !moreOpen && isRouteActive(item.key);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.key === 'profile' && unreadNotifications > 0) {
                    markAllNotificationsRead();
                  }
                  safeNavigate(item.path);
                }}
                className="relative flex flex-col items-center justify-center py-2 px-0.5 min-h-[56px] transition-colors select-none active:bg-[#F3F5F8]"
                aria-current={active ? 'page' : undefined}
              >
                <span className="relative flex items-center justify-center">
                  <Icon
                    className={`w-[19px] h-[19px] transition-colors ${
                      active ? 'text-[#F47B20]' : 'text-[#142B4A]'
                    }`}
                    strokeWidth={active ? 2.4 : 1.75}
                  />
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#F47B20] text-white text-[9px] font-bold flex items-center justify-center tabular-nums leading-none">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                  {item.dot && (
                    <span
                      className="absolute -top-0.5 -right-1.5 w-2 h-2 rounded-full bg-[#F47B20] ring-2 ring-white"
                      aria-label={`${unreadNotifications} unread notifications`}
                    />
                  )}
                </span>
                <span
                  className={`mt-1 text-[10px] leading-tight truncate max-w-full transition-colors ${
                    active ? 'font-bold text-[#F47B20]' : 'font-medium text-[#142B4A]/75'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((prev) => !prev)}
            className="relative flex flex-col items-center justify-center py-2 px-0.5 min-h-[56px] transition-colors select-none active:bg-[#F3F5F8]"
            aria-expanded={moreOpen}
          >
            <LayoutGrid
              className={`w-[19px] h-[19px] transition-colors ${
                moreOpen ? 'text-[#F47B20]' : 'text-[#142B4A]'
              }`}
              strokeWidth={moreOpen ? 2.4 : 1.75}
            />
            <span
              className={`mt-1 text-[10px] leading-tight truncate max-w-full transition-colors ${
                moreOpen ? 'font-bold text-[#F47B20]' : 'font-medium text-[#142B4A]/75'
              }`}
            >
              More
            </span>
          </button>
        </div>
      </nav>
    </>
  );
};
