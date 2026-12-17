import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Bot,
  Boxes,
  CalendarClock,
  ChevronDown,
  CircleDollarSign,
  CircleDot,
  ExternalLink,
  FileBarChart,
  FileText,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Truck,
  UserCog,
  Users,
  Warehouse as WhIcon,
  X,
} from 'lucide-react';
import { COMPANY } from '../utils/company';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';
import { dashboardService } from '../services/dashboard.service';

interface NavItem {
  to: string;
  label: string;
  icon: any;
  end?: boolean;
  perms: string[];
}

const NAV: { group?: string; items: NavItem[] }[] = [
  { items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, perms: ['dashboard.view'] }] },
  { items: [{ to: '/admin/asistente', label: 'Asistente comercial', icon: Bot, perms: ['dashboard.view'] }] },
  {
    group: 'Inventario',
    items: [
      { to: '/admin/productos', label: 'Productos', icon: Package, perms: ['products.read'] },
      { to: '/admin/llantas-usadas', label: 'Llantas usadas', icon: CircleDot, perms: ['used_tires.read'] },
      { to: '/admin/inventario', label: 'Inventario general', icon: Boxes, perms: ['inventory.read'] },
      { to: '/admin/almacenes', label: 'Almacenes', icon: WhIcon, perms: ['warehouses.read'] },
    ],
  },
  {
    group: 'Operaciones',
    items: [
      { to: '/admin/compras', label: 'Compras e importaciones', icon: Truck, perms: ['purchases.read'] },
      { to: '/admin/cotizaciones', label: 'Cotizaciones', icon: FileText, perms: ['quotations.read'] },
      { to: '/admin/ventas', label: 'Ventas', icon: ShoppingCart, perms: ['sales.read'] },
      { to: '/admin/reservas', label: 'Reservas', icon: CalendarClock, perms: ['reservations.read'] },
    ],
  },
  {
    group: 'Contactos',
    items: [
      { to: '/admin/clientes', label: 'Clientes', icon: Users, perms: ['customers.read'] },
      { to: '/admin/proveedores', label: 'Proveedores', icon: ShoppingBag, perms: ['suppliers.read'] },
      { to: '/admin/consultas', label: 'Consultas web', icon: MessageSquare, perms: ['inquiries.read'] },
    ],
  },
  {
    group: 'Gestión',
    items: [
      { to: '/admin/finanzas', label: 'Finanzas', icon: CircleDollarSign, perms: ['finance.read'] },
      { to: '/admin/recibos', label: 'Recibos', icon: Receipt, perms: ['payments.read'] },
      { to: '/admin/reportes', label: 'Reportes', icon: FileBarChart, perms: ['reports.view'] },
      { to: '/admin/configuracion', label: 'Configuración', icon: Settings, perms: ['settings.read'] },
    ],
  },
  {
    group: 'Seguridad',
    items: [
      { to: '/admin/usuarios', label: 'Usuarios y roles', icon: UserCog, perms: ['users.read'] },
      { to: '/admin/auditoria', label: 'Auditoría', icon: ShieldCheck, perms: ['audit.read'] },
    ],
  },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'VT';
}

