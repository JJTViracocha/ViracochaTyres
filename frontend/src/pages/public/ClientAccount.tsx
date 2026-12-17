import { useState } from 'react';
import { CalendarClock, FileText, ShoppingCart, Shield } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../hooks/useData';
import { clientService } from '../../services/client.service';
import { Loading, PageHeader, StatCard, Status, Tabs } from '../../components/common/ui';
import { DataTable } from '../../components/tables/DataTable';
import { AccountSecurityPanel } from '../../components/auth/AccountSecurityPanel';
import { bs, fdate, fdt } from '../../utils/format';

export default function ClientAccount() {
  const { user, isClient } = useAuth();
  const [tab, setTab] = useState('perfil');
  const { data, loading } = useData(async () => {
    if (!isClient) return { resv: [], quots: [], sales: [] };
    const [resv, quots, sales] = await Promise.all([
      clientService.reservations(),
      clientService.quotations(),
      clientService.sales(),
    ]);
    return { resv, quots, sales };
  }, [isClient]);

  if (!user) return <Loading />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PageHeader
        title={`Mi cuenta · ${user.fullName}`}
        subtitle="Gestione su perfil, contraseña, sesiones activas y consulte sus operaciones en ViracochaTyres"
      />

      {isClient && data && (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <StatCard label="Mis reservas" value={data.resv.length} icon={<CalendarClock className="h-4 w-4" />} />
          <StatCard label="Mis cotizaciones" value={data.quots.length} icon={<FileText className="h-4 w-4" />} />
          <StatCard label="Mis compras" value={data.sales.length} tone="brand" icon={<ShoppingCart className="h-4 w-4" />} />
        </div>
      )}

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'perfil', label: 'Perfil y seguridad' },
          ...(isClient
            ? [
                { id: 'reservas', label: 'Mis reservas', count: data?.resv.length },
                { id: 'cotizaciones', label: 'Mis cotizaciones', count: data?.quots.length },
                { id: 'compras', label: 'Mis compras', count: data?.sales.length },
              ]
            : []),
        ]}
      />

      {tab === 'perfil' && <AccountSecurityPanel />}

      {tab === 'reservas' && (
        loading || !data ? <Loading /> : (
          <DataTable
            rows={data.resv}
            rowKey={(r) => r.id}
            empty="Aún no tiene reservas registradas"
            columns={[
              { key: 'number', header: 'N°', render: (r) => <b>{r.number}</b> },
              { key: 'description', header: 'Producto / Llanta' },
              { key: 'qty', header: 'Cant.', align: 'right' },
              { key: 'date', header: 'Fecha', render: (r) => fdt(r.date) },
              { key: 'due', header: 'Vence', render: (r) => fdate(r.due) },
              { key: 'deposit', header: 'Anticipo', align: 'right', render: (r) => bs(r.deposit) },
              { key: 'status', header: 'Estado', render: (r) => <Status value={r.status} /> },
            ]}
          />
        )
      )}

      {tab === 'cotizaciones' && (
        loading || !data ? <Loading /> : (
          <DataTable
            rows={data.quots}
            rowKey={(r) => r.id}
            empty="Aún no tiene cotizaciones registradas"
            columns={[
              { key: 'number', header: 'N°', render: (r) => <b>{r.number}</b> },
              { key: 'date', header: 'Fecha', render: (r) => fdt(r.date) },
              { key: 'validUntil', header: 'Válida hasta', render: (r) => fdate(r.validUntil) },
              { key: 'total', header: 'Total', align: 'right', render: (r) => bs(r.total) },
              { key: 'status', header: 'Estado', render: (r) => <Status value={r.status} /> },
            ]}
          />
        )
      )}

      {tab === 'compras' && (
        loading || !data ? <Loading /> : (
          <DataTable
            rows={data.sales}
            rowKey={(r) => r.id}
            empty="Aún no tiene compras registradas"
            columns={[
              { key: 'number', header: 'N°', render: (r) => <b>{r.number}</b> },
              { key: 'date', header: 'Fecha', render: (r) => fdt(r.date) },
              { key: 'payMethod', header: 'Forma de pago' },
              { key: 'total', header: 'Total', align: 'right', render: (r) => bs(r.total - r.returned) },
              { key: 'paid', header: 'Pagado', align: 'right', render: (r) => bs(r.paid) },
              { key: 'status', header: 'Estado', render: (r) => <Status value={r.status} /> },
            ]}
          />
        )
      )}

      {!isClient && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border bg-neutral-50 p-3 text-xs text-neutral-600">
          <Shield className="h-4 w-4 text-brand-700" />
          Cuenta administrativa: utilice el panel administrativo para gestionar las operaciones comerciales.
        </div>
      )}
    </div>
  );
}
