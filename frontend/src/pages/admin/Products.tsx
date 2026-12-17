import { useAuth } from '../../context/AuthContext';
import { z } from 'zod';
import { CrudPage, ActiveBadge } from '../../components/common/CrudPage';
import { productsService } from '../../services/products.service';
import { suppliersService } from '../../services/suppliers.service';
import { useData } from '../../hooks/useData';
import { Status } from '../../components/common/ui';
import { bs } from '../../utils/format';
import type { Product } from '../../types';

const CATS = ['Llanta nueva', 'Aro', 'Cámara', 'Ponchillo', 'Accesorio'];
const schema = z.object({
  code: z.string().trim().min(3, 'Ingrese el código'), name: z.string().trim().min(3, 'Ingrese el nombre'), category: z.string(), brand: z.string().trim().min(1, 'Ingrese la marca'), model: z.string().default(''),
  size: z.string().min(1, 'Ingrese la medida'), description: z.string().default(''), cost: z.number({ invalid_type_error: 'Ingrese un número' }).min(0, 'No puede ser negativo'),
  price: z.number({ invalid_type_error: 'Ingrese un número' }).min(0, 'No puede ser negativo'), minStock: z.number({ invalid_type_error: 'Ingrese un número' }).int().min(0),
  construction: z.string().optional(), application: z.string().optional(), loadIndex: z.string().optional(), speedIndex: z.string().optional(), supplierId: z.string().optional(),
  active: z.boolean(), published: z.boolean(), photos: z.array(z.string()).default([]),
}).refine((v) => v.price >= v.cost, { path: ['price'], message: 'El precio sugerido no debería ser menor al costo' });

export default function Products() {
  const { hasPermission } = useAuth();
  const canReadSuppliers = hasPermission('suppliers.read');
  const { data: sups } = useData(async () => canReadSuppliers ? suppliersService.list() : [], [canReadSuppliers]);
  const fields = [
    { name: 'code', label: 'Código' }, { name: 'name', label: 'Nombre' }, { name: 'category', label: 'Categoría', type: 'select' as const, options: CATS },
    { name: 'brand', label: 'Marca' }, { name: 'model', label: 'Modelo' }, { name: 'size', label: 'Medida' },
    { name: 'cost', label: 'Costo de referencia (Bs)', type: 'number' as const }, { name: 'price', label: 'Precio de venta sugerido (Bs)', type: 'number' as const }, { name: 'minStock', label: 'Stock mínimo', type: 'number' as const },
    { name: 'construction', label: 'Tipo de construcción', hint: 'Solo llantas' }, { name: 'application', label: 'Aplicación', type: 'select' as const, options: ['', 'Tracción', 'Direccional', 'Mixta'] }, { name: 'loadIndex', label: 'Índice de carga' },
    { name: 'speedIndex', label: 'Índice de velocidad' },
    { name: 'supplierId', label: 'Proveedor', type: 'select' as const, options: [{ value: '', label: '— Ninguno —' }, ...(sups || []).map((s) => ({ value: s.id, label: s.name }))] },
    { name: 'description', label: 'Descripción', type: 'textarea' as const, span: 3 as const }, { name: 'photos', label: 'Fotografías', type: 'photos' as const, span: 3 as const, hint: 'Si no sube fotos se usará una ilustración' },
    { name: 'active', label: 'Estado', type: 'checkbox' as const, hint: 'Producto activo' }, { name: 'published', label: 'Catálogo público', type: 'checkbox' as const, hint: 'Publicar en el catálogo' },
  ];
  return (
    <CrudPage<Product> writePermission="products.write" title="Productos" subtitle="Llantas nuevas, aros, cámaras, ponchillos y accesorios. Las llantas usadas se gestionan en su propio módulo." singular="producto" service={productsService}
      schema={schema} fields={fields.filter(field => field.name !== 'supplierId' || canReadSuppliers)} cols={3} formSize="lg" defaults={{ code: '', name: '', category: 'Llanta nueva', brand: '', model: '', size: '', description: '', cost: 0, price: 0, minStock: 5, active: true, published: true, photos: [], supplierId: '' }}
      searchText={(r) => `${r.code} ${r.name} ${r.brand} ${r.size} ${r.category}`} filterOptions={CATS} filter={(r, f) => r.category === f}
      columns={[
        { key: 'code', header: 'Código' }, { key: 'name', header: 'Producto', render: (r) => <div className="flex items-center gap-2"><img src={r.photos[0]} className="h-9 w-11 rounded object-cover" /><span className="font-medium">{r.name}</span></div> },
        { key: 'category', header: 'Categoría' }, { key: 'brand', header: 'Marca' }, { key: 'size', header: 'Medida' },
        { key: 'cost', header: 'Costo', align: 'right', render: (r) => bs(r.cost) }, { key: 'price', header: 'Precio', align: 'right', render: (r) => bs(r.price) },
        { key: 'stock', header: 'Stock', align: 'right' }, { key: 'loc', header: 'Ubicación', sortable: false, render: (r) => (r.stockByLocation.length > 1 ? `${r.stockByLocation.length} ubicaciones` : r.location || '—') }, { key: 'published', header: 'Catálogo', render: (r) => <Status value={r.published ? 'Activo' : 'Inactivo'} /> }, { key: 'active', header: 'Estado', render: (r) => <ActiveBadge r={r} /> },
      ]} />
  );
}
