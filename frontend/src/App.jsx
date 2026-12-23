import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppProvider } from './contexts/AppContext.jsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.jsx';
import { StoreLayout } from './layouts/StoreLayout.jsx';
import { AdminLayout } from './layouts/AdminLayout.jsx';
import { TopLoader } from './components/ui/TopLoader.jsx';
import { StorefrontPage } from './features/ecommerce/StorefrontPage.jsx';
import { ProductDetailPage } from './features/ecommerce/ProductDetailPage.jsx';
import { CartPage } from './features/ecommerce/CartPage.jsx';
import { ContactPage } from './features/ecommerce/ContactPage.jsx';
import { LoginPage } from './features/auth/LoginPage.jsx';
import { DashboardPage } from './features/dashboard/DashboardPage.jsx';
import { AnalyticsPage } from './features/analytics/AnalyticsPage.jsx';
import { ProductsPage } from './features/products/ProductsPage.jsx';
import { ProductCreatePage } from './features/products/ProductCreatePage.jsx';
import { CategoriesPage } from './features/products/CategoriesPage.jsx';
import { BrandsPage } from './features/products/BrandsPage.jsx';
import { InventoryPage } from './features/inventory/InventoryPage.jsx';
import { TransfersPage } from './features/inventory/TransfersPage.jsx';
import { OrdersPage } from './features/orders/OrdersPage.jsx';
import { PaymentsPage } from './features/payments/PaymentsPage.jsx';
import { PaymentSettingsPage } from './features/payments/PaymentSettingsPage.jsx';
import { PosPage } from './features/pos/PosPage.jsx';
import { AfterSalesPage } from './features/after-sales/AfterSalesPage.jsx';
import { TelegramPage } from './features/telegram/TelegramPage.jsx';
import { TelegramShopBotPage } from './features/telegram/TelegramShopBotPage.jsx';
import { ReportsPage } from './features/reports/ReportsPage.jsx';
import { SettingsPage } from './features/settings/SettingsPage.jsx';
import { ProfileAppearancePage } from './features/settings/ProfileAppearancePage.jsx';
import { BrandingPage } from './features/settings/BrandingPage.jsx';
import { ContactSettingsPage } from './features/settings/ContactSettingsPage.jsx';
import { SocialLinksPage } from './features/settings/SocialLinksPage.jsx';
import { UsersPage } from './features/users/UsersPage.jsx';
import { BranchesPage } from './features/branches/BranchesPage.jsx';
import { RolesPermissionsPage } from './features/users/RolesPermissionsPage.jsx';
import { RoleCreatePage } from './features/users/RoleCreatePage.jsx';
import { HeroSliderPage } from './features/web-manager/HeroSliderPage.jsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppProvider>
        <AuthProvider>
          <BrowserRouter>
            <TopLoader />
            <Routes>
              <Route element={<StoreLayout />}>
                <Route path="/" element={<StorefrontPage />} />
                <Route path="/products/:id" element={<ProductDetailPage />} />
                <Route path="/cart" element={<CartPage />} />
                <Route path="/contact" element={<ContactPage />} />
              </Route>

              <Route path="/login" element={<LoginPage />} />

              <Route
                element={
                  <ProtectedRoute>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/admin" element={<DashboardPage />} />
                <Route path="/admin/analytics" element={<AnalyticsPage />} />
                <Route path="/admin/products" element={<ProductsPage />} />
                <Route path="/admin/products/new" element={<ProductCreatePage />} />
                <Route path="/admin/products/:id/edit" element={<ProductCreatePage />} />
                <Route path="/admin/categories" element={<CategoriesPage />} />
                <Route path="/admin/brands" element={<BrandsPage />} />
                <Route path="/admin/inventory" element={<InventoryPage />} />
                <Route path="/admin/transfers" element={<TransfersPage />} />
                <Route path="/admin/orders" element={<OrdersPage />} />
                <Route path="/admin/payments" element={<PaymentsPage />} />
                <Route path="/admin/payments/settings" element={<PaymentSettingsPage />} />
                <Route path="/pos" element={<PosPage />} />
                <Route path="/admin/after-sales" element={<AfterSalesPage />} />
                <Route path="/admin/telegram" element={<TelegramPage />} />
                <Route path="/admin/telegram-shop" element={<TelegramShopBotPage />} />
                <Route path="/admin/reports" element={<ReportsPage />} />
                <Route path="/admin/settings" element={<SettingsPage />} />
                <Route path="/admin/profile" element={<ProfileAppearancePage />} />
                <Route path="/admin/settings/branding" element={<BrandingPage />} />
                <Route path="/admin/settings/contact" element={<ContactSettingsPage />} />
                <Route path="/admin/settings/social-links" element={<SocialLinksPage />} />
                <Route path="/admin/users" element={<UsersPage />} />
                <Route path="/admin/branches" element={<BranchesPage />} />
                <Route path="/admin/roles" element={<RolesPermissionsPage />} />
                <Route path="/admin/roles/new" element={<RoleCreatePage />} />
                <Route path="/admin/web-manager/hero-slider" element={<HeroSliderPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </AppProvider>
    </QueryClientProvider>
  );
}
