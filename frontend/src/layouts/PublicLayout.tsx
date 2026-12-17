import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Clock, LogIn, LogOut, Mail, MapPin, Menu, MessageCircle, Phone, Shield, User, UserPlus, X } from 'lucide-react';
import { COMPANY, waLink } from '../utils/company';
import { useAuth } from '../context/AuthContext';
import { useUI } from '../context/UIContext';

const LINKS = [
  { to: '/', label: 'Inicio', end: true },
  { to: '/catalogo', label: 'Catálogo' },
  { to: '/categorias', label: 'Categorías' },
  { to: '/nosotros', label: 'Nosotros' },
  { to: '/contacto', label: 'Contacto' },
];

export default function PublicLayout() {
  const [open, setOpen] = useState(false);
  const { user, isAuthenticated, isAdminStaff, logout } = useAuth();
  const ui = useUI();
  const nav = useNavigate();

  const handleLogout = async () => {
    await logout();
    setOpen(false);
    ui.info('Sesión cerrada');
    nav('/');
  };

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <div className="bg-brand-900 py-1.5 text-center text-xs text-white">
        Llantas nuevas y usadas · Aros · Cámaras · Ponchillos · Accesorios — {COMPANY.whatsappLabel}
      </div>
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2">
          <Link to="/" className="flex items-center gap-3">
            <img src={COMPANY.logo} alt="ViracochaTyres" className="h-14 w-14 object-cover" />
            <div className="hidden leading-tight sm:block">
              <p className="text-xl font-extrabold text-brand-700">ViracochaTyres</p>
              <p className="text-[10px] font-semibold tracking-wide text-neutral-500">{COMPANY.slogan}</p>
            </div>
          </Link>

          <nav className="ml-auto hidden items-center gap-1 md:flex">
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) =>
                  `rounded px-3 py-2 text-sm font-semibold ${isActive ? 'text-brand-700' : 'text-neutral-700 hover:text-brand-700'}`
                }
              >
                {l.label}
              </NavLink>
            ))}

            {!isAuthenticated ? (
              <div className="ml-2 flex items-center gap-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded border border-brand-700 px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50"
                >
                  <LogIn className="h-4 w-4" />
                  Iniciar sesión
                </Link>
                <Link
                  to="/registro"
                  className="inline-flex items-center gap-1.5 rounded bg-brand-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-800"
                >
                  <UserPlus className="h-4 w-4" />
                  Registrarse
                </Link>
              </div>
            ) : (
              <div className="ml-2 flex items-center gap-2">
                {isAdminStaff ? (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 rounded bg-brand-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-800"
                  >
                    <Shield className="h-4 w-4" />
                    Panel administrativo
                  </Link>
                ) : (
                  <Link
                    to="/mi-cuenta"
                    className="inline-flex items-center gap-1.5 rounded border border-brand-700 px-3 py-1.5 text-sm font-semibold text-brand-700 hover:bg-brand-50"
                  >
                    <User className="h-4 w-4" />
                    {user?.fullName.split(' ')[0]}
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  className="inline-flex items-center gap-1 rounded border border-neutral-300 px-2.5 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            )}
          </nav>

          <button className="ml-auto md:hidden" onClick={() => setOpen(!open)} aria-label="Menú">
            {open ? <X /> : <Menu />}
          </button>
        </div>

        {open && (
          <nav className="border-t px-4 py-2 md:hidden">
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                onClick={() => setOpen(false)}
                className="block py-2.5 text-sm font-semibold text-neutral-700"
              >
                {l.label}
              </NavLink>
            ))}
            <div className="mt-2 border-t pt-2">
              {!isAuthenticated ? (
                <>
                  <NavLink to="/login" onClick={() => setOpen(false)} className="block py-2 text-sm font-semibold text-brand-700">
                    Iniciar sesión
                  </NavLink>
                  <NavLink to="/registro" onClick={() => setOpen(false)} className="block py-2 text-sm font-semibold text-neutral-700">
                    Crear cuenta de cliente
                  </NavLink>
                </>
              ) : (
                <>
                  {isAdminStaff ? (
                    <NavLink to="/admin" onClick={() => setOpen(false)} className="block py-2 text-sm font-semibold text-brand-700">
                      Panel administrativo
                    </NavLink>
                  ) : (
                    <NavLink to="/mi-cuenta" onClick={() => setOpen(false)} className="block py-2 text-sm font-semibold text-brand-700">
                      Mi cuenta ({user?.fullName})
                    </NavLink>
                  )}
                  <button type="button" onClick={handleLogout} className="block py-2 text-sm font-semibold text-red-600">
                    Cerrar sesión
                  </button>
                </>
              )}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-neutral-900 text-sm text-neutral-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 md:grid-cols-3">
          <div>
            <img src={COMPANY.logo} className="mb-3 h-20 w-20 rounded bg-white object-cover" alt={COMPANY.name} />
            <p className="font-bold text-white">ViracochaTyres</p>
            <p className="mt-1 text-xs text-neutral-400">{COMPANY.slogan}</p>
          </div>
          <div>
            <p className="mb-3 font-semibold text-white">Navegación</p>
            {LINKS.map((l) => (
              <Link key={l.to} to={l.to} className="block py-0.5 hover:text-white">
                {l.label}
              </Link>
            ))}
            <Link to="/login" className="block py-0.5 text-brand-300 hover:text-white">
              Acceso clientes y personal
            </Link>
          </div>
          <div className="space-y-2">
            <p className="mb-3 font-semibold text-white">Contacto</p>
            <p className="flex gap-2">
              <MapPin className="h-4 w-4 shrink-0" />
              {COMPANY.address}
            </p>
            <p className="flex gap-2">
              <Phone className="h-4 w-4" />
              <a href={'tel:' + COMPANY.phone.replace(/[^+0-9]/g, '')}>{COMPANY.phone}</a>
            </p>
            <p className="flex gap-2">
              <Mail className="h-4 w-4" />
              <a className="break-all" href={'mailto:' + COMPANY.email}>{COMPANY.email}</a>
            </p>
            {COMPANY.hours && <p className="flex gap-2">
              <Clock className="h-4 w-4 shrink-0" />
              {COMPANY.hours}
            </p>}
          </div>
        </div>
        <div className="border-t border-white/10 py-3 text-center text-xs text-neutral-500">
          © {new Date().getFullYear()} ViracochaTyres · Comercio de llantas y accesorios para transporte pesado.
        </div>
      </footer>

      <a
        href={waLink('Hola ViracochaTyres, quisiera hacer una consulta.')}
        target="_blank"
        rel="noreferrer"
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-emerald-700"
      >
        <MessageCircle className="h-5 w-5" />
        <span className="hidden sm:inline">WhatsApp</span>
      </a>
    </div>
  );
}
