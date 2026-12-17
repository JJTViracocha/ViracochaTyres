import { useState } from 'react';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { catalogService } from '../../services/catalog.service';
import { inquiriesService } from '../../services/inquiries.service';
import { inquirySchema } from './ProductDetail';
import { EntityForm } from '../../components/forms/EntityForm';
import { useUI } from '../../context/UIContext';
import { COMPANY, waLink } from '../../utils/company';

export function About() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-3xl font-extrabold">Nosotros</h1>
      <div className="mt-6 grid gap-8 md:grid-cols-2"><div className="space-y-4 text-neutral-700"><p><b className="text-brand-700">ViracochaTyres</b> es un negocio familiar boliviano dedicado a la comercialización de llantas nuevas, seminuevas y usadas, aros, cámaras, ponchillos y accesorios para vehículos y transporte pesado.</p>
        <p>Nuestro compromiso es la confianza: cada llanta usada se revisa, se mide su trilla, se documenta con fotografías y se registra con un código único.</p>
        <ul className="list-disc pl-5"><li>Confianza y transparencia en cada operación</li><li>Experiencia en transporte pesado</li><li>Consulta de disponibilidad por medida</li><li>Atención personalizada a flotas y transportistas</li></ul></div>
        <img src={COMPANY.logo} className="w-full rounded-lg border object-cover" alt="ViracochaTyres" /></div>
    </div>
  );
}
export function Contact() {
  const ui = useUI(); const { data } = useData(() => catalogService.list()); const [sent, setSent] = useState(false);
  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-2">
      <div><h1 className="text-3xl font-extrabold">Contacto</h1><p className="mt-2 text-neutral-600">Cuéntenos qué necesita y le enviaremos una cotización.</p>
        <div className="mt-6 space-y-3 text-sm"><p className="flex gap-3"><MapPin className="h-5 w-5 text-brand-700" />{COMPANY.address}</p><p className="flex gap-3"><Phone className="h-5 w-5 text-brand-700" /><a href={'tel:' + COMPANY.phone.replace(/[^+0-9]/g, '')}>{COMPANY.phone}</a></p><p className="flex gap-3"><Mail className="h-5 w-5 text-brand-700" /><a className="break-all" href={'mailto:' + COMPANY.email}>{COMPANY.email}</a></p>{COMPANY.hours && <p className="flex gap-3"><Clock className="h-5 w-5 text-brand-700" />{COMPANY.hours}</p>}</div>
        <a href={waLink('Hola ViracochaTyres, quisiera hacer una consulta.')} target="_blank" rel="noreferrer" className="mt-6 inline-flex items-center gap-2 rounded bg-emerald-600 px-5 py-3 font-semibold text-white"><MessageCircle className="h-5 w-5" />Escribir por WhatsApp</a></div>
      <div className="rounded-lg border p-5"><h2 className="mb-3 text-lg font-bold">Formulario de consulta</h2>
        {sent ? <div className="rounded bg-emerald-50 p-4 text-sm text-emerald-800">¡Gracias! Registramos su consulta y le responderemos pronto. <button className="ml-2 underline" onClick={() => setSent(false)}>Enviar otra</button></div> :
          <EntityForm schema={inquirySchema} defaults={{ name: '', phone: '', productName: '', message: '' }} submitLabel="Enviar consulta" onCancel={() => setSent(false)}
            fields={[{ name: 'name', label: 'Nombre' }, { name: 'phone', label: 'Teléfono o WhatsApp' }, { name: 'productName', label: 'Producto consultado', type: 'select', span: 2, options: [{ value: '', label: 'Consulta general' }, ...(data || []).map((p) => ({ value: p.name, label: `${p.name} (${p.condition})` }))] }, { name: 'message', label: 'Mensaje', type: 'textarea', span: 2 }]}
            onSubmit={async (v) => { await inquiriesService.create({ ...v, productName: v.productName || 'Consulta general' }); setSent(true); ui.success('Consulta enviada'); }} />}</div>
    </div>
  );
}
