import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { catalogService, CatalogItem } from '../../services/catalog.service';
import { Badge, Empty, Loading, toneFor } from '../../components/common/ui';
import { bs } from '../../utils/format';

export function ProductCard({ p }: { p: CatalogItem }) {
  return (
    <Link to={`/catalogo/${p.id}`} className="group overflow-hidden rounded-lg border border-neutral-200 bg-white transition hover:shadow-lg">
      <div className="relative">
        <img src={p.photos[0]} alt={p.name} className="aspect-[4/3] w-full object-cover" />
        <span
          className={`absolute left-2 top-2 rounded px-2 py-0.5 text-xs font-bold text-white ${
            p.condition === 'Nuevo' ? 'bg-brand-700' : 'bg-neutral-700'
          }`}
        >
          {p.condition}
        </span>
        <span className="absolute right-2 top-2 rounded bg-black/65 px-2 py-0.5 font-mono text-[10px] text-white">
          {p.code}
        </span>
      </div>
      <div className="p-4">
        <p className="text-xs font-semibold uppercase text-neutral-500">
          {p.brand} · {p.size}
        </p>
        <h3 className="mt-0.5 line-clamp-2 min-h-[2.5rem] font-semibold text-neutral-900 group-hover:text-brand-700">
          {p.name}
        </h3>
        {p.tread !== undefined && <p className="text-xs text-neutral-500">Trilla: {p.tread} mm</p>}
        <div className="mt-2 flex items-center justify-between">
          <p className="text-lg font-bold text-brand-700">{bs(p.price)}</p>
          <Badge tone={toneFor(p.availability)}>{p.availability}</Badge>
        </div>
      </div>
    </Link>
  );
}

export default function Catalog({ categoriesView = false }: { categoriesView?: boolean }) {
  const { data, loading } = useData(() => catalogService.list());
  const [sp, setSp] = useSearchParams();
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState('');
  const [size, setSize] = useState('');
  const [cond, setCond] = useState('');
  const [avail, setAvail] = useState('');
  const [sort, setSort] = useState('relevance');
  const [max, setMax] = useState(0);
  const [mobileFilters, setMobileFilters] = useState(false);

  const cat = sp.get('cat') || '';
  const list = data || [];
  const opts = (k: 'brand' | 'size') => [...new Set(list.map((x) => x[k]))].filter(Boolean).sort();
  const cats = [...new Set(list.map((x) => x.category))];

  const rows = useMemo(() => {
    const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const nq = norm(q.trim());
    const filtered = list.filter(
      (p) =>
        (!cat || p.category === cat) &&
        (!brand || p.brand === brand) &&
        (!size || p.size === size) &&
        (!cond || p.condition === cond) &&
        (!avail || (avail === 'En stock' ? p.availability === 'Disponible' || p.availability === 'Pocas unidades' : p.availability === avail)) &&
        (!max || p.price <= max) &&
        (!nq || norm(`${p.code} ${p.name} ${p.brand} ${p.size} ${p.model}`).includes(nq)),
    );
    if (sort === 'price_asc') return [...filtered].sort((a, b) => a.price - b.price);
    if (sort === 'price_desc') return [...filtered].sort((a, b) => b.price - a.price);
    if (sort === 'name') return [...filtered].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return filtered;
  }, [list, cat, brand, size, cond, avail, max, q, sort]);

  const maxPrice = Math.max(0, ...list.map((p) => p.price));
  if (loading) return <Loading />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-neutral-900">{categoriesView ? 'Categorías' : 'Catálogo de productos'}</h1>
          <p className="mt-1 text-sm text-neutral-500">Precios en bolivianos (Bs) y disponibilidad verificada en almacén.</p>
        </div>
        <button
          type="button"
          className="btn-outline lg:hidden"
          onClick={() => setMobileFilters(!mobileFilters)}
        >
          <SlidersHorizontal className="h-4 w-4" />
          Filtros
        </button>
      </div>

      {categoriesView && (
        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {cats.map((c) => (
            <button
              key={c}
              onClick={() => setSp({ cat: c })}
              className={`rounded-lg border p-4 text-left hover:border-brand-600 ${cat === c ? 'border-brand-700 bg-brand-50' : ''}`}
            >
              <p className="font-bold text-brand-800">{c}</p>
              <p className="text-xs text-neutral-500">{list.filter((x) => x.category === c).length} productos</p>
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className={`${mobileFilters ? 'block' : 'hidden'} space-y-4 rounded-lg border bg-white p-4 lg:sticky lg:top-24 lg:block lg:self-start`}>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-neutral-400" />
            <input className="input pl-8" placeholder="Buscar medida, marca, código…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div>
            <label className="label">Categoría</label>
            <select className="input" value={cat} onChange={(e) => (e.target.value ? setSp({ cat: e.target.value }) : setSp({}))}>
              <option value="">Todas</option>
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Marca</label>
            <select className="input" value={brand} onChange={(e) => setBrand(e.target.value)}>
              <option value="">Todas</option>
              {opts('brand').map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Medida</label>
            <select className="input" value={size} onChange={(e) => setSize(e.target.value)}>
              <option value="">Todas</option>
              {opts('size').map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Condición</label>
            <select className="input" value={cond} onChange={(e) => setCond(e.target.value)}>
              <option value="">Todas</option>
              <option>Nuevo</option>
              <option>Usado</option>
            </select>
          </div>
          <div>
            <label className="label">Disponibilidad</label>
            <select className="input" value={avail} onChange={(e) => setAvail(e.target.value)}>
              <option value="">Todas</option>
              <option value="En stock">Con existencias</option>
              <option value="Disponible">Disponible</option>
              <option value="Pocas unidades">Pocas unidades</option>
              <option value="Reservada">Reservada</option>
            </select>
          </div>
          <div>
            <label className="label">Precio máximo: {max ? bs(max) : 'sin límite'}</label>
            <input
              type="range"
              min={0}
              max={Math.ceil(maxPrice / 100) * 100}
              step={50}
              value={max}
              onChange={(e) => setMax(Number(e.target.value))}
              className="w-full accent-brand-700"
            />
          </div>
          <button
            className="btn-outline w-full"
            onClick={() => {
              setQ('');
              setBrand('');
              setSize('');
              setCond('');
              setAvail('');
              setSort('relevance');
              setMax(0);
              setSp({});
            }}
          >
            Limpiar filtros
          </button>
        </aside>

        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-neutral-500">{rows.length} producto(s)</p>
            <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="relevance">Orden: Destacados</option>
              <option value="price_asc">Precio: menor a mayor</option>
              <option value="price_desc">Precio: mayor a menor</option>
              <option value="name">Nombre A–Z</option>
            </select>
          </div>
          {rows.length ? (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((p) => (
                <ProductCard key={p.id} p={p} />
              ))}
            </div>
          ) : (
            <Empty text="No hay productos con esos filtros" />
          )}
        </div>
      </div>
    </div>
  );
}
