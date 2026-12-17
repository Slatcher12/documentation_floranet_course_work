import { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import { useAuth } from './context/AuthContext';
import AdminLayout from './pages/admin/AdminLayout';
import AdminBouquets from './pages/admin/AdminBouquets';
import AdminCustomers from './pages/admin/AdminCustomers';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminFlowers from './pages/admin/AdminFlowers';
import AdminOptions from './pages/admin/AdminOptions';
import AdminOrders from './pages/admin/AdminOrders';
import AdminPromotions from './pages/admin/AdminPromotions';
import AdminReports from './pages/admin/AdminReports';
import AdminSalons from './pages/admin/AdminSalons';
import AdminSettings from './pages/admin/AdminSettings';
import BouquetPage from './pages/BouquetPage';
import Cabinet from './pages/Cabinet';
import CartPage from './pages/CartPage';
import Catalog from './pages/Catalog';
import Constructor from './pages/Constructor';
import Home from './pages/Home';
import { LoginPage, RegisterPage } from './pages/Auth';
import OrderPage from './pages/OrderPage';
import SalonsPage from './pages/SalonsPage';

function RequireAuth({ children, role }: { children: ReactNode; role?: 'admin' }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (role && user.role !== role) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="catalog" element={<Catalog />} />
        <Route path="bouquets/:id" element={<BouquetPage />} />
        <Route path="constructor" element={<Constructor />} />
        <Route path="salons" element={<SalonsPage />} />
        <Route path="cart" element={<CartPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="cabinet/*" element={<RequireAuth><Cabinet /></RequireAuth>} />
        <Route path="orders/:id" element={<RequireAuth><OrderPage /></RequireAuth>} />
        <Route path="admin" element={<RequireAuth role="admin"><AdminLayout /></RequireAuth>}>
          <Route index element={<AdminDashboard />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="bouquets" element={<AdminBouquets />} />
          <Route path="flowers" element={<AdminFlowers />} />
          <Route path="options" element={<AdminOptions />} />
          <Route path="salons" element={<AdminSalons />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="promotions" element={<AdminPromotions />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="settings" element={<AdminSettings />} />
        </Route>
        <Route path="*" element={<div className="container page"><h1>404</h1><p>Сторінку не знайдено 🥀</p></div>} />
      </Route>
    </Routes>
  );
}
