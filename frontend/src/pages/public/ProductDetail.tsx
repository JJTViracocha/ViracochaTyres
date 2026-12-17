import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { MessageCircle } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { catalogService } from '../../services/catalog.service';
import { inquiriesService } from '../../services/inquiries.service';
import { Badge, Loading, toneFor } from '../../components/common/ui';
import { EntityForm } from '../../components/forms/EntityForm';
import { useUI } from '../../context/UIContext';
import { bs } from '../../utils/format';
import { waLink } from '../../utils/company';

export const inquirySchema = z.object({ name: z.string().min(3, 'Ingrese su nombre'), phone: z.string().regex(/^[+\d][\d\s-]{6,}$/, 'Ingrese un teléfono o WhatsApp válido'), productName: z.string().default(''), message: z.string().min(10, 'Escriba su consulta (mínimo 10 caracteres)') });

export default function ProductDetail() {
  const { id } = useParams(); const ui = useUI(); const { data: p, loading } = useData(() => catalogService.get(id!), [id]); const [i, setI] = useState(0); const [sent, setSent] = useState(false);
  if (loading) return <Loading />;
  if (!p) return <div className="p-16 text-center"><p className="text-lg font-semibold">Producto no disponible</p><Link to="/catalogo" className="text-brand-700 underline">Volver al catálogo</Link></div>;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <p className="mb-4 text-sm text-neutral-500"><Link to="/catalogo" className="hover:underline">Catálogo</Link> / <Link to={`/catalogo?cat=${encodeURIComponent(p.category)}`} className="hover:underline">{p.category}</Link> / {p.name}</p>
      <div className="grid gap-8 lg:grid-cols-2">
        <div><img src={p.photos[i] || p.photos[0]} alt={p.name} className="aspect-[4/3] w-full rounded-lg border object-cover" />
          {p.photos.length > 1 && <div className="mt-3 flex gap-2">{p.photos.map((ph, k) => <img key={k} src={ph} onClick={() => setI(k)} className={`h-16 w-20 cursor-pointer rounded border-2 object-cover ${k === i ? 'border-brand-700' : 'border-transparent'}`} />)}</div>}</div>
        <div>
          <div className="flex gap-2"><Badge tone={p.condition === 'Nuevo' ? 'brand' : 'gray'}>{p.condition}</Badge><Badge tone={toneFor(p.availability)}>{p.availability}</Badge></div>
          <h1 className="mt-2 text-3xl font-extrabold text-neutral-900">{p.name}</h1><p className="text-neutral-500">{p.brand} · {p.size}{p.tread !== undefined ? ` · Trilla ${p.tread} mm` : ''}</p>
          <p className="mt-4 text-4xl font-extrabold text-brand-700">{bs(p.price)}</p><p className="mt-3 text-sm text-neutral-600">{p.description}</p>
          <table className="mt-5 w-full text-sm"><tbody>{p.specs.map(([k, v]) => <tr key={k} className="border-b"><td className="py-2 text-neutral-500">{k}</td><td className="py-2 text-right font-medium">{v}</td></tr>)}</tbody></table>
          <a href={waLink(`Hola ViracochaTyres, consulto por: ${p.name} (${p.code}) — ${bs(p.price)}`)} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-2 rounded bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-700"><MessageCircle className="h-5 w-5" />Consultar por WhatsApp</a>
        </div>
      </div>
      <div className="mt-10 max-w-2xl rounded-lg border p-5"><h2 className="mb-3 text-lg font-bold">Enviar consulta sobre este producto</h2>
        {sent ? <div className="rounded bg-emerald-50 p-4 text-sm text-emerald-800">¡Gracias! Registramos su consulta y le responderemos pronto.</div> :
          <EntityForm schema={inquirySchema} defaults={{ name: '', phone: '', productName: p.name, message: '' }} submitLabel="Enviar consulta" onCancel={() => setSent(false)}
            fields={[{ name: 'name', label: 'Nombre' }, { name: 'phone', label: 'Teléfono o WhatsApp' }, { name: 'productName', label: 'Producto consultado', span: 2, disabled: true }, { name: 'message', label: 'Mensaje', type: 'textarea', span: 2 }]}
            onSubmit={async (v) => { await inquiriesService.create({ ...v, productId: p.id, productName: p.name }); setSent(true); ui.success('Consulta enviada'); }} />}</div>
    </div>
  );
}
