import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Boxes,
  CalendarClock,
  CircleDollarSign,
  FileText,
  Package,
  Plus,
  ShoppingCart,
  TrendingUp,
  Truck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../hooks/useData';
import { dashboardService } from '../../services/dashboard.service';
import { Loading, PageHeader, StatCard, Status } from '../../components/common/ui';
import { BarBox, ChartCard, ComboBox, LineBox, PieBox } from '../../components/charts/Charts';
import { bs, fdt, num } from '../../utils/format';

export default function Dashboard() {
  const { hasPermission } = useAuth();
  const { data: s, loading, error } = useData(() => dashboardService.stats());
  if (error) return <div className="card p-6" role="alert">No se pudo cargar el panel. <button className="btn-outline" onClick={() => window.location.reload()}>Reintentar</button></div>;
  if (loading || !s) return <Loading />;

  const canSales = hasPermission('sales.read');
  const canSalesWrite = hasPermission('sales.write');
  const canPurchases = hasPermission('purchases.read');
  const canPurchasesWrite = hasPermission('purchases.write');
  const canFinance = hasPermission('finance.read');
  const canInventory = hasPermission('inventory.read') || hasPermission('products.read');

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Resumen en tiempo real de la operación comercial e inventario de ViracochaTyres"
        actions={
          <>
            {canSalesWrite && (
              <Link to="/admin/ventas?nueva=1" className="btn-primary">
                <Plus className="h-4 w-4" />
                Nueva venta
              </Link>
            )}
            {canPurchasesWrite && (
              <Link to="/admin/compras?nueva=1" className="btn-outline">
                <Truck className="h-4 w-4" />
                Nueva compra
              </Link>
            )}
          </>
        }
      />

      {canSales && !s.hasSalesMonth && <p role="status" className="mb-4 rounded-lg border bg-white p-4 text-sm">Sin ventas registradas este mes.</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {canFinance && <>
          <StatCard label="Ingresos de caja" value={bs(s.cashInMonth)} hint="Mes actual, sin apertura" icon={<ArrowDownCircle className="h-4 w-4" />} />
          <StatCard label="Egresos de caja" value={bs(s.cashOutMonth)} hint="Mes actual" icon={<ArrowUpCircle className="h-4 w-4" />} />
        </>}
        {canSales && <StatCard label="Ventas del día" value={bs(s.salesToday)} tone="brand" icon={<ShoppingCart className="h-4 w-4" />} />}
        {canSales && <StatCard label="Ventas del mes" value={bs(s.salesMonth)} tone="brand" icon={<TrendingUp className="h-4 w-4" />} />}
        {canPurchases && <StatCard label="Compras del mes" value={bs(s.purchasesMonth)} icon={<Truck className="h-4 w-4" />} />}
        {canFinance && canSales && (
          <StatCard
            label="Utilidad bruta estimada"
            value={s.grossProfit === null ? "Sin datos" : bs(s.grossProfit)}
            hint="Ventas del mes menos costo de lo vendido"
            icon={<CircleDollarSign className="h-4 w-4" />}
          />
        )}
        {canInventory && <StatCard label="Productos disponibles" value={num(s.productsAvailable)} hint="Unidades en inventario" icon={<Boxes className="h-4 w-4" />} />}
        {canInventory && <StatCard label="Llantas nuevas" value={num(s.newAvailable)} icon={<Package className="h-4 w-4" />} />}
        {canInventory && <StatCard label="Llantas usadas" value={num(s.usedAvailable)} hint="Unidades individuales disponibles" icon={<Package className="h-4 w-4" />} />}
        {canInventory && (
          <StatCard
            label="Stock bajo / agotados"
            value={`${s.lowStock} / ${s.outOfStock}`}
            tone={s.lowStock + s.outOfStock ? 'warn' : 'neutral'}
            icon={<AlertTriangle className="h-4 w-4" />}
          />
        )}
        {(canSales || canFinance) && <StatCard label="Cuentas por cobrar" value={bs(s.receivable)} icon={<ArrowDownCircle className="h-4 w-4" />} />}
        {(canPurchases || canFinance) && <StatCard label="Cuentas por pagar" value={bs(s.payable)} icon={<ArrowUpCircle className="h-4 w-4" />} />}
        {canFinance && <StatCard label="Gastos del período" value={bs(s.expensesMonth)} hint="Mes actual" icon={<Wallet className="h-4 w-4" />} />}
        {hasPermission('reservations.read') && (
          <StatCard
            label="Reservas activas"
            value={s.activeReservations}
            hint={`${(s as any).pendingReservations ?? s.activeReservations} pendientes`}
            icon={<CalendarClock className="h-4 w-4" />}
          />
        )}
        {hasPermission('quotations.read') && (
          <StatCard
            label="Cotizaciones activas"
            value={(s as any).pendingQuotations ?? 0}
            hint="Pendientes y aprobadas"
            icon={<FileText className="h-4 w-4" />}
          />
        )}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {canSales && (
          <ChartCard title="Ventas de los últimos 6 meses (Bs)">
            <LineBox data={s.monthly} xKey="mes" series={[{ key: 'Ventas' }]} />
          </ChartCard>
        )}
        {canPurchases && (
          <ChartCard title="Compras mensuales (Bs)">
            <BarBox data={s.monthly} xKey="mes" series={[{ key: 'Compras', color: '#525252' }]} />
          </ChartCard>
        )}
        {canSales && canPurchases && (
          <ChartCard title="Compras vs. ventas (Bs)">
            <BarBox data={s.monthly} xKey="mes" series={[{ key: 'Ventas' }, { key: 'Compras', color: '#525252' }]} />
          </ChartCard>
        )}
        {canFinance && canSales && (
          <ChartCard title="Ingresos frente a gastos (Bs)">
            <ComboBox
              data={s.monthly}
              xKey="mes"
              bars={[{ key: 'Ventas', name: 'Ingresos' }, { key: 'Gastos', color: '#d97706' }]}
              line={{ key: 'Utilidad', name: 'Resultado (ventas − compras − gastos)' }}
            />
          </ChartCard>
        )}
        {canSales && (
          <ChartCard title="Ventas por categoría (Bs)">
            <PieBox data={s.byCategory} />
          </ChartCard>
        )}
        {(canSales || canInventory) && (
          <ChartCard title="Productos más vendidos (unidades)">
            <BarBox layout="vertical" data={s.topProducts} xKey="name" series={[{ key: 'value', name: 'Unidades' }]} />
          </ChartCard>
        )}
        {canInventory && (
          <ChartCard title="Distribución del inventario (unidades)" className="lg:col-span-2">
            <PieBox data={s.distribution} />
          </ChartCard>
        )}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {canSales && (
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b p-3">
              <h3 className="text-sm font-semibold">Últimas ventas</h3>
              <Link to="/admin/ventas" className="text-xs text-brand-700 underline">
                Ver todas
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <tbody className="divide-y">
                  {s.lastSales.length ? s.lastSales.map((x) => (
                    <tr key={x.id}>
                      <td className="px-3 py-2 font-medium">{x.number}</td>
                      <td className="px-3 py-2 text-neutral-600">{x.customer}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{bs(x.total)}</td>
                      <td className="px-3 py-2">
                        <Status value={x.status} />
                      </td>
                    </tr>
                  )) : <tr><td className="px-3 py-6 text-center text-neutral-400">Sin ventas registradas aún</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {canPurchases && (
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b p-3">
              <h3 className="text-sm font-semibold">Últimas compras</h3>
              <Link to="/admin/compras" className="text-xs text-brand-700 underline">
                Ver todas
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <tbody className="divide-y">
                  {s.lastPurchases.length ? s.lastPurchases.map((x) => (
                    <tr key={x.id}>
                      <td className="px-3 py-2 font-medium">{x.number}</td>
                      <td className="px-3 py-2 text-neutral-600">{x.supplier}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{bs(x.total)}</td>
                      <td className="px-3 py-2">
                        <Status value={x.status} />
                      </td>
                    </tr>
                  )) : <tr><td className="px-3 py-6 text-center text-neutral-400">Sin compras registradas aún</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
        {canInventory && (
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b p-3">
              <h3 className="text-sm font-semibold">Productos con bajo stock</h3>
              <Link to="/admin/inventario" className="text-xs text-brand-700 underline">
                Inventario
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <tbody className="divide-y">
                  {s.lowProducts.length ? s.lowProducts.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2">{p.name}</td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {p.stock} / mín. {p.minStock}
                      </td>
                      <td className="px-3 py-2">
                        <Status value={p.stock === 0 ? 'Agotado' : 'Pocas unidades'} />
                      </td>
                    </tr>
                  )) : <tr><td className="px-3 py-6 text-center text-neutral-400">Sin productos con stock bajo</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
        <div className="card">
          <div className="border-b p-3">
            <h3 className="text-sm font-semibold">Actividad reciente</h3>
          </div>
          <ul className="divide-y text-sm">
            {s.activity.length ? s.activity.map((a, i) => (
              <li key={i} className="flex justify-between gap-3 px-3 py-2">
                <span>{a.text}</span>
                <span className="shrink-0 text-xs text-neutral-400">{fdt(a.date)}</span>
              </li>
            )) : <li className="px-3 py-6 text-center text-neutral-400">Sin actividad registrada aún</li>}
          </ul>
        </div>
      </div>

      <div className="card mt-5 p-4">
        <h3 className="mb-3 text-sm font-semibold">Accesos rápidos</h3>
        <div className="flex flex-wrap gap-2">
          {canSalesWrite && <Link to="/admin/ventas?nueva=1" className="btn-outline">Registrar venta</Link>}
          {canPurchasesWrite && <Link to="/admin/compras?nueva=1" className="btn-outline">Registrar compra</Link>}
          {hasPermission('used_tires.read') && <Link to="/admin/llantas-usadas" className="btn-outline">Llantas usadas</Link>}
          {hasPermission('reservations.read') && <Link to="/admin/reservas" className="btn-outline">Reservas</Link>}
          {hasPermission('customers.read') && <Link to="/admin/clientes" className="btn-outline">Clientes</Link>}
          {canFinance && <Link to="/admin/finanzas" className="btn-outline">Caja y finanzas</Link>}
          {hasPermission('reports.view') && <Link to="/admin/reportes" className="btn-outline">Reportes PDF</Link>}
          <Link to="/catalogo" className="btn-outline">Ver catálogo público</Link>
        </div>
      </div>
    </>
  );
}
