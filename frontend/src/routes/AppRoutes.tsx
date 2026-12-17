import Assistant from '../pages/admin/Assistant';
import Recover from '../pages/auth/Recover';
import { Link, Route, Routes } from 'react-router-dom';
import AdminLayout from '../layouts/AdminLayout';
import PublicLayout from '../layouts/PublicLayout';
import { RequireAdminPanel, RequireAuth, RequirePermission } from '../components/auth/RouteGuards';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import AccessDenied from '../pages/auth/AccessDenied';
import ClientAccount from '../pages/public/ClientAccount';
import Dashboard from '../pages/admin/Dashboard';
import Products from '../pages/admin/Products';
import UsedTires from '../pages/admin/UsedTires';
import Inventory from '../pages/admin/Inventory';
import Warehouses from '../pages/admin/Warehouses';
import Purchases from '../pages/admin/Purchases';
import Sales from '../pages/admin/Sales';
import Reservations from '../pages/admin/Reservations';
import Contacts from '../pages/admin/Contacts';
import Inquiries from '../pages/admin/Inquiries';
import Finance from '../pages/admin/Finance';
import Reports from '../pages/admin/Reports';
import Quotations from '../pages/admin/Quotations';
import Receipts from '../pages/admin/Receipts';
import SettingsPage from '../pages/admin/Settings';
import UsersPage from '../pages/admin/Users';
import AuditPage from '../pages/admin/Audit';
import AdminProfile from '../pages/admin/Profile';
import Home from '../pages/public/Home';
import Catalog from '../pages/public/Catalog';
import ProductDetail from '../pages/public/ProductDetail';
import { About, Contact } from '../pages/public/Static';

const NotFound = () => (
  <div className="p-16 text-center">
    <h1 className="text-3xl font-bold text-brand-700">Página no encontrada</h1>
    <Link to="/" className="mt-4 inline-block text-sm underline">
      Volver al inicio
    </Link>
  </div>
);

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="login" element={<Login />} />
      <Route path="recuperar" element={<Recover />} />
      <Route path="registro" element={<Register />} />
      <Route path="acceso-denegado" element={<AccessDenied />} />

      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="catalogo" element={<Catalog />} />
        <Route path="categorias" element={<Catalog categoriesView />} />
        <Route path="catalogo/:id" element={<ProductDetail />} />
        <Route path="nosotros" element={<About />} />
        <Route path="contacto" element={<Contact />} />
        <Route
          path="mi-cuenta"
          element={
            <RequireAuth>
              <ClientAccount />
            </RequireAuth>
          }
        />
      </Route>

      <Route
        path="admin"
        element={
          <RequireAdminPanel>
            <AdminLayout />
          </RequireAdminPanel>
        }
      >
        <Route index element={<RequirePermission permissions={['dashboard.view']}><Dashboard /></RequirePermission>} />
        <Route path="asistente" element={<RequirePermission permissions={['dashboard.view']}><Assistant /></RequirePermission>} />
        <Route path="productos" element={<RequirePermission permissions={['products.read']}><Products /></RequirePermission>} />
        <Route path="llantas-usadas" element={<RequirePermission permissions={['used_tires.read']}><UsedTires /></RequirePermission>} />
        <Route path="inventario" element={<RequirePermission permissions={['inventory.read']}><Inventory /></RequirePermission>} />
        <Route path="almacenes" element={<RequirePermission permissions={['warehouses.read']}><Warehouses /></RequirePermission>} />
        <Route path="compras" element={<RequirePermission permissions={['purchases.read']}><Purchases /></RequirePermission>} />
        <Route path="cotizaciones" element={<RequirePermission permissions={['quotations.read']}><Quotations /></RequirePermission>} />
        <Route path="recibos" element={<RequirePermission permissions={['payments.read']}><Receipts /></RequirePermission>} />
        <Route path="ventas" element={<RequirePermission permissions={['sales.read']}><Sales /></RequirePermission>} />
        <Route path="reservas" element={<RequirePermission permissions={['reservations.read']}><Reservations /></RequirePermission>} />
        <Route path="clientes" element={<RequirePermission permissions={['customers.read']}><Contacts kind="customers" /></RequirePermission>} />
        <Route path="proveedores" element={<RequirePermission permissions={['suppliers.read']}><Contacts kind="suppliers" /></RequirePermission>} />
        <Route path="consultas" element={<RequirePermission permissions={['inquiries.read']}><Inquiries /></RequirePermission>} />
        <Route path="finanzas" element={<RequirePermission permissions={['finance.read']}><Finance /></RequirePermission>} />
        <Route path="reportes" element={<RequirePermission permissions={['reports.view']}><Reports /></RequirePermission>} />
        <Route path="configuracion" element={<RequirePermission permissions={['settings.read']}><SettingsPage /></RequirePermission>} />
        <Route path="usuarios" element={<RequirePermission permissions={['users.read']}><UsersPage /></RequirePermission>} />
        <Route path="auditoria" element={<RequirePermission permissions={['audit.read']}><AuditPage /></RequirePermission>} />
        <Route path="mi-perfil" element={<AdminProfile />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