export default function AdminLayout() {
  const { user, hasAnyPermission, hasPermission, logout } = useAuth();
  const ui = useUI();

  const [open, setOpen] = useState(false);
  const [bell, setBell] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [q, setQ] = useState('');
  const [notes, setNotes] = useState<{ text: string; to: string }[]>([]);
  const [results, setResults] = useState<{ label: string; sub: string; to: string }[]>([]);

  const loc = useLocation();
  const nav = useNavigate();
  const bellRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const canDashboard = hasPermission('dashboard.view');

  useEffect(() => {
    setOpen(false);
    setBell(false);
    setUserMenu(false);
    setQ('');
  }, [loc.pathname]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (!bellRef.current?.contains(e.target as Node)) setBell(false);
      if (!userRef.current?.contains(e.target as Node)) setUserMenu(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  useEffect(() => {
    if (!canDashboard) {
      setNotes([]);
      return;
    }
    dashboardService.notifications().then(setNotes).catch(() => setNotes([]));
  }, [canDashboard, loc.pathname]);

  useEffect(() => {
    if (!canDashboard || q.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => {
      dashboardService.search(q).then(setResults).catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, canDashboard]);

  const visibleGroups = NAV.map((g) => ({
    ...g,
    items: g.items.filter((it) => hasAnyPermission(it.perms)),
  })).filter((g) => g.items.length > 0);

  const handleLogout = async () => {
    await logout();
    ui.info('Sesión cerrada correctamente');
    nav('/login', { replace: true });
  };

  return (
    <div className="min-h-screen lg:pl-64">
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-neutral-900 text-neutral-300 transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
          <img src={COMPANY.logo} alt="ViracochaTyres" className="h-11 w-11 rounded bg-white object-cover" />
          <div className="leading-tight">
            <p className="font-bold text-white">ViracochaTyres</p>
            <p className="text-[11px] text-neutral-400">Gestión empresarial</p>
          </div>
          <button className="ml-auto lg:hidden" onClick={() => setOpen(false)} aria-label="Cerrar menú">
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {visibleGroups.map((g, i) => (
            <div key={i} className="mb-3">
              {g.group && <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">{g.group}</p>}
              {g.items.map((it) => (
                <NavLink
                  key={it.to}
                  to={it.to}
                  end={it.end}
                  className={({ isActive }) =>
                    `mb-0.5 flex min-h-11 items-center gap-3 rounded-md px-3 py-2 text-sm ${
                      isActive ? 'bg-brand-700 text-white' : 'hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <it.icon className="h-4 w-4" />
                  {it.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <Link to="/" className="flex items-center gap-2 border-t border-white/10 px-5 py-3 text-xs hover:text-white">
          <ExternalLink className="h-3.5 w-3.5" />
          Ver sitio público
        </Link>
      </aside>

      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-neutral-200 bg-white px-4 py-2.5">
        <button className="flex h-11 w-11 shrink-0 items-center justify-center lg:hidden" onClick={() => setOpen(true)} aria-label="Menú">
          <Menu className="h-6 w-6" />
        </button>

        {canDashboard ? (
          <div className="relative min-w-0 max-w-md flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
            <input
              className="input pl-9"
              placeholder="Buscar producto, cliente, venta…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            {q.length >= 2 && (
              <div className="absolute left-0 right-0 top-11 z-30 max-h-80 overflow-y-auto rounded-md border bg-white shadow-lg">
                {results.length ? (
                  results.map((r, i) => (
                    <button key={i} onClick={() => nav(r.to)} className="block w-full px-3 py-2 text-left text-sm hover:bg-neutral-50">
                      <span className="font-medium">{r.label}</span>
                      <span className="ml-2 text-xs text-neutral-500">{r.sub}</span>
                    </button>
                  ))
                ) : (
                  <p className="p-3 text-sm text-neutral-500">Sin resultados</p>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1" />
        )}

        <div className="ml-auto flex items-center gap-3">
          {canDashboard && (
            <div className="relative" ref={bellRef}>
              <button className="relative rounded-full p-2 hover:bg-neutral-100" onClick={() => setBell(!bell)} aria-label="Notificaciones">
                <Bell className="h-5 w-5" />
                {!!notes?.length && (
                  <span className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-700 text-[10px] text-white">
                    {notes.length}
                  </span>
                )}
              </button>
              {bell && (
                <div className="absolute right-0 top-11 w-72 rounded-md border bg-white shadow-lg">
                  <p className="border-b px-3 py-2 text-xs font-semibold uppercase text-neutral-500">Notificaciones</p>
                  {notes?.length ? (
                    notes.map((n, i) => (
                      <button key={i} onClick={() => nav(n.to)} className="block w-full px-3 py-2.5 text-left text-sm hover:bg-neutral-50">
                        {n.text}
                      </button>
                    ))
                  ) : (
                    <p className="p-3 text-sm text-neutral-500">Sin notificaciones</p>
                  )}
                </div>
              )}
            </div>
          )}

          {user && (
            <div className="relative" ref={userRef}>
              <button
                type="button"
                onClick={() => setUserMenu(!userMenu)}
                className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-neutral-100"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-700 text-xs font-bold text-white">
                  {initials(user.fullName)}
                </div>
                <div className="hidden text-left leading-tight sm:block">
                  <p className="text-sm font-semibold text-neutral-900">{user.fullName}</p>
                  <p className="text-[11px] text-neutral-500">{user.roles.join(' · ')}</p>
                </div>
                <ChevronDown className="h-4 w-4 text-neutral-400" />
              </button>

              {userMenu && (
                <div className="absolute right-0 top-11 z-30 w-56 rounded-md border border-neutral-200 bg-white py-1 shadow-lg">
                  <div className="border-b px-3 py-2">
                    <p className="truncate text-xs font-semibold text-neutral-900">{user.fullName}</p>
                    <p className="truncate text-[11px] text-neutral-500">{user.email}</p>
                  </div>
                  <Link
                    to="/admin/mi-perfil"
                    className="flex items-center gap-2 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50"
                  >
                    <KeyRound className="h-4 w-4 text-neutral-500" />
                    Mi perfil y seguridad
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm text-red-600 hover:bg-red-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Cerrar sesión
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      <main className="p-4 sm:p-6">
        {user?.mustChangePassword && loc.pathname !== '/admin/mi-perfil' && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>Debe actualizar su contraseña temporal por seguridad.</span>
            </div>
            <Link to="/admin/mi-perfil" className="font-semibold text-brand-800 underline">
              Cambiar contraseña ahora
            </Link>
          </div>
        )}
        <Outlet />
      </main>
    </div>
  );
}
