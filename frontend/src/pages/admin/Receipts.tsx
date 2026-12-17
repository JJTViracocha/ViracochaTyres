import { useState } from 'react';
import { FileDown, Printer } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { receiptsService } from '../../services/payments.service';
import { DataTable } from '../../components/tables/DataTable';
import { ReceiptModal } from '../../components/modals/ReceiptModal';
import { Loading, PageHeader, Status } from '../../components/common/ui';
import { exportReceiptPdf } from '../../utils/pdf';
import { bs, fdt } from '../../utils/format';
import type { Receipt } from '../../types';

export default function Receipts() {
  const { data, loading } = useData(() => receiptsService.list()); const [sel, setSel] = useState<Receipt | null>(null);
  if (loading || !data) return <Loading />;
  return (
    <>
      <PageHeader title="Recibos" subtitle="Recibos internos generados al registrar cobros, anticipos, pagos a proveedores y reembolsos" />
      <DataTable rows={data} rowKey={(r) => r.id} onRowClick={setSel} searchText={(r) => `${r.number} ${r.partyName} ${r.refNumber} ${r.concept}`} defaultSort={{ key: 'date', dir: 'desc' }}
        columns={[{ key: 'number', header: 'N°', render: (r) => <b>{r.number}</b> }, { key: 'date', header: 'Fecha', render: (r) => fdt(r.date) }, { key: 'kind', header: 'Tipo', render: (r) => <Status value={r.kind} /> }, { key: 'partyName', header: 'Cliente / proveedor' }, { key: 'concept', header: 'Concepto' }, { key: 'refNumber', header: 'Referencia' }, { key: 'method', header: 'Forma' },
          { key: 'amount', header: 'Importe', align: 'right', render: (r) => bs(r.amount) }, { key: 'balanceAfter', header: 'Saldo restante', align: 'right', render: (r) => bs(r.balanceAfter) },
          { key: '_a', header: '', sortable: false, render: (r) => <div className="flex gap-1" onClick={(e) => e.stopPropagation()}><button className="btn-outline btn-sm" title="Ver / imprimir" onClick={() => setSel(r)}><Printer className="h-3.5 w-3.5" /></button><button className="btn-outline btn-sm" title="PDF" onClick={() => exportReceiptPdf(r)}><FileDown className="h-3.5 w-3.5" /></button></div> }]} />
      <ReceiptModal receipt={sel} onClose={() => setSel(null)} />
    </>
  );
}
