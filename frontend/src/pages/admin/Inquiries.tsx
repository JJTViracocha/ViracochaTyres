import { Check, MessageCircle } from 'lucide-react';
import { PermissionButton } from '../../components/auth/PermissionButton';
import { useData } from '../../hooks/useData';
import { inquiriesService } from '../../services/inquiries.service';
import { DataTable } from '../../components/tables/DataTable';
import { Loading, PageHeader, Status } from '../../components/common/ui';
import { useUI } from '../../context/UIContext';
import { fdt } from '../../utils/format';

export default function Inquiries() {
  const { data, loading } = useData(() => inquiriesService.list()); const ui = useUI();
  if (loading || !data) return <Loading />;
  return (
    <>
      <PageHeader title="Consultas web" subtitle="Consultas comerciales enviadas desde el sitio público" />
      <DataTable rows={data} rowKey={(q) => q.id} searchText={(q) => `${q.name} ${q.phone} ${q.productName} ${q.message}`} defaultSort={{ key: 'date', dir: 'desc' }}
        columns={[{ key: 'date', header: 'Fecha', render: (q) => fdt(q.date) }, { key: 'name', header: 'Nombre' }, { key: 'phone', header: 'Teléfono' }, { key: 'productName', header: 'Producto' }, { key: 'message', header: 'Mensaje', render: (q) => <span className="line-clamp-2 max-w-xs">{q.message}</span> }, { key: 'status', header: 'Estado', render: (q) => <Status value={q.status} /> },
          { key: '_a', header: '', sortable: false, render: (q) => <div className="flex gap-1"><a className="btn-outline btn-sm" target="_blank" rel="noreferrer" href={`https://wa.me/${q.phone.replace(/\D/g, '').replace(/^(\d{8})$/, '591$1')}`}><MessageCircle className="h-3.5 w-3.5" /></a>{q.status === 'Nueva' && <PermissionButton permission="inquiries.write" className="btn-outline btn-sm" onClick={async () => { await inquiriesService.markAttended(q.id); ui.success('Consulta marcada como atendida'); }}><Check className="h-3.5 w-3.5" /></PermissionButton>}</div> }]} />
    </>
  );
}
