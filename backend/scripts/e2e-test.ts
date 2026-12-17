/* Pruebas de integración contra la API en ejecución (http://localhost:3000/api). Uso: npm run test:e2e */
const BASE = process.env.API_URL || 'http://localhost:3000/api';
if (process.env.E2E_ISOLATED !== 'true' || !process.env.E2E_TOKEN || !['localhost','127.0.0.1'].includes(new URL(BASE).hostname)) {
  throw new Error('Esta prueba modifica datos. Requiere API local aislada, E2E_ISOLATED=true y E2E_TOKEN de prueba.');
}
let pass = 0, failN = 0;
async function api(method: string, path: string, body?: any) {
  const r = await fetch(BASE + path, { method, headers: { Authorization: 'Bearer ' + process.env.E2E_TOKEN, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  let data: any = null; try { data = await r.json(); } catch { /* sin cuerpo */ }
  return { status: r.status, data };
}
const ok = (name: string, cond: boolean, extra = '') => { if (cond) { pass++; console.log('  ✔', name); } else { failN++; console.log('  ✘ FALLA:', name, extra); } };
const today = () => new Date().toISOString().slice(0, 10);
const plus = (d: number) => { const x = new Date(); x.setDate(x.getDate() + d); return x.toISOString().slice(0, 10); };

(async () => {
  console.log('== Datos base ==');
  const [prods, tires, cust, sup, whs, locs] = (await Promise.all(['/products', '/used-tires', '/customers', '/suppliers', '/warehouses', '/locations'].map((p) => api('GET', p)))).map((r) => r.data);
  ok('productos, llantas usadas, clientes, proveedores y depósitos cargados', prods.length >= 30 && tires.length >= 20 && cust.length >= 15 && sup.length >= 10 && whs.length >= 2);
  const W1 = whs.find((w: any) => w.code === 'DEP-01'), W2 = whs.find((w: any) => w.code === 'DEP-02');

  console.log('== Validaciones DTO ==');
  let r = await api('POST', '/customers', { name: 'x' }); ok('cliente con nombre corto → 400', r.status === 400);
  r = await api('POST', '/products', { code: 'A', name: 'x' }); ok('producto incompleto → 400', r.status === 400);
  r = await api('POST', '/public/inquiries', { name: 'Ana', phone: 'abc', message: 'corto' }); ok('consulta inválida → 400', r.status === 400);

  console.log('== CRUD productos ==');
  r = await api('POST', '/products', { code: 'TEST-001', name: 'Producto de prueba', category: 'Accesorio', brand: 'Tech', size: 'U', cost: 10, price: 20, minStock: 2 }); ok('crear producto', r.status === 201 && r.data.stock === 0);
  const P = r.data;
  r = await api('POST', '/products', { code: 'TEST-001', name: 'Duplicado', category: 'Accesorio', brand: 'Tech', cost: 1, price: 2 }); ok('código duplicado → 409', r.status === 409);
  r = await api('PATCH', `/products/${P.id}`, { price: 25 }); ok('editar producto', r.status === 200 && r.data.price === 25);

  console.log('== Compra → stock (por lote) y llanta usada individual ==');
  const loc1 = locs.find((l: any) => l.warehouseId === W1.id && l.sector === 'C');
  r = await api('POST', '/purchases', { supplierId: sup[0].id, date: today(), type: 'Local', currency: 'BOB', exchangeRate: 1, warehouseId: W1.id, locationId: loc1.id, docNumber: 'F-1', extras: { transport: 20 }, receiveNow: false, paid: 0,
    items: [{ kind: 'qty', productId: P.id, description: P.name, qty: 10, unitCost: 10, discount: 0 }, { kind: 'unit', description: 'Llanta usada prueba', qty: 1, unitCost: 500, discount: 0, tire: { brand: 'Michelin', model: 'XZA2', size: '12R22.5', treadMm: 12, overall: 'Excelente', application: 'Mixta' } }] });
  ok('compra registrada (pendiente)', r.status === 201 && r.data.status === 'Pendiente');
  const PU = r.data; let pr = (await api('GET', `/products/${P.id}`)).data; ok('compra NO recibida no aumenta stock', pr.stock === 0);
  const tiresBefore = (await api('GET', '/used-tires')).data.length;
  r = await api('POST', `/purchases/${PU.id}/receive`, { lines: [{ itemId: PU.items[0].id, received: 6, damaged: 1 }], note: 'parcial' }); ok('recepción parcial', r.status === 201 && r.data.status === 'Parcial');
  pr = (await api('GET', `/products/${P.id}`)).data; ok('stock aumenta solo con lo recibido (6)', pr.stock === 6, 'stock=' + pr.stock);
  r = await api('POST', `/purchases/${PU.id}/receive`, { lines: [{ itemId: PU.items[0].id, received: 5, damaged: 0 }] }); ok('no se puede recibir más de lo pendiente → 400', r.status === 400);
  r = await api('POST', `/purchases/${PU.id}/receive`, { lines: [{ itemId: PU.items[0].id, received: 3, damaged: 0 }, { itemId: PU.items[1].id, received: 1, damaged: 0 }] });
  ok('recepción completa', r.data.status === 'Recibida'); pr = (await api('GET', `/products/${P.id}`)).data; ok('stock final 9', pr.stock === 9);
  const tiresAfter = (await api('GET', '/used-tires')).data; ok('compra genera llanta usada con código VT-LLU', tiresAfter.length === tiresBefore + 1 && /^VT-LLU-\d{5}$/.test(tiresAfter.find((t: any) => t.origin.includes(PU.number)).code));
  const newTire = tiresAfter.find((t: any) => t.origin.includes(PU.number));
  r = await api('POST', `/purchases/${PU.id}/annul`); ok('no se anula compra con mercadería recibida → 400', r.status === 400);

  console.log('== Venta: stock, llanta usada única, límites ==');
  const C = cust[0];
  const saleBody = (items: any[], extra: any = {}) => ({ customerId: C.id, type: 'Contado', warehouseId: W1.id, payMethod: 'Efectivo', discount: 0, notes: '', items, paid: 0, ...extra });
  r = await api('POST', '/sales', saleBody([{ kind: 'qty', refId: P.id, qty: 100, price: 25, discount: 0 }])); ok('no vende más que el stock → 400', r.status === 400);
  r = await api('POST', '/sales', saleBody([{ kind: 'qty', refId: P.id, qty: 4, price: 25, discount: 0 }, { kind: 'unit', refId: newTire.id, qty: 1, price: 800, discount: 0 }], { paid: 300 }));
  ok('venta con producto + llanta usada', r.status === 201 && r.data.total === 900 && r.data.paid === 300 && r.data.status === 'Pendiente', JSON.stringify(r.data).slice(0, 200));
  const S = r.data; pr = (await api('GET', `/products/${P.id}`)).data; ok('stock disminuye a 5', pr.stock === 5);
  ok('llanta pasa a Vendida', (await api('GET', `/used-tires/${newTire.id}`)).data.status === 'Vendida');
  r = await api('POST', '/sales', saleBody([{ kind: 'unit', refId: newTire.id, qty: 1, price: 800, discount: 0 }])); ok('NO se vende dos veces la misma llanta usada → 400', r.status === 400 && /vendida/i.test(r.data.message));
  const [a, b] = await Promise.all([1, 2].map(() => api('POST', '/sales', saleBody([{ kind: 'unit', refId: tires.find((t: any) => t.status === 'Disponible' && t.warehouseId === W1.id).id, qty: 1, price: 900, discount: 0 }]))));
  ok('concurrencia: dos ventas simultáneas de la misma llanta → solo una', [a.status, b.status].filter((s) => s === 201).length === 1, `${a.status}/${b.status}`);

  console.log('== Pagos y recibos ==');
  r = await api('POST', '/payments', { refType: 'sale', refId: S.id, amount: 9999, method: 'Efectivo' }); ok('pago mayor al saldo → 400', r.status === 400);
  r = await api('POST', '/payments', { refType: 'sale', refId: S.id, amount: 200, method: 'QR' }); ok('pago parcial genera recibo REC-', r.status === 201 && /^REC-\d{6}$/.test(r.data.receipt.number) && r.data.receipt.balanceBefore === 600 && r.data.receipt.balanceAfter === 400 && r.data.receipt.refNumber === S.number, JSON.stringify(r.data.receipt));
  const rec = r.data.receipt;
  r = await api('POST', '/payments', { refType: 'sale', refId: S.id, amount: 400, method: 'Efectivo' }); ok('pago total completa la venta', r.status === 201); ok('venta Completada', (await api('GET', `/sales/${S.id}`)).data.status === 'Completada');
  r = await api('GET', `/receipts?saleId=${S.id}`); ok('recibos consultables por venta (3: inicial, parcial, total)', r.data.length === 3);
  r = await api('GET', `/receipts/${rec.id}`); ok('consultar recibo por id', r.status === 200 && r.data.number === rec.number);
  const cash = (await api('GET', '/cash')).data; const cm = cash.movements.filter((m: any) => m.concept.includes(S.number)); ok('caja: un ingreso por pago (sin duplicados)', cm.length === 3 && cm.reduce((a: number, m: any) => a + m.amount, 0) === 900, JSON.stringify(cm.map((m: any) => m.amount)));

  console.log('== Devolución con revisión ==');
  const item = S.items.find((i: any) => i.kind === 'qty');
  r = await api('POST', '/sales/returns', { saleId: S.id, itemId: item.id, qty: 1, reason: 'Defecto' }); ok('devolución registrada: pendiente de revisión', r.status === 201 && r.data.resolution === 'Pendiente de revisión');
  const RET = r.data; pr = (await api('GET', `/products/${P.id}`)).data; ok('devolución NO reingresa stock automáticamente', pr.stock === 5);
  r = await api('POST', `/sales/returns/${RET.id}/review`, { resolution: 'Reingresado' }); ok('revisión: reingresa', r.status === 201); pr = (await api('GET', `/products/${P.id}`)).data; ok('stock vuelve a 6 tras revisión', pr.stock === 6);
  r = await api('POST', `/sales/returns/${RET.id}/review`, { resolution: 'Reingresado' }); ok('no se revisa dos veces → 400', r.status === 400);

  console.log('== Anulación conserva historial ==');
  const sx = (await api('POST', '/sales', saleBody([{ kind: 'qty', refId: P.id, qty: 1, price: 25, discount: 0 }], { paid: 25 }))).data;
  r = await api('POST', `/sales/${sx.id}/annul`, { reason: 'prueba' }); ok('venta anulada', r.status === 201 && r.data.status === 'Anulada'); ok('anulación restituye stock (6)', (await api('GET', `/products/${P.id}`)).data.stock === 6);
  ok('la venta anulada sigue en el historial', (await api('GET', '/sales')).data.some((s: any) => s.id === sx.id));

  console.log('== Inventario: no negativo, ajustes, transferencias ==');
  r = await api('POST', '/inventory/adjust', { productId: P.id, warehouseId: W1.id, type: 'Salida', qty: 999, reason: 'x' }); ok('salida mayor al stock → 400 (no hay stock negativo)', r.status === 400);
  r = await api('POST', '/transfers', { fromWarehouseId: W1.id, toWarehouseId: W2.id, productId: P.id, qty: 50 }); ok('transferir stock inexistente → 400', r.status === 400);
  r = await api('POST', '/transfers', { fromWarehouseId: W1.id, toWarehouseId: W1.id, productId: P.id, qty: 1 }); ok('mismo depósito origen/destino → 400', r.status === 400);
  r = await api('POST', '/transfers', { fromWarehouseId: W1.id, toWarehouseId: W2.id, productId: P.id, qty: 2, notes: 'prueba' }); ok('transferencia de producto', r.status === 201);
  const st = (await api('GET', `/products/${P.id}`)).data; ok('stock total no se duplica (6) y se reparte por depósito', st.stock === 6 && st.stockByLocation.length === 2 && st.stockByLocation.find((l: any) => l.warehouseId === W2.id).available === 2, JSON.stringify(st.stockByLocation));
  const tire2 = (await api('GET', '/used-tires')).data.find((t: any) => t.status === 'Disponible' && t.warehouseId === W1.id);
  r = await api('POST', '/transfers', { fromWarehouseId: W1.id, toWarehouseId: W2.id, usedTireId: tire2.id }); ok('transferencia de llanta usada individual', r.status === 201);
  const t2 = (await api('GET', `/used-tires/${tire2.id}`)).data; ok('la llanta cambia de depósito (no se duplica)', t2.warehouseId === W2.id);
  r = await api('POST', '/transfers', { fromWarehouseId: W1.id, toWarehouseId: W2.id, usedTireId: tire2.id }); ok('no se transfiere desde un depósito donde ya no está → 400', r.status === 400);
  const mv = (await api('GET', '/inventory/movements')).data; ok('transferencias generan movimientos', mv.filter((m: any) => m.type === 'Transferencia').length >= 4);
  const stock = (await api('GET', `/inventory/stock?warehouseId=${W2.id}`)).data; ok('consulta de stock por depósito', stock.length > 0 && stock.every((x: any) => x.warehouseId === W2.id));
  ok('consulta de ubicación de llanta', !!t2.location && t2.location.length > 0);

  console.log('== Reservas ==');
  const tire3 = (await api('GET', '/used-tires')).data.find((t: any) => t.status === 'Disponible' && t.warehouseId === W1.id);
  r = await api('POST', '/reservations', { customerId: C.id, kind: 'unit', refId: tire3.id, due: plus(5), deposit: 100, notes: 'test' }); ok('reserva de llanta usada con anticipo', r.status === 201 && r.data.status === 'Pendiente');
  const RES = r.data; ok('llanta queda Reservada', (await api('GET', `/used-tires/${tire3.id}`)).data.status === 'Reservada');
  r = await api('POST', '/reservations', { customerId: cust[1].id, kind: 'unit', refId: tire3.id, due: plus(5) }); ok('no se reserva dos veces la misma llanta → 400', r.status === 400);
  r = await api('POST', '/sales', saleBody([{ kind: 'unit', refId: tire3.id, qty: 1, price: 900, discount: 0 }])); ok('no se vende una llanta reservada → 400', r.status === 400 && /reservada/i.test(r.data.message));
  r = await api('POST', `/reservations/${RES.id}/convert`, {}); ok('convertir reserva en venta', r.status === 201 && !!r.data.saleId);
  const sv = (await api('GET', `/sales/${r.data.saleId}`)).data; ok('el anticipo se aplica como pago de la venta', sv.paid === 100 && sv.status === 'Pendiente', JSON.stringify({ paid: sv.paid, st: sv.status }));
  r = await api('POST', `/reservations/${RES.id}/convert`, {}); ok('no se convierte dos veces → 400', r.status === 400);
  const cashAfter = (await api('GET', '/cash')).data; ok('anticipo no duplica caja', cashAfter.movements.filter((m: any) => m.concept.includes(RES.number) && m.type === 'Ingreso').length === 1);

  console.log('== Cotizaciones ==');
  r = await api('POST', '/quotations', { customerId: C.id, validUntil: plus(7), items: [{ kind: 'qty', refId: P.id, qty: 2, price: 30, discount: 5 }], discount: 0, notes: 'n' }); ok('crear cotización COT-', r.status === 201 && /^COT-\d{6}$/.test(r.data.number) && r.data.total === 55 && r.data.status === 'Pendiente', JSON.stringify(r.data).slice(0, 150));
  const Q = r.data; ok('consultar cotización', (await api('GET', `/quotations/${Q.id}`)).data.number === Q.number);
  r = await api('POST', `/quotations/${Q.id}/convert`, { warehouseId: W1.id }); ok('no se convierte una cotización sin aprobar → 400', r.status === 400);
  r = await api('PATCH', `/quotations/${Q.id}`, { customerId: C.id, validUntil: plus(8), items: [{ kind: 'qty', refId: P.id, qty: 3, price: 30, discount: 0 }], discount: 0 }); ok('editar cotización pendiente', r.status === 200 && r.data.total === 90);
  await api('POST', `/quotations/${Q.id}/approve`);
  r = await api('POST', `/quotations/${Q.id}/convert`, { warehouseId: W1.id, paid: 90 }); ok('convertir cotización aprobada en venta', r.status === 201 && !!r.data.saleId, JSON.stringify(r.data).slice(0, 150));
  const qs = (await api('GET', `/sales/${r.data.saleId}`)).data; ok('venta referencia la cotización y descuenta stock', qs.quotationId === Q.id && (await api('GET', `/products/${P.id}`)).data.stock === 3);
  r = await api('POST', `/quotations/${Q.id}/convert`, { warehouseId: W1.id }); ok('NO se convierte dos veces la misma cotización → 409', r.status === 409);
  r = await api('POST', `/quotations/${Q.id}/annul`); ok('no se anula una cotización convertida → 400', r.status === 400);
  r = await api('POST', '/quotations', { customerName: 'Cliente Nuevo', saveCustomer: true, customerPhone: '70000000', validUntil: plus(3), items: [{ kind: 'qty', refId: P.id, qty: 1, price: 30 }] }); ok('cotización con cliente nuevo (se guarda el cliente)', r.status === 201 && !!r.data.customerId);

  console.log('== Gastos y caja ==');
  const c0 = (await api('GET', '/cash')).data;
  r = await api('POST', '/expenses', { concept: 'Gasto de prueba', category: 'Otros', date: today(), amount: 50 }); ok('registrar gasto', r.status === 201); const c1 = (await api('GET', '/cash')).data; ok('gasto descuenta de caja una sola vez', Math.abs(c0.balance - c1.balance - 50) < 0.01);
  r = await api('DELETE', `/expenses/${r.data.id}`); const c2 = (await api('GET', '/cash')).data; ok('eliminar gasto es lógico y revierte caja', Math.abs(c2.balance - c0.balance) < 0.01 && (await api('GET', '/expenses')).data.some((e: any) => e.concept === 'Gasto de prueba' && !e.active));
  r = await api('POST', '/cash/manual', { type: 'Egreso', concept: 'x', amount: 99999999 }); ok('egreso mayor al saldo → 400', r.status === 400);

  console.log('== Depósitos ==');
  r = await api('POST', '/warehouses', { name: 'Depósito de prueba' }); ok('crear depósito (con sector y ubicación iniciales)', r.status === 201 && r.data.sectors.length === 1 && r.data.sectors[0].locations.length === 1);
  const WT = r.data; r = await api('POST', `/warehouses/${WT.id}/sectors`, { code: 'Z', name: 'Sector Z' }); ok('agregar sector', r.status === 201 && r.data.sectors.length === 2);
  r = await api('POST', `/sectors/${r.data.sectors.find((s: any) => s.code === 'Z').id}/locations`, { code: '2', row: '2', position: '4' }); ok('agregar ubicación fila/posición', r.status === 201);
  r = await api('DELETE', `/warehouses/${W1.id}`); ok('no se desactiva un depósito con existencias → 400', r.status === 400);
  r = await api('DELETE', `/warehouses/${WT.id}`); ok('se desactiva un depósito vacío', r.status === 200 && r.data.active === false);

  console.log('== Catálogo público ==');
  const cat = (await api('GET', '/public/catalog')).data; const txt = JSON.stringify(cat);
  ok('catálogo muestra productos y llantas usadas individuales', cat.some((c: any) => c.condition === 'Usado') && cat.some((c: any) => c.condition === 'Nuevo'));
  ok('catálogo NO expone costos ni proveedores', !/"cost"|purchasePrice|supplier/i.test(txt));
  ok('llanta vendida no aparece en el catálogo', !cat.some((c: any) => c.id === newTire.id));
  r = await api('POST', '/public/inquiries', { name: 'Visitante Prueba', phone: '71234567', productName: 'X', message: 'Quisiera cotizar 4 llantas' }); ok('consulta pública se guarda', r.status === 201 && (await api('GET', '/inquiries')).data.some((q: any) => q.name === 'Visitante Prueba'));

  console.log('== Reportes y dashboard ==');
  const defs = (await api('GET', '/reports')).data; ok('17 reportes definidos', defs.length === 17);
  let allOk = true; for (const d of defs) { const x = await api('GET', `/reports/${d.id}?from=2026-01-01&to=2026-12-31`); if (x.status !== 200 || !Array.isArray(x.data.rows)) { allOk = false; console.log('   reporte falló:', d.id, x.status); } } ok('todos los reportes se generan', allOk);
  const st2 = (await api('GET', '/dashboard/stats')).data; ok('dashboard con datos reales', st2.salesMonth > 0 && st2.monthly.length === 6 && st2.usedAvailable > 0 && st2.byCategory.length > 0);

  console.log(`\nResultado: ${pass} correctas, ${failN} fallidas`);
  process.exit(failN ? 1 : 0);
})();
