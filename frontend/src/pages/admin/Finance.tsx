import { PermissionButton } from '../../components/auth/PermissionButton';
import { useAuth } from '../../context/AuthContext';
import { useState } from 'react';
import { z } from 'zod';
import { Lock, LockOpen, Plus, Trash2, Wallet } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { expensesService, financeService } from '../../services/finance.service';
import { salesService } from '../../services/sales.service';
import { purchasesService } from '../../services/purchases.service';
import { customersService } from '../../services/customers.service';
import { suppliersService } from '../../services/suppliers.service';
import { paymentsService } from '../../services/payments.service';
import { DataTable } from '../../components/tables/DataTable';
import { Modal } from '../../components/modals/Modal';
import { PaymentModal } from '../../components/modals/PaymentModal';
import { EntityForm } from '../../components/forms/EntityForm';
import { Field, KV, Loading, PageHeader, StatCard, Status, Tabs } from '../../components/common/ui';
import { useUI } from '../../context/UIContext';
import { bs, fdate, fdt, today } from '../../utils/format';
import { purchaseBalance, purchaseTotals, saleBalance } from '../../utils/calc';
import type { CashMovement, Expense, Receipt } from '../../types';
import { ReceiptModal } from '../../components/modals/ReceiptModal';

const EXP_CATS = ['Transporte', 'Alquiler', 'Servicios básicos', 'Carga y descarga', 'Mantenimiento', 'Administración', 'Otros'];
const expSchema = z.object({ concept: z.string().min(3, 'Ingrese el concepto'), category: z.string(), date: z.string().min(1, 'Seleccione la fecha'), amount: z.number({ invalid_type_error: 'Ingrese el importe' }).positive('Debe ser mayor a cero'), doc: z.string().default(''), notes: z.string().default('') });

