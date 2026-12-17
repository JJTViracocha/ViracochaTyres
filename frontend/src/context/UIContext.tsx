import { createContext, ReactNode, useCallback, useContext, useState } from 'react';
import { CheckCircle2, Info, XCircle, AlertTriangle } from 'lucide-react';
import { Modal } from '../components/modals/Modal';

interface Toast { id: number; type: 'success' | 'error' | 'info'; text: string }
interface Ctx { success: (t: string) => void; error: (t: string) => void; info: (t: string) => void; confirm: (msg: string, o?: { title?: string; danger?: boolean; ok?: string }) => Promise<boolean> }
const UI = createContext<Ctx>(null as any);
export const useUI = () => useContext(UI);

export function UIProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dlg, setDlg] = useState<{ msg: string; title?: string; danger?: boolean; ok?: string; res: (v: boolean) => void } | null>(null);
  const push = useCallback((type: Toast['type'], text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, type, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);
  const confirm = useCallback((msg: string, o: { title?: string; danger?: boolean; ok?: string } = {}) => new Promise<boolean>((res) => setDlg({ msg, ...o, res })), []);
  const close = (v: boolean) => { dlg?.res(v); setDlg(null); };
  const icon = { success: <CheckCircle2 className="h-5 w-5 text-emerald-600" />, error: <XCircle className="h-5 w-5 text-red-600" />, info: <Info className="h-5 w-5 text-sky-600" /> };
  return (
    <UI.Provider value={{ success: (t) => push('success', t), error: (t) => push('error', t), info: (t) => push('info', t), confirm }}>
      {children}
      <div className="pointer-events-none fixed right-4 top-4 z-[100] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="pointer-events-auto flex items-start gap-3 rounded-lg border border-neutral-200 bg-white p-3 text-sm shadow-lg">{icon[t.type]}<span className="flex-1">{t.text}</span></div>
        ))}
      </div>
      <Modal open={!!dlg} onClose={() => close(false)} title={dlg?.title || 'Confirmar acción'} size="sm"
        footer={<><button className="btn-outline" onClick={() => close(false)}>Cancelar</button><button className={dlg?.danger ? 'btn-danger' : 'btn-primary'} onClick={() => close(true)}>{dlg?.ok || 'Confirmar'}</button></>}>
        <div className="flex gap-3 text-sm"><AlertTriangle className="h-5 w-5 shrink-0 text-amber-500" /><p>{dlg?.msg}</p></div>
      </Modal>
    </UI.Provider>
  );
}
