import { FileDown, Printer } from 'lucide-react';
import type { Receipt } from '../../types';
import { Modal } from './Modal';
import { KV } from '../common/ui';
import { COMPANY } from '../../utils/company';
import { bs, fdt } from '../../utils/format';
import { exportReceiptPdf } from '../../utils/pdf';

/** Recibo imprimible (documento interno): imprimir o descargar PDF. */
export function ReceiptModal({ receipt, onClose }: { receipt: Receipt | null; onClose: () => void }) {
  return (
    <Modal open={!!receipt} onClose={onClose} title="Recibo" size="md" footer={<><button className="btn-outline" onClick={onClose}>Cerrar</button><button className="btn-outline" onClick={() => receipt && exportReceiptPdf(receipt)}><FileDown className="h-4 w-4" />PDF</button><button className="btn-primary" onClick={() => window.print()}><Printer className="h-4 w-4" />Imprimir</button></>}>
      {receipt && (
        <div id="print-area" className="text-sm">
          <div className="flex items-center gap-3 border-b-2 border-brand-700 pb-3"><img src={COMPANY.logo} className="h-16 w-16 object-cover" /><div><p className="text-xl font-extrabold text-brand-700">{COMPANY.name}</p><p className="text-xs">{COMPANY.slogan}</p><p className="text-xs text-neutral-500">{COMPANY.address} · {COMPANY.phone}</p></div>
            <div className="ml-auto text-right"><p className="font-bold">RECIBO</p><p className="text-lg font-bold text-brand-700">{receipt.number}</p><p className="text-xs">{fdt(receipt.date)}</p></div></div>
          <div className="mt-3"><KV k={receipt.kind === 'Pago' ? 'Proveedor' : 'Cliente'} v={receipt.partyName} />{receipt.partyDoc && <KV k="NIT / Documento" v={receipt.partyDoc} />}<KV k="Concepto" v={receipt.concept} /><KV k="Operación relacionada" v={`${receipt.refType} ${receipt.refNumber}`} /><KV k="Forma de pago" v={receipt.method} />
            <KV k="Importe" v={<span className="text-lg font-bold text-brand-700">{bs(receipt.amount)}</span>} /><KV k="Saldo anterior" v={bs(receipt.balanceBefore)} /><KV k="Saldo restante" v={bs(receipt.balanceAfter)} />{receipt.notes && <KV k="Observaciones" v={receipt.notes} />}</div>
          <div className="mt-12 flex justify-around text-center text-xs text-neutral-500"><div><div className="w-48 border-t border-neutral-400 pt-1">Firma de quien recibe</div></div><div><div className="w-48 border-t border-neutral-400 pt-1">Registrado por: {receipt.issuedBy}</div></div></div>
          <p className="mt-6 text-center text-xs text-neutral-400">Documento interno sin validez fiscal.</p>
        </div>)}
    </Modal>
  );
}
