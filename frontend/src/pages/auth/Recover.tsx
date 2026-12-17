import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import { PasswordStrength, evaluatePassword } from '../../components/auth/PasswordStrength';

export default function Recover() {
  const [token] = useState(() => window.location.hash.slice(1));
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (token) window.history.replaceState(window.history.state, '', '/recuperar');
  }, [token]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (token && password !== form.get('confirm')) return setError('Las contraseñas no coinciden');
    setBusy(true);
    setError('');
    try {
      if (token) await api.post('/auth/reset-password', { token, password });
      else await api.post('/auth/forgot-password', { email: form.get('email') });
      setPassword('');
      setDone(true);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return <main className="mx-auto max-w-md px-4 py-10">
    <h1 className="my-6 text-xl font-bold">Recuperar acceso a ViracochaTyres</h1>
    {done ? <p role="status">{token ? 'Contraseña actualizada. Inicie sesión de nuevo.' :
      'Solicitud recibida. Revise su bandeja y el correo no deseado. Si recibe un enlace, tendrá 15 minutos para usarlo. Si no llega, contacte al administrador.'}</p> :
      <form className="card space-y-4 p-5" onSubmit={submit}>
        {token ? <>
          <label className="block">Nueva contraseña<input required className="input" autoComplete="new-password" type="password" maxLength={128} value={password} onChange={e => setPassword(e.target.value)} /></label>
          <PasswordStrength password={password} />
          <label className="block">Confirmar contraseña<input required className="input" type="password" autoComplete="new-password" name="confirm" /></label>
        </> : <label className="block">Correo registrado<input required className="input" type="email" name="email" /></label>}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="btn-primary min-h-11 w-full" disabled={busy || (!!token && !evaluatePassword(password).valid)}>{busy ? 'Procesando…' : token ? 'Cambiar contraseña' : 'Solicitar enlace'}</button>
      </form>}
    <Link className="mt-5 block text-brand-700 underline" to="/login">Volver al ingreso</Link>
  </main>;
}
