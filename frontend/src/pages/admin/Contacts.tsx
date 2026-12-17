import { useState } from 'react';
import { History } from 'lucide-react';
import { z } from 'zod';
import { ActiveBadge, CrudPage } from '../../components/common/CrudPage';
import { customersService } from '../../services/customers.service';
import { suppliersService } from '../../services/suppliers.service';
import { Modal } from '../../components/modals/Modal';
import { Loading, Status, KV } from '../../components/common/ui';
import { useData } from '../../hooks/useData';
import { bs, fdate, fdt } from '../../utils/format';
import { purchaseBalance, purchaseTotals, saleBalance } from '../../utils/calc';
import type { Customer, Supplier } from '../../types';

const base = { name: z.string().trim().min(3, 'Ingrese el nombre o razón social'), nit: z.string().trim().min(3, 'Ingrese NIT o documento'), phone: z.string().regex(/^\+?(?:[ -]*\d){6,15}$/, 'Teléfono no válido'), whatsapp: z.string().regex(/^$|^\+?(?:[ -]*\d){6,15}$/, 'WhatsApp no válido').default(''), email: z.string().email('Correo no válido').or(z.literal('')), address: z.string().default(''), city: z.string().min(2, 'Ingrese la ciudad'), notes: z.string().default(''), active: z.boolean() };
const custSchema = z.object({ ...base, type: z.string() });
const supSchema = z.object({ ...base, contact: z.string().min(2, 'Ingrese la persona de contacto'), country: z.string().min(2, 'Ingrese el país'), type: z.string() });

function History_({ id, kind, onClose }: { id: string; kind: 'customers' | 'suppliers'; onClose: () => void }) {
  const { data } = useData(() => (kind === 'customers' ? customersService.history(id) : suppliersService.history(id)) as Promise<any>, [id]);
  if (!data) return <Loading />;
  return kind === 'customers' ? (
    <div className="space-y-4 text-sm">
      <div><h4 className="mb-1 text-xs font-bold uppercase text-brand-800">Compras</h4>{data.sales.length ? data.sales.map((s: any) => <p key={s.id} className="flex justify-between border-b py-1"><span>{s.number} · {fdt(s.date)}</span><span>{bs(s.total - s.returned)} <Status value={s.status} /></span></p>) : <p className="text-neutral-400">Sin compras</p>}<KV k="Saldo pendiente" v={bs(data.sales.filter((s: any) => s.status !== 'Anulada').reduce((a: number, s: any) => a + saleBalance(s), 0))} /></div>
      <div><h4 className="mb-1 text-xs font-bold uppercase text-brand-800">Pagos</h4>{data.payments.length ? data.payments.map((p: any) => <p key={p.id} className="flex justify-between border-b py-1"><span>{fdt(p.date)} · {p.refNumber}</span><span>{bs(p.amount)}</span></p>) : <p className="text-neutral-400">Sin pagos</p>}</div>
      <div><h4 className="mb-1 text-xs font-bold uppercase text-brand-800">Devoluciones</h4>{data.returns.length ? data.returns.map((r: any) => <p key={r.id} className="flex justify-between border-b py-1"><span>{r.saleNumber} · {r.description}</span><span>{bs(r.amount)}</span></p>) : <p className="text-neutral-400">Sin devoluciones</p>}</div>
      <button className="btn-outline" onClick={onClose}>Cerrar</button></div>
  ) : (
    <div className="space-y-4 text-sm">
      <div><h4 className="mb-1 text-xs font-bold uppercase text-brand-800">Compras</h4>{data.purchases.length ? data.purchases.map((p: any) => <p key={p.id} className="flex justify-between border-b py-1"><span>{p.number} · {fdate(p.date)} · {p.type}</span><span>{bs(purchaseTotals(p).total)} · saldo {bs(purchaseBalance(p))}</span></p>) : <p className="text-neutral-400">Sin compras</p>}
        <KV k="Saldo pendiente" v={bs(data.purchases.filter((p: any) => p.status !== 'Anulada').reduce((a: number, p: any) => a + purchaseBalance(p), 0))} /></div>
      <div><h4 className="mb-1 text-xs font-bold uppercase text-brand-800">Pagos realizados</h4>{data.payments.length ? data.payments.map((p: any) => <p key={p.id} className="flex justify-between border-b py-1"><span>{fdt(p.date)} · {p.refNumber}</span><span>{bs(p.amount)}</span></p>) : <p className="text-neutral-400">Sin pagos</p>}</div>
      <button className="btn-outline" onClick={onClose}>Cerrar</button></div>
  );
}

