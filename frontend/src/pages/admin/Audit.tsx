import { useState } from 'react';
import { Eye, ShieldCheck } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { auditService } from '../../services/audit.service';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/modals/Modal';
import { Badge, KV, Loading, PageHeader } from '../../components/common/ui';
import type { AuditLogRow } from '../../types';
import { fdt } from '../../utils/format';

const OUTCOME_TONE: Record<string, string> = {
  SUCCESS: 'green',
  FAILURE: 'amber',
  DENIED: 'red',
};

export default function AuditPage() {
  const [mod, setMod] = useState('Todos');
  const [outcome, setOutcome] = useState('Todos');
  const [sel, setSel] = useState<AuditLogRow | null>(null);

  const { data, loading } = useData(() => auditService.list({ limit: 300 }));
  if (loading || !data) return <Loading />;

  const modules = [...new Set(data.map((r) => r.module))].sort();
  const rows = data.filter((r) => (mod === 'Todos' || r.module === mod) && (outcome === 'Todos' || r.outcome === outcome));

  return (
    <>
      <PageHeader
        title="Auditoría y trazabilidad"
        subtitle="Bitácora inmutable de accesos, operaciones comerciales, inventario y cambios de seguridad"
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium text-neutral-600">
            <ShieldCheck className="h-3.5 w-3.5 text-brand-700" />
            Registros de solo lectura
          </span>
        }
      />

      <DataTable
        rows={rows}
        rowKey={(r) => r.id}
        onRowClick={setSel}
        searchText={(r) => `${r.action} ${r.module} ${r.userEmail} ${r.userName} ${r.summary} ${r.ipAddress}`}
        defaultSort={{ key: 'createdAt', dir: 'desc' }}
        pageSize={15}
        toolbar={
          <>
            <select className="input w-auto" value={mod} onChange={(e) => setMod(e.target.value)}>
              <option value="Todos">Todos los módulos</option>
              {modules.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <select className="input w-auto" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
              <option value="Todos">Todos los resultados</option>
              <option value="SUCCESS">Exitoso (SUCCESS)</option>
              <option value="FAILURE">Fallido (FAILURE)</option>
              <option value="DENIED">Denegado (DENIED)</option>
            </select>
          </>
        }
        columns={[
          { key: 'createdAt', header: 'Fecha y hora', render: (r) => <span className="whitespace-nowrap text-xs">{fdt(r.createdAt)}</span> },
          {
            key: 'userName',
            header: 'Responsable',
            render: (r) => (
              <div>
                <p className="font-medium text-neutral-900">{r.userName || 'Visitante / Sistema'}</p>
                {r.userEmail && <p className="text-xs text-neutral-500">{r.userEmail}</p>}
              </div>
            ),
          },
          { key: 'module', header: 'Módulo', render: (r) => <span className="font-mono text-xs">{r.module}</span> },
          { key: 'action', header: 'Acción', render: (r) => <span className="font-mono text-xs font-semibold">{r.action}</span> },
          { key: 'summary', header: 'Detalle' },
          { key: 'ipAddress', header: 'IP', render: (r) => <span className="font-mono text-xs text-neutral-500">{r.ipAddress || '—'}</span> },
          { key: 'outcome', header: 'Resultado', render: (r) => <Badge tone={OUTCOME_TONE[r.outcome] || 'gray'}>{r.outcome}</Badge> },
          {
            key: '_a',
            header: '',
            sortable: false,
            render: (r) => (
              <button
                className="btn-outline btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setSel(r);
                }}
              >
                <Eye className="h-3.5 w-3.5" />
              </button>
            ),
          },
        ]}
      />

      <Modal open={!!sel} onClose={() => setSel(null)} size="md" title={sel ? `Evento · ${sel.action}` : ''}>
        {sel && (
          <div className="space-y-3 text-sm">
            <KV k="Fecha y hora" v={fdt(sel.createdAt)} />
            <KV k="Responsable" v={sel.userName || 'Visitante / Sistema'} />
            <KV k="Correo" v={sel.userEmail || '—'} />
            <KV k="Módulo" v={sel.module} />
            <KV k="Acción" v={sel.action} />
            <KV k="Registro afectado" v={sel.entityId || '—'} />
            <KV k="Dirección IP" v={sel.ipAddress || '—'} />
            <KV k="Resultado" v={<Badge tone={OUTCOME_TONE[sel.outcome] || 'gray'}>{sel.outcome}</Badge>} />
            <div>
              <p className="label">Resumen</p>
              <p className="rounded bg-neutral-50 p-2.5 text-neutral-800">{sel.summary}</p>
            </div>
            {sel.userAgent && (
              <div>
                <p className="label">Agente de usuario</p>
                <p className="break-all rounded bg-neutral-50 p-2 text-xs text-neutral-600">{sel.userAgent}</p>
              </div>
            )}
            {sel.metadata && (
              <div>
                <p className="label">Metadatos</p>
                <pre className="max-h-48 overflow-auto rounded bg-neutral-900 p-3 text-xs text-neutral-100">
                  {JSON.stringify(sel.metadata, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
