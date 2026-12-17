import { api } from '../../services/api';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { COMPANY } from '../../utils/company';

const ADMIN_ROLES = new Set(['SUPERADMIN', 'ADMIN', 'VENDEDOR', 'INVENTARIO', 'CAJERO', 'GERENTE', 'CONTADOR', 'AUDITOR']);

export default function Login() {
  const { login } = useAuth();
  const ui = useUI();
  const nav = useNavigate();
  const [sp] = useSearchParams();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const [captcha, setCaptcha] = useState<{id: string; image: string}>();
  const [answer, setAnswer] = useState('');
  const [revision, reload] = useState(0);
  useEffect(() => {
    let live = true;
    setAnswer('');
    setCaptcha(undefined);
    api.get('/auth/captcha').then(r => { if (live) setCaptcha(r.data); })
      .catch(() => { if (live) setError('No se pudo cargar el código. Pulse Renovar.'); });
    return () => { live = false; };
  }, [revision]);

  const redirect = sp.get('redirect');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (identifier.trim().length < 3) {
      setError('Ingrese su correo electrónico o nombre de usuario.');
      return;
    }
    if (!password) {
      setError('Ingrese su contraseña.');
      return;
    }
    if (!captcha || busy) return;
    if (!/^\d{6}$/.test(answer)) {
      setError('Ingrese los seis dígitos de la imagen.');
      return;
    }
    setBusy(true);
    try {
      const user = await login(identifier.trim(), password, captcha.id, answer);
      ui.success(`Bienvenido, ${user.fullName}`);
      const isStaff = user.roles.some((r) => ADMIN_ROLES.has(r));
      if (user.mustChangePassword) {
        nav(isStaff ? '/admin/mi-perfil' : '/mi-cuenta', { replace: true });
        return;
      }
      if (redirect && /^\/(?![\\/])/.test(redirect)) {
        if (redirect.startsWith('/admin') && !isStaff) {
          nav('/mi-cuenta', { replace: true });
          return;
        }
        nav(redirect, { replace: true });
        return;
      }
      nav(isStaff ? '/admin' : '/mi-cuenta', { replace: true });
    } catch (err: any) {
      reload(x => x + 1);
      setError(err.message || 'No se pudo iniciar sesión');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-neutral-100 lg:flex-row">
      {/* Panel institucional izquierdo */}
      <div className="flex flex-col justify-between bg-gradient-to-br from-brand-900 via-brand-800 to-neutral-900 p-8 text-white lg:w-5/12 lg:p-12">
        <div>
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-medium text-brand-100 hover:text-white">
            <ArrowLeft className="h-4 w-4" />
            Volver al sitio público
          </Link>
          <div className="mt-8 flex items-center gap-4">
            <img src={COMPANY.logo} alt={COMPANY.name} className="h-16 w-16 rounded-lg bg-white object-cover shadow-lg" />
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight">{COMPANY.name}</h1>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-brand-200">{COMPANY.slogan}</p>
            </div>
          </div>
          <h2 className="mt-10 text-2xl font-bold leading-snug sm:text-3xl">
            Plataforma comercial y gestión integral para transporte pesado
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-brand-100">
            Acceda con su cuenta de cliente para consultar sus reservas, cotizaciones y compras, o ingrese como personal autorizado para administrar inventario, ventas y finanzas.
          </p>
        </div>

        <div className="mt-10 space-y-3 border-t border-white/15 pt-6 text-xs text-brand-100">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
            <span>Sesiones cifradas con cookies HttpOnly y control de acceso por roles</span>
          </div>
          <p className="text-neutral-400">{COMPANY.address} · {COMPANY.phone}</p>
        </div>
      </div>

      {/* Formulario derecho */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-xl border border-neutral-200 bg-white p-7 shadow-sm sm:p-8">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-neutral-900">Iniciar sesión</h2>
            <p className="mt-1 text-sm text-neutral-500">Ingrese sus credenciales para continuar en ViracochaTyres.</p>
          </div>

          {error && (
            <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={submit} className="space-y-4" noValidate>
            <div>
              <label className="label" htmlFor="login-identifier">Correo electrónico o usuario</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
                <input
                  id="login-identifier"
                  type="text"
                  className="input pl-9"
                  placeholder="Correo o nombre de usuario"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                  autoFocus
                />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="login-password">Contraseña</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-neutral-400" />
                <input
                  id="login-password"
                  type={showPw ? 'text' : 'password'}
                  className="input pl-9 pr-10"
                  placeholder="••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-2.5 top-2.5 text-neutral-400 hover:text-neutral-700"
                  aria-label={showPw ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {captcha && <img src={captcha.image} alt="Código de seis dígitos" />}
              <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => reload(x => x + 1)}>Renovar</button>
            </div>
            <label className="block">Ingrese los seis dígitos
              <input aria-label="Seis dígitos del CAPTCHA" autoComplete="off" required className="input text-center tracking-widest" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={answer} onChange={e => setAnswer(e.target.value)} />
            </label>
            <Link to="/recuperar" className="block text-sm text-brand-700 underline">Olvidé mi contraseña</Link>
            <button type="submit" className="btn-primary w-full py-2.5" disabled={busy || !captcha}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {busy ? 'Verificando…' : 'Ingresar al sistema'}
            </button>
          </form>

          <div className="mt-6 border-t border-neutral-200 pt-5 text-center text-sm text-neutral-600">
            <p>
              ¿Es cliente nuevo?{' '}
              <Link to="/registro" className="font-semibold text-brand-700 hover:underline">
                Crear cuenta de cliente
              </Link>
            </p>
            <p className="mt-2">
              <Link to="/catalogo" className="text-xs text-neutral-500 hover:text-neutral-800 hover:underline">
                Explorar catálogo público sin iniciar sesión
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
