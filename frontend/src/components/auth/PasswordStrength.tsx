import { Check, Circle } from 'lucide-react';

export function evaluatePassword(pw: string) {
  const checks = [
    { label: 'De 10 a 128 caracteres', ok: pw.length >= 10 && pw.length <= 128 },
    { label: 'Una letra mayúscula', ok: /[A-Z]/.test(pw) },
    { label: 'Una letra minúscula', ok: /[a-z]/.test(pw) },
    { label: 'Un número', ok: /\d/.test(pw) },
    { label: 'Un símbolo (!@#$%...)', ok: /[^A-Za-z0-9]/.test(pw) },
  ];
  const score = checks.filter((c) => c.ok).length;
  return { checks, score, valid: score === checks.length };
}

export function PasswordStrength({ password }: { password: string }) {
  if (!password) return null;
  const { checks, score } = evaluatePassword(password);
  const barColor =
    score <= 2 ? 'bg-red-500' : score === 3 ? 'bg-amber-500' : score === 4 ? 'bg-sky-500' : 'bg-emerald-600';
  const label = score <= 2 ? 'Débil' : score < 5 ? 'Intermedia' : 'Fuerte';

  return (
    <div className="mt-2 rounded-md border border-neutral-200 bg-neutral-50 p-3 text-xs">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="font-semibold text-neutral-600">Seguridad de la contraseña</span>
        <span className="font-bold text-neutral-800">{label}</span>
      </div>
      <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200">
        <div className={`h-full transition-all ${barColor}`} style={{ width: `${(score / 5) * 100}%` }} />
      </div>
      <ul className="grid gap-1 sm:grid-cols-2">
        {checks.map((c) => (
          <li key={c.label} className={`flex items-center gap-1.5 ${c.ok ? 'text-emerald-700' : 'text-neutral-500'}`}>
            {c.ok ? <Check className="h-3.5 w-3.5 shrink-0" /> : <Circle className="h-3 w-3 shrink-0" />}
            {c.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
