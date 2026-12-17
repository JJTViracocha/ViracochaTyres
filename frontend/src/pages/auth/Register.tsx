import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useUI } from '../../context/UIContext';
import { COMPANY } from '../../utils/company';
import { PasswordStrength, evaluatePassword } from '../../components/auth/PasswordStrength';

export default function Register() {
  const { register } = useAuth();
  const ui = useUI();
  const nav = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nit, setNit] = useState('');
  const [city, setCity] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 3) return setError('Ingrese su nombre completo o razón social (mínimo 3 caracteres).');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Ingrese un correo electrónico válido.');
    if (!/^\+?(?:[ -]*\d){7,15}$/.test(phone.trim())) return setError('Ingrese un teléfono o WhatsApp válido.');
    if (!evaluatePassword(password).valid) return setError('La contraseña no cumple todos los requisitos de seguridad.');
    if (password !== confirm) return setError('Las contraseñas no coinciden.');

    setBusy(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        nit: nit.trim() || undefined,
        city: city.trim() || undefined,
        password,
      });
      ui.success('Cuenta de cliente creada correctamente');
      nav('/mi-cuenta', { replace: true });
    } catch (err: any) {
      setError(err.message || 'No se pudo completar el registro');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-100 p-4 py-10">
      <div className="w-full max-w-lg rounded-xl border border-neutral-200 bg-white p-7 shadow-sm sm:p-8">
        <div className="mb-5 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-brand-700">
            <ArrowLeft className="h-3.5 w-3.5" />
            Sitio público
          </Link>
          <img src={COMPANY.logo} alt={COMPANY.name} className="h-10 w-10 rounded object-cover" />
        </div>

        <h1 className="text-2xl font-bold text-neutral-900">Registro de cliente</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Cree su cuenta en ViracochaTyres para consultar sus cotizaciones, reservas y compras.
        </p>

        {error && (
          <div role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-2" noValidate>
          <div className="sm:col-span-2">
            <label className="label">Nombre completo o empresa</label>
            <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ej. Transportes Illimani S.R.L." />
          </div>
          <div>
            <label className="label">Correo electrónico</label>
            <input type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="correo@ejemplo.com" autoComplete="email" />
          </div>
          <div>
            <label className="label">Teléfono / WhatsApp</label>
            <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="70000000" />
          </div>
          <div>
            <label className="label">NIT / CI (opcional)</label>
            <input className="input" value={nit} onChange={(e) => setNit(e.target.value)} />
          </div>
          <div>
            <label className="label">Ciudad (opcional)</label>
            <input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="La Paz / El Alto / Santa Cruz" />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Contraseña</label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                className="input pr-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
              />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-2.5 top-2.5 text-neutral-400 hover:text-neutral-700">
                {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <PasswordStrength password={password} />
          </div>
          <div className="sm:col-span-2">
            <label className="label">Confirmar contraseña</label>
            <input
              type={showPw ? 'text' : 'password'}
              className="input"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div className="sm:col-span-2 pt-2">
            <button type="submit" className="btn-primary w-full py-2.5" disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              {busy ? 'Creando cuenta…' : 'Registrarme como cliente'}
            </button>
          </div>
        </form>

        <p className="mt-5 text-center text-sm text-neutral-600">
          ¿Ya tiene una cuenta?{' '}
          <Link to="/login" className="font-semibold text-brand-700 hover:underline">
            Iniciar sesión
          </Link>
        </p>
      </div>
    </div>
  );
}
