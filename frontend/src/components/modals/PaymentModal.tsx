import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Field } from '../common/ui';
import { bs } from '../../utils/format';

export function PaymentModal({ open, onClose, title, balance, onSubmit }: { open: boolean; onClose: () => void; title: string; balance: number; onSubmit: (amount: number, method: string, notes: string) => Promise<void> }) {
  const [amount, setAmount] = useState(0); const [method, setMethod] = useState('Efectivo'); const [notes, setNotes] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setAmount(balance); setNotes(''); } }, [open, balance]);
  const bad = !(amount > 0) || amount > balance + 0.001;
  return (
    <Modal open={open} onClose={onClose} size="sm" title={title} footer={<><button className="btn-outline" onClick={onClose}>Cancelar</button><button className="btn-primary" disabled={bad || busy} onClick={async () => { setBusy(true); try { await onSubmit(amount, method, notes); } finally { setBusy(false); } }}>Registrar pago</button></>}>
      <div className="space-y-3">
        <p className="rounded bg-neutral-50 p-3 text-sm">Saldo pendiente: <b className="text-brand-700">{bs(balance)}</b></p>
        <Field label="Importe (Bs)" error={bad && amount !== 0 ? `Debe ser mayor a 0 y no superar ${bs(balance)}` : undefined}><input type="number" step="0.01" className="input" value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></Field>
        <div className="flex gap-2"><button className="btn-outline btn-sm" onClick={() => setAmount(balance)}>Pago total</button><button className="btn-outline btn-sm" onClick={() => setAmount(Math.round(balance / 2 * 100) / 100)}>50%</button></div>
        <Field label="Forma de pago"><select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>{['Efectivo', 'Transferencia', 'QR', 'Cheque'].map((m) => <option key={m}>{m}</option>)}</select></Field>
        <Field label="Observaciones"><input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      </div>
    </Modal>
  );
}