export default function Contacts({ kind }: { kind: 'customers' | 'suppliers' }) {
  const [hist, setHist] = useState<string | null>(null);
  const hbtn = (id: string) => <button className="btn-outline btn-sm" title="Historial" onClick={() => setHist(id)}><History className="h-3.5 w-3.5" /></button>;
  const common = [{ name: 'nit', label: 'NIT o documento' }, { name: 'phone', label: 'Teléfono' }, { name: 'whatsapp', label: 'WhatsApp' }, { name: 'email', label: 'Correo', type: 'email' as const }, { name: 'city', label: 'Ciudad' }, { name: 'address', label: 'Dirección' }];
  const tail = [{ name: 'notes', label: 'Observaciones', type: 'textarea' as const, span: 2 as const }, { name: 'active', label: 'Estado', type: 'checkbox' as const, hint: 'Activo' }];
  return (
    <>
      {kind === 'customers' ? (
        <CrudPage<Customer> writePermission="customers.write" title="Clientes" subtitle="Empresas de transporte, transportistas y mayoristas" singular="cliente" service={customersService} schema={custSchema} searchText={(r) => `${r.name} ${r.nit} ${r.city} ${r.phone}`}
          filterOptions={['Empresa', 'Persona natural', 'Transportista', 'Mayorista']} filter={(r, f) => r.type === f} rowActions={(r) => hbtn(r.id)}
          defaults={{ name: '', type: 'Empresa', nit: '', phone: '', whatsapp: '', email: '', address: '', city: 'La Paz', notes: '', active: true }}
          fields={[{ name: 'name', label: 'Nombre o razón social', span: 2 }, { name: 'type', label: 'Tipo de cliente', type: 'select', options: ['Empresa', 'Persona natural', 'Transportista', 'Mayorista'] }, ...common, ...tail]}
          columns={[{ key: 'name', header: 'Cliente' }, { key: 'type', header: 'Tipo' }, { key: 'nit', header: 'NIT/Doc.' }, { key: 'phone', header: 'Teléfono' }, { key: 'city', header: 'Ciudad' }, { key: 'active', header: 'Estado', render: (r) => <ActiveBadge r={r} /> }]} />
      ) : (
        <CrudPage<Supplier> writePermission="suppliers.write" title="Proveedores" subtitle="Proveedores nacionales, importadores y zonas francas" singular="proveedor" service={suppliersService} schema={supSchema} searchText={(r) => `${r.name} ${r.nit} ${r.country} ${r.contact}`}
          filterOptions={['Nacional', 'Importador', 'Zona franca', 'Fabricante']} filter={(r, f) => r.type === f} rowActions={(r) => hbtn(r.id)}
          defaults={{ name: '', type: 'Nacional', nit: '', contact: '', phone: '', whatsapp: '', email: '', country: 'Bolivia', city: '', address: '', notes: '', active: true }}
          fields={[{ name: 'name', label: 'Nombre comercial o razón social', span: 2 }, { name: 'type', label: 'Tipo de proveedor', type: 'select', options: ['Nacional', 'Importador', 'Zona franca', 'Fabricante'] }, { name: 'contact', label: 'Persona de contacto' }, { name: 'country', label: 'País' }, ...common, ...tail]}
          columns={[{ key: 'name', header: 'Proveedor' }, { key: 'type', header: 'Tipo' }, { key: 'country', header: 'País' }, { key: 'city', header: 'Ciudad' }, { key: 'contact', header: 'Contacto' }, { key: 'active', header: 'Estado', render: (r) => <ActiveBadge r={r} /> }]} />
      )}
      <Modal open={!!hist} onClose={() => setHist(null)} title="Historial" size="lg">{hist && <History_ id={hist} kind={kind} onClose={() => setHist(null)} />}</Modal>
    </>
  );
}
