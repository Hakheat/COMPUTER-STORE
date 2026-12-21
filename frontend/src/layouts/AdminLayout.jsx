import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  LineChart,
  Package,
  Tags,
  Bookmark,
  Boxes,
  ArrowLeftRight,
  ShoppingBag,
  CreditCard,
  Wallet,
  Wrench,
  Send,
  Bot,
  BarChart3,
  Settings,
  Users,
  ShieldCheck,
  Store,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  ChevronUp,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Languages,
  Globe,
  Images,
  Link2,
  MapPin,
  Palette,
  KeyRound,
} from 'lucide-react';
import { apiClient } from '../services/api/client.js';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useApp } from '../contexts/AppContext.jsx';

export function AdminLayout() {
  const { user, logout, hasPermission } = useAuth();
  const { t, lang, setLang, dark, setDark } = useApp();
  const { data: branding } = useQuery({
    queryKey: ['public-branding'],
    queryFn: async () => (await apiClient.get('/ecommerce/branding')).data.data,
    staleTime: 60000,
  });
  const brandName = branding?.siteName || t.appName;
  const brandLogoUrl = branding?.logoUrl || '';
  const brandInitial = (brandName || 'E').trim().charAt(0).toUpperCase() || 'E';
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('ep_sidebar_collapsed') === 'true');
  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      localStorage.setItem('ep_sidebar_collapsed', String(!prev));
      return !prev;
    });
  };
  const isProductsRoute =
    location.pathname.startsWith('/admin/products') ||
    location.pathname.startsWith('/admin/categories') ||
    location.pathname.startsWith('/admin/brands');
  const [productsOpen, setProductsOpen] = useState(isProductsRoute);
  const isPaymentsRoute = location.pathname.startsWith('/admin/payments');
  const [paymentsOpen, setPaymentsOpen] = useState(isPaymentsRoute);
  const isSettingsRoute =
    location.pathname.startsWith('/admin/settings') ||
    location.pathname.startsWith('/admin/telegram');
  const [settingsOpen, setSettingsOpen] = useState(isSettingsRoute);
  const isUsersRoute =
    location.pathname.startsWith('/admin/users') ||
    location.pathname.startsWith('/admin/roles');
  const [usersOpen, setUsersOpen] = useState(isUsersRoute);
  const isWebManagerRoute = location.pathname.startsWith('/admin/web-manager');
  const [webManagerOpen, setWebManagerOpen] = useState(isWebManagerRoute);

  const initials = (user?.name || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const navItems = [
    { to: '/admin', label: t.dashboard, icon: LayoutDashboard, perm: 'dashboard.view', end: true },
    { to: '/admin/analytics', label: t.analytics || 'Analytics', icon: LineChart, perm: 'reports.view' },
    { to: '/pos', label: t.pos, icon: CreditCard, perm: 'pos.operate' },
    { to: '/admin/orders', label: t.orders, icon: ShoppingBag, perm: 'orders.view' },
    { to: '/admin/inventory', label: t.inventory, icon: Boxes, perm: 'inventory.view' },
    { to: '/admin/transfers', label: t.transfers, icon: ArrowLeftRight, perm: 'inventory.view' },
    { to: '/admin/after-sales', label: t.afterSales, icon: Wrench, perm: 'warranties.manage' },
    { to: '/admin/reports', label: t.reports, icon: BarChart3, perm: 'reports.view' },
  ].filter((item) => hasPermission(item.perm));

  const paymentItems = [
    { to: '/admin/payments', label: t.allPayments || 'All Payments', icon: Wallet, perm: 'payments.view' },
    { to: '/admin/payments/settings', label: t.paymentSettings || 'Payment Setting', icon: KeyRound, perm: 'settings.manage' },
  ].filter((item) => hasPermission(item.perm));

  const productItems = [
    { to: '/admin/products', label: t.allProducts || 'All Products', icon: Package, perm: 'products.view' },
    { to: '/admin/categories', label: t.productCategories || 'Product Categories', icon: Tags, perm: 'products.view' },
    { to: '/admin/brands', label: t.brands || 'Brands', icon: Bookmark, perm: 'products.view' },
  ].filter((item) => hasPermission(item.perm));

  const userMgmtItems = [
    { to: '/admin/users', label: t.userAccounts || 'User Accounts', icon: Users, perm: 'users.manage' },
    { to: '/admin/roles', label: t.rolesPermissions || 'Roles & Permissions', icon: ShieldCheck, perm: 'roles.manage' },
  ].filter((item) => hasPermission(item.perm));

  const webManagerItems = [
    { to: '/admin/web-manager/hero-slider', label: t.heroSlider || 'Upload Hero Slider', icon: Images },
  ];

  const settingsItems = [
    { to: '/admin/settings', label: t.generalSettings || 'General', icon: Settings, perm: 'settings.manage' },
    { to: '/admin/settings/branding', label: t.websiteBranding || 'Website Branding', icon: Palette, perm: 'settings.manage' },
    { to: '/admin/settings/contact', label: t.contactPage || 'Contact Page', icon: MapPin, perm: 'settings.manage' },
    { to: '/admin/settings/social-links', label: t.socialLinks || 'Social Links', icon: Link2, perm: 'settings.manage' },
    { to: '/admin/telegram', label: t.telegramNotifyBot || 'Notify Bot', icon: Send, perm: 'telegram.manage' },
    { to: '/admin/telegram-shop', label: t.telegramShopBot || 'Shop Bot', icon: Bot, perm: 'telegram.manage' },
  ].filter((item) => hasPermission(item.perm));

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  const itemFrameCls = (isActive) =>
    `flex items-center ${collapsed ? 'justify-center px-2' : 'gap-3 px-3.5'} rounded-xl border py-2.5 text-[15px] font-medium transition-all ${
      isActive
        ? 'bg-blue-50 border-blue-200 text-blue-700 shadow-sm dark:bg-blue-950/60 dark:border-blue-800/80 dark:text-blue-300'
        : 'bg-slate-50/60 border-slate-200/70 text-slate-700 hover:bg-slate-100 hover:border-slate-300 dark:bg-slate-800/35 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80 dark:hover:border-slate-700'
    }`;

  const sidebarContent = (isMobile = false) => (
    <>
      <div className={`h-14 ${!isMobile && collapsed ? 'px-2 justify-center' : 'px-4 justify-between'} flex items-center border-b border-slate-200 dark:border-slate-800`}>
        <div className="flex items-center gap-2.5 min-w-0">
          {brandLogoUrl ? (
            <img
              src={brandLogoUrl}
              alt={brandName}
              className="h-8 w-8 rounded-lg object-cover shrink-0 border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <div className="h-8 w-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold shrink-0">
              {brandInitial}
            </div>
          )}
          {(isMobile || !collapsed) && (
            <span className="font-bold text-lg text-slate-900 dark:text-white truncate">{brandName}</span>
          )}
        </div>
        {isMobile ? (
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-800 transition"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {!isMobile && collapsed && (
        <div className="px-2 pt-2 flex justify-center">
          <button
            type="button"
            onClick={toggleCollapsed}
            className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <React.Fragment key={to}>
            <NavLink
              to={to}
              end={end}
              title={label}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => itemFrameCls(isActive)}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              {(isMobile || !collapsed) && <span className="truncate">{label}</span>}
            </NavLink>

            {to === '/admin/orders' && paymentItems.length > 0 && (
              <div>
                <button
                  type="button"
                  title={t.payments || 'Payments'}
                  onClick={() => (collapsed && !isMobile ? toggleCollapsed() : setPaymentsOpen((o) => !o))}
                  className={`w-full flex items-center ${!isMobile && collapsed ? 'justify-center px-2' : 'justify-between gap-3 px-3.5'} rounded-xl border py-2.5 text-[15px] font-medium transition-all ${
                    isPaymentsRoute
                      ? 'bg-blue-50/80 border-blue-200 text-blue-700 dark:bg-blue-950/50 dark:border-blue-800/80 dark:text-blue-300'
                      : 'bg-slate-50/60 border-slate-200/70 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/35 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-3 truncate">
                    <Wallet className="h-[18px] w-[18px] shrink-0" />
                    {(isMobile || !collapsed) && <span className="truncate">{t.payments || 'Payments'}</span>}
                  </span>
                  {(isMobile || !collapsed) && (
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                        paymentsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </button>

                {(isMobile || !collapsed) && paymentsOpen && (
                  <div className="mt-1.5 ml-3 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1.5 animate-fade-in-up">
                    {paymentItems.map(({ to: subTo, label: subLabel, icon: SubIcon }) => (
                      <NavLink
                        key={subTo}
                        to={subTo}
                        end={subTo === '/admin/payments'}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                            isActive
                              ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-300'
                              : 'bg-transparent border-slate-200/60 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`
                        }
                      >
                        <SubIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{subLabel}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )}

            {to === '/admin/orders' && productItems.length > 0 && (
              <div>
                <button
                  type="button"
                  title={t.products}
                  onClick={() => (collapsed && !isMobile ? toggleCollapsed() : setProductsOpen((o) => !o))}
                  className={`w-full flex items-center ${!isMobile && collapsed ? 'justify-center px-2' : 'justify-between gap-3 px-3.5'} rounded-xl border py-2.5 text-[15px] font-medium transition-all ${
                    isProductsRoute
                      ? 'bg-blue-50/80 border-blue-200 text-blue-700 dark:bg-blue-950/50 dark:border-blue-800/80 dark:text-blue-300'
                      : 'bg-slate-50/60 border-slate-200/70 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/35 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-3 truncate">
                    <Package className="h-[18px] w-[18px] shrink-0" />
                    {(isMobile || !collapsed) && <span className="truncate">{t.products}</span>}
                  </span>
                  {(isMobile || !collapsed) && (
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                        productsOpen ? 'rotate-180' : ''
                      }`}
                    />
                  )}
                </button>

                {(isMobile || !collapsed) && productsOpen && (
                  <div className="mt-1.5 ml-3 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1.5 animate-fade-in-up">
                    {productItems.map(({ to: subTo, label: subLabel, icon: SubIcon }) => (
                      <NavLink
                        key={subTo}
                        to={subTo}
                        end={subTo === '/admin/products'}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                            isActive
                              ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-300'
                              : 'bg-transparent border-slate-200/60 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
                          }`
                        }
                      >
                        <SubIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{subLabel}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            )}
          </React.Fragment>
        ))}

        {webManagerItems.length > 0 && (
          <div>
            <button
              type="button"
              title={t.webManager || 'Web Manager'}
              onClick={() => (collapsed && !isMobile ? toggleCollapsed() : setWebManagerOpen((o) => !o))}
              className={`w-full flex items-center ${!isMobile && collapsed ? 'justify-center px-2' : 'justify-between gap-3 px-3.5'} rounded-xl border py-2.5 text-[15px] font-medium transition-all ${
                isWebManagerRoute
                  ? 'bg-blue-50/80 border-blue-200 text-blue-700 dark:bg-blue-950/50 dark:border-blue-800/80 dark:text-blue-300'
                  : 'bg-slate-50/60 border-slate-200/70 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/35 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-3 truncate">
                <Globe className="h-[18px] w-[18px] shrink-0" />
                {(isMobile || !collapsed) && <span className="truncate">{t.webManager || 'Web Manager'}</span>}
              </span>
              {(isMobile || !collapsed) && (
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                    webManagerOpen ? 'rotate-180' : ''
                  }`}
                />
              )}
            </button>

            {(isMobile || !collapsed) && webManagerOpen && (
              <div className="mt-1.5 ml-3 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1.5 animate-fade-in-up">
                {webManagerItems.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                        isActive
                          ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-300'
                          : 'bg-transparent border-slate-200/60 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        )}

        {userMgmtItems.length > 0 && (
          <div>
            <button
              type="button"
              title={t.userManagement || 'User Management'}
              onClick={() => (collapsed && !isMobile ? toggleCollapsed() : setUsersOpen((o) => !o))}
              className={`w-full flex items-center ${!isMobile && collapsed ? 'justify-center px-2' : 'justify-between gap-3 px-3.5'} rounded-xl border py-2.5 text-[15px] font-medium transition-all ${
                isUsersRoute
                  ? 'bg-blue-50/80 border-blue-200 text-blue-700 dark:bg-blue-950/50 dark:border-blue-800/80 dark:text-blue-300'
                  : 'bg-slate-50/60 border-slate-200/70 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/35 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-3 truncate">
                <Users className="h-[18px] w-[18px] shrink-0" />
                {(isMobile || !collapsed) && <span className="truncate">{t.userManagement || 'User Management'}</span>}
              </span>
              {(isMobile || !collapsed) && (
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                    usersOpen ? 'rotate-180' : ''
                  }`}
                />
              )}
            </button>

            {(isMobile || !collapsed) && usersOpen && (
              <div className="mt-1.5 ml-3 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1.5 animate-fade-in-up">
                {userMgmtItems.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                        isActive
                          ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-300'
                          : 'bg-transparent border-slate-200/60 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        )}

        {settingsItems.length > 0 && (
          <div>
            <button
              type="button"
              title={t.settings}
              onClick={() => (collapsed && !isMobile ? toggleCollapsed() : setSettingsOpen((o) => !o))}
              className={`w-full flex items-center ${!isMobile && collapsed ? 'justify-center px-2' : 'justify-between gap-3 px-3.5'} rounded-xl border py-2.5 text-[15px] font-medium transition-all ${
                isSettingsRoute
                  ? 'bg-blue-50/80 border-blue-200 text-blue-700 dark:bg-blue-950/50 dark:border-blue-800/80 dark:text-blue-300'
                  : 'bg-slate-50/60 border-slate-200/70 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/35 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800/80'
              }`}
            >
              <span className="flex items-center gap-3 truncate">
                <Settings className="h-[18px] w-[18px] shrink-0" />
                {(isMobile || !collapsed) && <span className="truncate">{t.settings}</span>}
              </span>
              {(isMobile || !collapsed) && (
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                    settingsOpen ? 'rotate-180' : ''
                  }`}
                />
              )}
            </button>

            {(isMobile || !collapsed) && settingsOpen && (
              <div className="mt-1.5 ml-3 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1.5 animate-fade-in-up">
                {settingsItems.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                        isActive
                          ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/60 dark:border-blue-800 dark:text-blue-300'
                          : 'bg-transparent border-slate-200/60 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        )}
      </nav>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 relative">
        {profileOpen && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setProfileOpen(false)}
              aria-hidden="true"
            />
            <div className="animate-fade-in-up absolute bottom-full left-3 right-3 min-w-[200px] mb-2 z-40 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1.5">
              <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{user?.name || 'User'}</p>
                <p className="text-xs text-slate-400 truncate">{user?.email || user?.roleName}</p>
              </div>
              <Link
                to="/"
                onClick={() => {
                  setProfileOpen(false);
                  setMobileOpen(false);
                }}
                className="flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                <Store className="h-4 w-4 text-slate-500" />
                {t.storefront}
              </Link>
              <button
                onClick={() => {
                  setProfileOpen(false);
                  handleLogout();
                }}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
              >
                <LogOut className="h-4 w-4" />
                {t.logout}
              </button>
            </div>
          </>
        )}

        <button
          type="button"
          onClick={() => setProfileOpen((o) => !o)}
          className={`w-full flex items-center ${!isMobile && collapsed ? 'justify-center p-1.5' : 'gap-3 p-2.5'} rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition`}
        >
          <div className="h-9 w-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
            {initials}
          </div>
          {(isMobile || !collapsed) && (
            <>
              <div className="min-w-0 flex-1 text-left">
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{user?.name || 'User'}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.roleName || 'Staff'}</p>
              </div>
              <ChevronUp
                className={`h-4 w-4 text-slate-400 shrink-0 transition-transform duration-200 ${
                  profileOpen ? 'rotate-180' : ''
                }`}
              />
            </>
          )}
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen w-full flex bg-slate-50 dark:bg-slate-950">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`${
          collapsed ? 'w-[76px]' : 'w-64 lg:w-72'
        } shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hidden md:flex flex-col sticky top-0 h-screen transition-all duration-200 ease-out`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white dark:bg-slate-900 flex flex-col shadow-xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 w-full">
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="md:hidden rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-base font-bold text-slate-900 dark:text-white truncate">{t.dashboard}</span>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => setLang(lang === 'en' ? 'km' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-sm"
              title="Switch language"
            >
              <Languages className="h-3.5 w-3.5 text-amber-500" />
              <span>{lang === 'en' ? 'ខ្មែរ' : 'EN'}</span>
            </button>
            <button
              onClick={() => setDark(!dark)}
              className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
