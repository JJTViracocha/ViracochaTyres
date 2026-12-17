import { ReactNode, useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const W = { sm: 'max-w-md', md: 'max-w-2xl', lg: 'max-w-4xl', xl: 'max-w-6xl' };
export function Modal({ open, onClose, title, children, footer, size = 'md' }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; footer?: ReactNode; size?: keyof typeof W }) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    panel.current?.focus();
    return () => { if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, [open]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-3 sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}
        onKeyDown={e => {
          if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
          if (e.key !== 'Tab') return;
          const nodes = Array.from(e.currentTarget.querySelectorAll<HTMLElement>(
            'button, input, textarea, select, a[href], [tabindex="0"]'
          )).filter(n => n.tabIndex >= 0 && !n.matches(':disabled') && n.getClientRects().length);
          const first = nodes[0], last = nodes[nodes.length-1];
          if (e.shiftKey && (e.target === first || e.target === e.currentTarget)) { e.preventDefault(); last?.focus(); }
          if (!e.shiftKey && e.target === last) { e.preventDefault(); first?.focus(); }
        }}
        className={`my-auto flex max-h-[calc(100dvh-1.5rem)] flex-col outline-none min-w-0 w-full ${W[size]} rounded-lg bg-white shadow-2xl`}>
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-3.5">
          <h3 id={id} className="text-base font-semibold text-neutral-900">{title}</h3>
          <button onClick={onClose} className="rounded p-1 text-neutral-500 hover:bg-neutral-100" aria-label="Cerrar"><X className="h-5 w-5" /></button>
        </div>
        <div className="min-h-0 overflow-auto overscroll-contain px-3 sm:px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap max-h-[35dvh] overflow-y-auto justify-end gap-2 border-t border-neutral-200 bg-neutral-50 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}