export default function Finance() {
  const { hasPermission } = useAuth();
  const { data, loading } = useData(async () => { const [cash, all, ex, s, p, c, su] = await Promise.all([financeService.cash(), financeService.allMovements(), expensesService.list(), hasPermission('sales.read') ? salesService.list() : [], hasPermission('purchases.read') ? purchasesService.list() : [], hasPermission('customers.read') ? customersService.list() : [], hasPermission('suppliers.read') ? suppliersService.list() : []]); return { cash, all, ex: ex.filter((e) => e.active), s, p, c, su }; });
  const ui = useUI(); const [tab, setTab] = useState('caja'); const [exp, setExp] = useState<Expense | 'new' | null>(null); const [man, setMan] = useState<'Ingreso' | 'Egreso' | null>(null);
  const [mc, setMc] = useState(''); const [ma, setMa] = useState(0); const [opening, setOpening] = useState(0); const [pay, setPay] = useState<{ type: 'sale' | 'purchase'; id: string; label: string; bal: number } | null>(null); const [rcpt, setRcpt] = useState<Receipt | null>(null);
  if (loading || !data) return <Loading />;
  const { cash } = data; const act = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); ui.success(ok); } catch (e: any) { ui.error(e.message); } };
  const cn = (id: string) => data.c.find((x) => x.id === id)?.name || '—'; const sn = (id: string) => data.su.find((x) => x.id === id)?.name || '—';
  const mvCols = [{ key: 'date', header: 'Fecha', render: (m: CashMovement) => fdt(m.date) }, { key: 'type', header: 'Tipo', render: (m: CashMovement) => <Status value={m.type} /> }, { key: 'concept', header: 'Concepto' }, { key: 'source', header: 'Origen' }, { key: 'amount', header: 'Importe', align: 'right' as const, render: (m: CashMovement) => <span className={m.type === 'Ingreso' ? 'text-emerald-700' : 'text-red-600'}>{m.type === 'Ingreso' ? '+' : '−'} {bs(m.amount)}</span> }];
  const cxc = data.s.filter((s) => s.status !== 'Anulada' && saleBalance(s) > 0); const cxp = data.p.filter((p) => p.status !== 'Anulada' && purchaseBalance(p) > 0);
  return (
    <>
      <PageHeader title="Finanzas" subtitle="Caja, ingresos, egresos, gastos y cuentas pendientes" />
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'caja', label: 'Caja' }, { id: 'ingresos', label: 'Ingresos' }, { id: 'egresos', label: 'Egresos' }, { id: 'gastos', label: 'Gastos', count: data.ex.length }, { id: 'cxc', label: 'Cuentas por cobrar', count: cxc.length }, { id: 'cxp', label: 'Cuentas por pagar', count: cxp.length }]} />
      {tab === 'caja' && <>
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><StatCard label="Saldo inicial" value={bs(cash.opening)} hint={`Apertura ${fdt(cash.openedAt)}`} /><StatCard label="Ingresos" value={bs(cash.income)} /><StatCard label="Egresos" value={bs(cash.expense)} /><StatCard label={`Saldo actual · ${cash.open ? 'Abierta' : 'Cerrada'}`} value={bs(cash.balance)} tone="brand" /></div>
        <div className="mb-4 flex flex-wrap gap-2">{cash.open ? <><PermissionButton permission="finance.write" className="btn-outline" onClick={() => setMan('Ingreso')}><Plus className="h-4 w-4" />Ingreso manual</PermissionButton><PermissionButton permission="finance.write" className="btn-outline" onClick={() => setMan('Egreso')}><Plus className="h-4 w-4" />Egreso manual</PermissionButton>
          <PermissionButton permission="finance.write" className="btn-outline text-red-600" onClick={async () => { if (await ui.confirm(`¿Cerrar caja con saldo ${bs(cash.balance)}?`)) act(() => financeService.close(), 'Caja cerrada'); }}><Lock className="h-4 w-4" />Cerrar caja</PermissionButton></> :
          <div className="flex items-end gap-2"><Field label="Saldo de apertura (Bs)"><input type="number" className="input w-40" value={opening || cash.opening} onChange={(e) => setOpening(Number(e.target.value))} /></Field><PermissionButton permission="finance.write" className="btn-primary" onClick={() => act(() => financeService.open(opening || cash.opening), 'Caja abierta')}><LockOpen className="h-4 w-4" />Abrir caja</PermissionButton></div>}</div>
        <DataTable rows={cash.movements} rowKey={(m) => m.id} searchText={(m) => `${m.concept} ${m.source}`} defaultSort={{ key: 'date', dir: 'desc' }} columns={mvCols} />
        {!!cash.history.length && <div className="card mt-4 p-4"><h3 className="mb-2 text-sm font-semibold">Cierres anteriores</h3>{cash.history.map((h) => <p key={h.session} className="border-b py-1 text-sm">{fdt(h.openedAt)} → {fdt(h.closedAt)} · apertura {bs(h.opening)} · cierre {bs(h.closing)}</p>)}</div>}</>}
      {(tab === 'ingresos' || tab === 'egresos') && <DataTable rows={data.all.filter((m) => m.type === (tab === 'ingresos' ? 'Ingreso' : 'Egreso'))} rowKey={(m) => m.id} searchText={(m) => `${m.concept} ${m.source}`} defaultSort={{ key: 'date', dir: 'desc' }} columns={mvCols} />}
      {tab === 'gastos' && <>
        <div className="mb-3 flex justify-end"><PermissionButton permission="finance.write" className="btn-primary" onClick={() => setExp('new')}><Plus className="h-4 w-4" />Registrar gasto</PermissionButton></div>
        <DataTable rows={data.ex} rowKey={(e) => e.id} searchText={(e) => `${e.concept} ${e.category} ${e.doc}`} defaultSort={{ key: 'date', dir: 'desc' }} columns={[{ key: 'date', header: 'Fecha', render: (e) => fdate(e.date) }, { key: 'concept', header: 'Concepto' }, { key: 'category', header: 'Categoría' }, { key: 'doc', header: 'Documento' }, { key: 'amount', header: 'Importe', align: 'right', render: (e) => bs(e.amount) },
          { key: '_a', header: '', sortable: false, render: (e) => <PermissionButton permission="finance.write" className="btn-outline btn-sm text-red-600" onClick={async () => { if (await ui.confirm('¿Eliminar este gasto? (eliminación lógica)', { danger: true, ok: 'Eliminar' })) act(() => expensesService.remove(e.id), 'Gasto eliminado'); }}><Trash2 className="h-3.5 w-3.5" /></PermissionButton> }]} /></>}
      {tab === 'cxc' && <DataTable rows={cxc} rowKey={(s) => s.id} searchText={(s) => `${s.number} ${cn(s.customerId)}`} defaultSort={{ key: 'dueDate', dir: 'asc' }} columns={[{ key: 'c', header: 'Cliente', value: (s) => cn(s.customerId), render: (s) => cn(s.customerId) }, { key: 'number', header: 'Documento' }, { key: 'total', header: 'Importe', align: 'right', render: (s) => bs(s.total - s.returned) }, { key: 'paid', header: 'Pagado', align: 'right', render: (s) => bs(s.paid) }, { key: 'bal', header: 'Saldo', align: 'right', value: (s) => saleBalance(s), render: (s) => <b>{bs(saleBalance(s))}</b> }, { key: 'date', header: 'Fecha', render: (s) => fdate(s.date) }, { key: 'dueDate', header: 'Vence', render: (s) => fdate(s.dueDate) },
        { key: 'st', header: 'Estado', render: (s) => <Status value={s.dueDate < today() ? 'Vencida' : 'Pendiente'} /> }, { key: '_a', header: '', sortable: false, render: (s) => <PermissionButton permission="payments.write" className="btn-outline btn-sm" onClick={() => setPay({ type: 'sale', id: s.id, label: s.number, bal: saleBalance(s) })}><Wallet className="h-3.5 w-3.5" />Cobrar</PermissionButton> }]} />}
      {tab === 'cxp' && <DataTable rows={cxp} rowKey={(p) => p.id} searchText={(p) => `${p.number} ${sn(p.supplierId)}`} defaultSort={{ key: 'dueDate', dir: 'asc' }} columns={[{ key: 's', header: 'Proveedor', value: (p) => sn(p.supplierId), render: (p) => sn(p.supplierId) }, { key: 'number', header: 'Documento' }, { key: 'total', header: 'Importe', align: 'right', value: (p) => purchaseTotals(p).total, render: (p) => bs(purchaseTotals(p).total) }, { key: 'paid', header: 'Pagado', align: 'right', render: (p) => bs(p.paid) }, { key: 'bal', header: 'Saldo', align: 'right', value: (p) => purchaseBalance(p), render: (p) => <b>{bs(purchaseBalance(p))}</b> }, { key: 'date', header: 'Fecha', render: (p) => fdate(p.date) }, { key: 'dueDate', header: 'Vence', render: (p) => fdate(p.dueDate) },
        { key: 'st', header: 'Estado', render: (p) => <Status value={p.dueDate < today() ? 'Vencida' : 'Pendiente'} /> }, { key: '_a', header: '', sortable: false, render: (p) => <PermissionButton permission="payments.write" className="btn-outline btn-sm" onClick={() => setPay({ type: 'purchase', id: p.id, label: p.number, bal: purchaseBalance(p) })}><Wallet className="h-3.5 w-3.5" />Pagar</PermissionButton> }]} />}
      <Modal open={!!exp} onClose={() => setExp(null)} title="Registrar gasto">{exp && <EntityForm schema={expSchema} defaults={{ concept: '', category: 'Otros', date: today(), amount: 0, doc: '', notes: '' }} onCancel={() => setExp(null)}
        fields={[{ name: 'concept', label: 'Concepto', span: 2 }, { name: 'category', label: 'Categoría', type: 'select', options: EXP_CATS }, { name: 'date', label: 'Fecha', type: 'date' }, { name: 'amount', label: 'Importe (Bs)', type: 'number' }, { name: 'doc', label: 'Documento' }, { name: 'notes', label: 'Observaciones', type: 'textarea', span: 2 }]}
        onSubmit={async (v) => { await expensesService.create(v); ui.success('Gasto registrado y descontado de caja'); setExp(null); }} />}</Modal>
      <Modal open={!!man} onClose={() => setMan(null)} size="sm" title={`${man} manual`} footer={<><button className="btn-outline" onClick={() => setMan(null)}>Cancelar</button><PermissionButton permission="finance.write" className="btn-primary" onClick={() => act(async () => { await financeService.manual(man!, mc || `${man} manual`, ma); setMan(null); setMc(''); setMa(0); }, 'Movimiento registrado')}>Registrar</PermissionButton></>}>
        <div className="space-y-3"><Field label="Concepto"><input className="input" value={mc} onChange={(e) => setMc(e.target.value)} /></Field><Field label="Importe (Bs)"><input type="number" className="input" value={ma} onChange={(e) => setMa(Number(e.target.value))} /></Field></div></Modal>
      {pay && <PaymentModal open onClose={() => setPay(null)} title={`${pay.type === 'sale' ? 'Cobro' : 'Pago'} · ${pay.label}`} balance={pay.bal} onSubmit={async (a, m, n) => { try { const r = await paymentsService.register(pay.type, pay.id, a, m, n); ui.success(`Pago registrado · ${r.receipt.number}`); setPay(null); setRcpt(r.receipt); } catch (e: any) { ui.error(e.message); } }} />}
      <ReceiptModal receipt={rcpt} onClose={() => setRcpt(null)} />
      <span className="hidden"><KV k="" v="" /></span>
    </>
  );
}
