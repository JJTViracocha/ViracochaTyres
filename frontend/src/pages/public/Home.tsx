import { Link } from 'react-router-dom';
import { ArrowRight, Award, ShieldCheck, Truck, MessageCircle } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { catalogService } from '../../services/catalog.service';
import { ProductCard } from './Catalog';
import { COMPANY, waLink } from '../../utils/company';

const CATS = [['Llantas nuevas', 'Radiales para tracción y dirección'], ['Llantas usadas', 'Revisadas, con trilla medida'], ['Aros', 'Aros de acero y aluminio'], ['Cámaras', 'Para todas las medidas'], ['Ponchillos', 'Reparación confiable'], ['Accesorios', 'Válvulas, pastas y más']];
export default function Home() {
  const { data, loading, error } = useData(() => catalogService.list());
  const featured = (data || []).filter((x) => x.availability !== 'Agotado').slice(0, 8);
  return (
    <>
      <section className="bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 py-12 md:grid-cols-2 md:py-16">
          <div><p className="mb-3 inline-block rounded bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-widest">Transporte pesado · Bolivia</p>
            <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">{COMPANY.slogan}</h1>
            <p className="mt-4 max-w-lg text-brand-100">Llantas nuevas, seminuevas y usadas, aros, cámaras, ponchillos y accesorios para camiones, buses y maquinaria. Cada llanta usada con su ficha técnica y trilla medida.</p>
            <div className="mt-6 flex flex-wrap gap-3"><Link to="/catalogo" className="inline-flex items-center gap-2 rounded bg-white px-5 py-3 font-semibold text-brand-800 hover:bg-neutral-100">Ver catálogo <ArrowRight className="h-4 w-4" /></Link>
              <a href={waLink('Hola ViracochaTyres, quisiera una cotización.')} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded border border-white/60 px-5 py-3 font-semibold hover:bg-white/10"><MessageCircle className="h-4 w-4" />Cotizar por WhatsApp</a></div></div>
          <div className="rounded-2xl bg-white p-2 shadow-2xl"><img src={COMPANY.logo} alt="Camión ViracochaTyres" className="w-full rounded-xl object-cover" /></div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-12"><h2 className="mb-6 text-2xl font-bold text-neutral-900">Categorías destacadas</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">{CATS.map(([c, d]) => <Link key={c} to={`/catalogo?cat=${encodeURIComponent(c)}`} className="rounded-lg border border-neutral-200 p-4 transition hover:border-brand-600 hover:shadow-md"><p className="font-bold text-brand-800">{c}</p><p className="mt-1 text-xs text-neutral-500">{d}</p></Link>)}</div></section>
      <section className="bg-neutral-50 py-12"><div className="mx-auto max-w-7xl px-4"><div className="mb-6 flex items-end justify-between"><h2 className="text-2xl font-bold">Productos destacados</h2><Link to="/catalogo" className="text-sm font-semibold text-brand-700 underline">Ver todo</Link></div>
        {!featured.length && <p role="status" className="rounded-lg border bg-white p-5 text-neutral-600">{loading ? 'Consultando disponibilidad…' : error ? 'No pudimos cargar el catálogo. Intenta nuevamente.' : 'Aún no hay productos disponibles. Consulta tu medida por WhatsApp.'}</p>}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{featured.map((p) => <ProductCard key={p.id} p={p} />)}</div></div></section>
      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-12 md:grid-cols-3">
        {[[Award, 'Atención familiar', 'Te ayudamos a elegir según el vehículo, la carga y el tipo de recorrido.'], [ShieldCheck, 'Confianza y garantía', 'Cada llanta usada se inspecciona y se registra individualmente con su código único.'], [Truck, 'Disponibilidad por medida', 'Envíanos la medida de tu llanta y consulta qué opciones están disponibles.']].map(([I, t, d]: any) => <div key={t} className="rounded-lg border p-5"><I className="mb-3 h-7 w-7 text-brand-700" /><h3 className="font-bold">{t}</h3><p className="mt-1 text-sm text-neutral-600">{d}</p></div>)}</section>
      <section className="bg-brand-800 py-10 text-center text-white"><h2 className="text-2xl font-bold">¿Necesita una cotización?</h2><p className="mt-1 text-brand-100">Escríbanos y le respondemos el mismo día.</p><Link to="/contacto" className="mt-4 inline-block rounded bg-white px-6 py-3 font-semibold text-brand-800">Contactar</Link></section>
    </>
  );
}
