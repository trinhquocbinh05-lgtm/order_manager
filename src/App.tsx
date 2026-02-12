import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider, theme as antTheme, App as AntdApp } from 'antd';
import viVN from 'antd/locale/vi_VN';
import { AuthProvider } from '@/contexts/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import MainLayout from '@/layouts/MainLayout';

// Pages
import Login from '@/pages/auth/Login';
import ForgotPassword from '@/pages/auth/ForgotPassword';
import Dashboard from '@/pages/Dashboard';
import OrderList from '@/pages/orders/OrderList';
import CreateOrder from '@/pages/orders/CreateOrder';
import Approvals from '@/pages/Approvals';
import AssetList from '@/pages/maintenance/AssetList';
import MaintenanceRequestList from '@/pages/maintenance/RequestList';
import CreateMaintenanceRequest from '@/pages/maintenance/CreateRequest';
import ScanAsset from '@/pages/maintenance/ScanAsset';
import Settings from '@/pages/Settings';
import Reports from '@/pages/Reports';
import UserManagement from '@/pages/admin/UserManagement';
import CreateAsset from '@/pages/admin/CreateAsset';

// Ant Design theme configuration
const theme = {
  token: {
    colorPrimary: '#0056b3', // Updated to match Industrial Blue
    borderRadius: 8,
    fontFamily: "'Manrope', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  },
};

// Placeholder components for routes not yet implemented
const NotFound = () => (
  <div className="flex items-center justify-center min-h-[50vh]">
    <div className="text-center">
      <h1 className="text-6xl font-bold text-gray-300 mb-4">404</h1>
      <p className="text-gray-500 mb-4">Trang không tồn tại</p>
      <a href="/dashboard" className="text-blue-500 hover:underline">Về trang chủ</a>
    </div>
  </div>
);

const Unauthorized = () => (
  <div className="flex items-center justify-center min-h-[50vh]">
    <div className="text-center">
      <h1 className="text-6xl font-bold text-red-300 mb-4">403</h1>
      <p className="text-gray-500 mb-4">Bạn không có quyền truy cập trang này</p>
      <a href="/dashboard" className="text-blue-500 hover:underline">Về trang chủ</a>
    </div>
  </div>
);

const App: React.FC = () => {
  const [isDarkMode, setIsDarkMode] = React.useState(false);

  React.useEffect(() => {
    const checkTheme = () => {
      const savedTheme = localStorage.getItem('theme');
      // Enforce light mode by default for Vinamilk branding unless explicitly set to dark
      const shouldBeDark = savedTheme === 'dark';

      setIsDarkMode(shouldBeDark);
      if (shouldBeDark) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    };

    checkTheme();
    // Listen for custom event from Settings page
    window.addEventListener('theme-changed', checkTheme);
    // Listen for storage changes (multi-tab)
    window.addEventListener('storage', checkTheme);

    return () => {
      window.removeEventListener('theme-changed', checkTheme);
      window.removeEventListener('storage', checkTheme);
    };
  }, []);

  return (
    <ConfigProvider
      locale={viVN}
      theme={{
        ...theme,
        algorithm: isDarkMode ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
      }}
    >
      <AntdApp>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public routes */}
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/unauthorized" element={<Unauthorized />} />

              {/* Protected routes with layout */}
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                {/* Redirect root to dashboard */}
                <Route index element={<Navigate to="/dashboard" replace />} />

                {/* Dashboard */}
                <Route path="dashboard" element={<Dashboard />} />

                {/* Order Management */}
                <Route path="orders">
                  <Route index element={<Navigate to="list" replace />} />
                  <Route path="list" element={<OrderList />} />
                  <Route path="create" element={<CreateOrder />} />
                  <Route path="edit/:id" element={<CreateOrder />} /> {/* Reuse CreateOrder form for editing */}
                  <Route path="edit/:id" element={<CreateOrder />} /> {/* Reuse CreateOrder form for editing */}
                  <Route path=":id" element={<div>Order Detail - Coming Soon</div>} />
                </Route>

                {/* Approvals - NEW */}
                <Route path="approvals" element={<Approvals />} />

                {/* Maintenance Management */}
                <Route path="maintenance">
                  <Route index element={<Navigate to="requests" replace />} />
                  <Route path="assets" element={<AssetList />} />
                  <Route path="requests" element={<MaintenanceRequestList />} />
                  <Route path="create" element={<CreateMaintenanceRequest />} />
                  <Route path="scan" element={<ScanAsset />} />
                  <Route path="asset/:id" element={<div>Asset Detail - Coming Soon</div>} />
                  <Route path="request/:id" element={<div>Request Detail - Coming Soon</div>} />
                </Route>

                {/* Admin routes */}
                <Route path="admin">
                  <Route path="users" element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <UserManagement />
                    </ProtectedRoute>
                  } />
                  <Route path="roles" element={<div>Role Management - Coming Soon</div>} />
                  <Route path="assets/create" element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <CreateAsset />
                    </ProtectedRoute>
                  } />
                  <Route path="assets" element={<Navigate to="/maintenance/assets" replace />} />
                  <Route path="settings" element={<div>System Settings - Coming Soon</div>} />
                </Route>

                {/* User routes */}
                <Route path="profile" element={<div>Profile - Coming Soon</div>} />
                <Route path="settings" element={<Settings />} />
                <Route path="notifications" element={<div>Notifications - Coming Soon</div>} />
                <Route path="reports" element={<Reports />} />

                {/* 404 */}
                <Route path="*" element={<NotFound />} />
              </Route>

              {/* Catch all */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
};

export default App;
