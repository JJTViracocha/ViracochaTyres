import 'reflect-metadata';
import * as dotenv from 'dotenv';
dotenv.config({ path: ['.env', '../.env'] });
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { WarehousesService } from '../src/modules/warehouses/warehouses.module';
import { ProductsService } from '../src/modules/products/products.module';
import { ContactsService } from '../src/modules/contacts/contacts.module';
import { PurchasesService } from '../src/modules/purchases/purchases.module';
import { SalesService } from '../src/modules/sales/sales.module';
import { ReservationsService } from '../src/modules/reservations/reservations.module';
import { PaymentsService } from '../src/modules/payments/payments.module';
import { FinanceService } from '../src/modules/finance/finance.module';
import { QuotationsService } from '../src/modules/quotations/quotations.module';
import { InventoryService } from '../src/modules/inventory/inventory.module';

// Seed de datos de demostración de ViracochaTyres (ficticios). Es idempotente: no hace nada si ya hay productos.
const SUPPLIERS: any = [
  ['Importadora Andina Neumáticos S.R.L.', '1023456028', 'Carlos Rojas', 'Bolivia', 'Santa Cruz', 'Nacional', '+591 3 3456789'],
  ['Neumáticos del Pacífico Ltda.', '76123450-1', 'Marcela Fuentes', 'Chile', 'Iquique', 'Zona franca', '+56 57 2412345'],
  ['Transportes y Llantas El Alto', '2034567019', 'Freddy Quispe', 'Bolivia', 'El Alto', 'Nacional', '+591 2 2830011'],
  ['Distribuidora Oruro Tires', '1015678023', 'Silvia Mamani', 'Bolivia', 'Oruro', 'Nacional', '+591 2 5251234'],
  ['TireWorld Import Co.', 'EIN 84-1234567', 'James Walker', 'Estados Unidos', 'Miami', 'Importador', '+1 305 5550142'],
  ['Zona Franca Iquique Llantas S.A.', '76890123-4', 'Rodrigo Pizarro', 'Chile', 'Iquique', 'Zona franca', '+56 57 2419988'],
  ['Sino Tires Trading Co.', '91310000MA1', 'Li Wei', 'China', 'Qingdao', 'Fabricante', '+86 532 55501234'],
  ['Llantera Cochabamba S.R.L.', '1029384756', 'Patricia Vargas', 'Bolivia', 'Cochabamba', 'Nacional', '+591 4 4254321'],
  ['Aros y Ruedas Bolivia', '1011223344', 'Hugo Choque', 'Bolivia', 'La Paz', 'Nacional', '+591 2 2451122'],
  ['Repuestos Villa Fátima', '1044556677', 'Jorge Condori', 'Bolivia', 'La Paz', 'Nacional', '+591 2 2217788'],
];
const CUSTOMERS: any = [
  ['Transportes Illimani S.R.L.', 'Empresa', '1020304050', 'La Paz'], ['Flota Pacha Express', 'Transportista', '1030405060', 'El Alto'],
  ['Cooperativa de Transporte Pesado Los Andes', 'Empresa', '1040506070', 'Oruro'], ['Constructora Huayna Ltda.', 'Empresa', '1050607080', 'La Paz'],
  ['Agroindustrial Yungas S.A.', 'Empresa', '1060708090', 'Coroico'], ['Juan Carlos Mamani Quispe', 'Transportista', '4567891', 'El Alto'],
  ['Rosario Condori Flores', 'Persona natural', '5678912', 'La Paz'], ['Minera San Cristóbal Servicios', 'Empresa', '1070809010', 'Potosí'],
  ['Transportes Chaco Bolivia', 'Empresa', '1080901020', 'Santa Cruz'], ['Gonzalo Aliaga Terrazas', 'Transportista', '3456789', 'Cochabamba'],
  ['Llantas y Servicios Tarija', 'Mayorista', '1090102030', 'Tarija'], ['Distribuidora Altiplano Cargo', 'Mayorista', '1010203040', 'Viacha'],
  ['Rubén Choque Apaza', 'Transportista', '6789123', 'Desaguadero'], ['Transporte Internacional Mercosur', 'Empresa', '1011121314', 'Santa Cruz'],
  ['Cemento Andino Logística', 'Empresa', '1121314151', 'Sucre'],
];
const NEW_TIRES: any = [
  ['Michelin', 'X Multi Z', '12R22.5', 'Mixta', '152/148', 'L', 2650, 3190], ['Michelin', 'X Line Energy D', '295/80R22.5', 'Tracción', '152/148', 'M', 2950, 3520],
  ['Bridgestone', 'R268', '12R22.5', 'Direccional', '152/149', 'L', 2480, 2990], ['Bridgestone', 'M789', '295/80R22.5', 'Tracción', '152/148', 'L', 2700, 3250],
  ['Goodyear', 'Fuelmax S', '11R22.5', 'Direccional', '146/143', 'L', 2200, 2680], ['Goodyear', 'Armor Max MSD', '315/80R22.5', 'Mixta', '156/150', 'L', 3050, 3650],
  ['Continental', 'HSR2', '12R22.5', 'Direccional', '152/148', 'L', 2400, 2890], ['Continental', 'HDR2', '295/80R22.5', 'Tracción', '152/148', 'L', 2600, 3150],
  ['Yokohama', 'RY023', '11R22.5', 'Mixta', '146/143', 'L', 1980, 2420], ['Yokohama', '104ZR', '315/80R22.5', 'Mixta', '156/150', 'L', 2750, 3300],
  ['Hankook', 'AH35', '295/80R22.5', 'Direccional', '152/148', 'M', 2300, 2790], ['Pirelli', 'FR85', '12R22.5', 'Direccional', '152/148', 'L', 2520, 3050],
  ['Firestone', 'FS400', '11R22.5', 'Direccional', '144/142', 'L', 1850, 2290], ['Bridgestone', 'M840', '385/65R22.5', 'Tracción', '160K', 'K', 3300, 3950],
];
const PARTS: any = [
  ['Cámara', 'Cámara 12.00-20', 'Servitrade', 'TR-78A', '12.00-20', 165, 220, 10], ['Cámara', 'Cámara 11.00-20', 'Servitrade', 'TR-78A', '11.00-20', 150, 205, 10],
  ['Cámara', 'Cámara 295/80R22.5', 'Michelin', 'Chambre', '295/80R22.5', 210, 285, 8], ['Cámara', 'Cámara 10.00-20', 'Servitrade', 'TR-78A', '10.00-20', 130, 180, 10],
  ['Ponchillo', 'Kit ponchillos surtido x50', 'Tech', 'Radial', 'Surtido', 85, 130, 10], ['Ponchillo', 'Ponchillo radial grande', 'Tech', 'CR-5', 'Grande', 6, 12, 50],
  ['Ponchillo', 'Ponchillo en frío liso', 'Rema', 'Frío', 'Mediano', 4, 9, 60], ['Aro', 'Aro 22.5 x 8.25 acero', 'Accuride', 'Acero 10 huecos', 'Aro 22.5', 780, 1050, 4],
  ['Aro', 'Aro 22.5 x 9.00 acero', 'Accuride', 'Acero 10 huecos', 'Aro 22.5', 860, 1150, 4], ['Aro', 'Aro 20 x 8.0 acero', 'Maxion', 'Acero', 'Aro 20', 650, 880, 4],
  ['Aro', 'Aro 22.5 aluminio forjado', 'Alcoa', 'Dura-Bright', 'Aro 22.5', 2400, 3200, 2], ['Accesorio', 'Válvula TR-571 (juego x10)', 'Tech', 'TR-571', 'Universal', 60, 95, 10],
  ['Accesorio', 'Tapa de válvula (x10)', 'Tech', 'Plástica', 'Universal', 15, 28, 20], ['Accesorio', 'Pegamento vulcanizante 1 lt', 'Rema', 'Frío', '1 lt', 70, 110, 8],
  ['Accesorio', 'Pasta de montaje 1 kg', 'Tip Top', 'Mount', '1 kg', 55, 85, 6], ['Accesorio', 'Manómetro para camión', 'Milton', 'Dial 0-150 psi', 'Universal', 95, 150, 4],
];
const USED_MODELS: any = {
  Michelin: ['X Multi Z', 'XZA2', 'X Line Energy'], Bridgestone: ['R268', 'M788', 'R150'], Goodyear: ['Fuelmax', 'G622 RSD', 'Armor Max'],
  Continental: ['HSR', 'HDR', 'HSL'], Yokohama: ['RY023', '104ZR', 'TY517'], Hankook: ['AH11', 'DH35'],
};
const SIZES = ['12R22.5', '295/80R22.5', '11R22.5', '315/80R22.5', '275/80R22.5'];

// ---------- utilidades ----------
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const p2 = (x: number) => String(x).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const addDaysStr = (iso: string, k: number) => { const d = new Date(iso.slice(0, 10) + 'T12:00:00'); d.setDate(d.getDate() + k); return ymd(d); };
const daysAgo = (k: number) => addDaysStr(ymd(new Date()), -k);
const atDays = (k: number, h = 10, m = 0) => `${daysAgo(k)}T${p2(h)}:${p2(m)}`;
const r2 = (x: number) => Math.round(x * 100) / 100;
const CAT_CODE: Record<string, string> = { 'Llanta nueva': 'LLN', Aro: 'ARO', Cámara: 'CAM', Ponchillo: 'PON', Accesorio: 'ACC' };

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  const prisma = app.get(PrismaService);
  const force = process.argv.includes('--force');
  if ((await prisma.product.count()) > 0 && !force) { console.log('La base de datos ya contiene datos: el seed no se ejecuta (use --force solo en una base vacía).'); await app.close(); return; }
  console.log('Cargando datos de demostración…');
  const warehouses = app.get(WarehousesService), products = app.get(ProductsService), contacts = app.get(ContactsService), purchases = app.get(PurchasesService), sales = app.get(SalesService);
  const reservations = app.get(ReservationsService), payments = app.get(PaymentsService), finance = app.get(FinanceService), quotations = app.get(QuotationsService), inventory = app.get(InventoryService);
  const r = rng(20260824); const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]; const between = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));

  // Depósitos, sectores y ubicaciones
  const W1 = await warehouses.create({ code: 'DEP-01', name: 'Depósito principal', address: 'Av. Periférica 1234, Zona Norte, La Paz', description: 'Almacén central de llantas y complementarios' });
  for (const s of ['B', 'C', 'D']) await warehouses.addSector(W1.id, { code: s, name: `Sector ${s}` });
  let w1 = await warehouses.get(W1.id);
  for (const s of w1.sectors) { const n = s.code === 'A' ? 4 : s.code === 'B' ? 4 : s.code === 'C' ? 3 : 2; for (let i = 1; i <= n; i++) if (!s.locations.some((l: any) => l.code === String(i))) await warehouses.addLocation(s.id, { code: String(i), row: String(Math.ceil(i / 2)), position: String(((i - 1) % 2) + 1) }); }
  w1 = await warehouses.get(W1.id);
  const W2 = await warehouses.create({ code: 'DEP-02', name: 'Depósito secundario', address: 'Zona Villa Fátima, La Paz', description: 'Depósito de apoyo para llantas nuevas' });
  await warehouses.addSector(W2.id, { code: 'B', name: 'Sector B' });
  let w2 = await warehouses.get(W2.id);
  for (const s of w2.sectors) for (let i = 1; i <= 3; i++) if (!s.locations.some((l: any) => l.code === String(i))) await warehouses.addLocation(s.id, { code: String(i) });
  const W3 = await warehouses.create({ code: 'DEP-03', name: 'Depósito de revisión', address: 'Av. Periférica 1234 (anexo)', description: 'Productos en revisión o devoluciones' });
  w2 = await warehouses.get(W2.id);
  const loc = (w: any, sector: string, code: string) => w.sectors.find((s: any) => s.code === sector).locations.find((l: any) => l.code === code).id as string;
  const catSector = (cat: string) => (cat === 'Llanta nueva' ? 'A' : cat === 'Aro' ? 'D' : cat === 'Llanta usada' ? 'B' : 'C');
  const locFor = (cat: string, idx: number) => { const s = w1.sectors.find((x: any) => x.code === catSector(cat)); return s.locations[idx % s.locations.length].id as string; };

  // Proveedores y clientes
  const sup: any[] = [];
  for (const [i, s] of SUPPLIERS.entries()) sup.push(await contacts.createSupplier({ name: s[0], nit: s[1], contact: s[2], country: s[3], city: s[4], type: s[5], phone: s[6], whatsapp: s[6].replace(/\s/g, ''), email: `contacto${i + 1}@proveedor.example`, address: `Zona comercial, ${s[4]}` } as any));
  const cus: any[] = [];
  for (const [i, c] of CUSTOMERS.entries()) cus.push(await contacts.createCustomer({ name: c[0], type: c[1], nit: c[2], city: c[3], phone: `7${between(1000000, 9999999)}`, whatsapp: `7${between(1000000, 9999999)}`, email: `cliente${i + 1}@correo.example`, address: `Av. Principal #${between(100, 999)}` } as any));

  // Productos
  const counts: Record<string, number> = {}; const prods: any[] = [];
  const addProd = async (category: string, name: string, brand: string, model: string, size: string, cost: number, price: number, min: number, extra: any = {}) => {
    counts[category] = (counts[category] || 0) + 1;
    prods.push(await products.create({ code: `VT-${CAT_CODE[category]}-${String(counts[category]).padStart(3, '0')}`, name, category, brand, model, size, cost, price, minStock: min, description: category === 'Llanta nueva' ? `Llanta radial nueva ${brand} ${model} medida ${size} para transporte pesado.` : `${name} ${brand}. Producto complementario para vehículos y transporte pesado.`, ...extra }));
  };
  for (const t of NEW_TIRES) await addProd('Llanta nueva', `${t[0]} ${t[1]} ${t[2]}`, t[0], t[1], t[2], t[6], t[7], 6, { construction: 'Radial', application: t[3], loadIndex: t[4], speedIndex: t[5] });
  for (const p of PARTS) await addProd(p[0], p[1], p[2], p[3], p[4], p[5], p[6], p[7]);

  // 20 llantas usadas (ingresan por compras)
  const used: any[] = [];
  for (let i = 0; i < 20; i++) {
    const brand = pick(Object.keys(USED_MODELS)); const treadMm = between(4, 14);
    const overall = treadMm >= 11 ? 'Excelente' : treadMm >= 8 ? 'Bueno' : treadMm >= 6 ? 'Regular' : 'Malo';
    const base = pick([720, 780, 850, 920, 990]); const cost = Math.round((base * (0.55 + treadMm / 28)) / 10) * 10;
    used.push({ cost, spec: { brand, model: pick(USED_MODELS[brand]), size: pick(SIZES), construction: 'Radial', application: pick(['Tracción', 'Direccional', 'Mixta']), treadMm, overall, notes: overall === 'Malo' ? 'Apta para uso en vías de baja exigencia.' : 'Revisada y lavada.' } });
  }

  // Compras y ventas en orden cronológico
  const pDays = [175, 160, 148, 135, 122, 110, 98, 86, 70, 58, 45, 32, 18, 9, 2]; const importers = [1, 4, 5, 6]; const locals = [0, 2, 3, 7, 8, 9];
  const sDays = [118, 108, 98, 91, 80, 74, 66, 60, 52, 45, 38, 31, 25, 19, 14, 9, 6, 3, 1, 0];
  const events: { day: number; kind: 'p' | 's'; i: number }[] = [...pDays.map((day, i) => ({ day, kind: 'p' as const, i })), ...sDays.map((day, i) => ({ day, kind: 's' as const, i }))];
  events.sort((a, b) => b.day - a.day || (a.kind === 'p' ? -1 : 1));
  let usedSold = 0; const methods = ['Efectivo', 'Transferencia', 'QR', 'Cheque'];
  for (const ev of events) {
    if (ev.kind === 'p') {
      const p = ev.i; const imp = p % 4 === 1; const supplier = sup[imp ? importers[(p >> 2) % 4] : locals[p % locals.length]];
      const wh = p % 5 === 4 ? w2 : w1; const items: any[] = [];
      prods.forEach((prod, j) => { if (j % 15 === p || (j + 7) % 15 === p) { const qty = prod.category === 'Llanta nueva' ? between(3, 7) : prod.cost < 20 ? between(40, 90) : between(8, 20); items.push({ kind: 'qty', productId: prod.id, description: prod.name, qty, unitCost: r2((prod.cost * (0.92 + r() * 0.08)) / (imp ? 6.96 : 1)), discount: 0 }); } });
      if (p < 10) [p * 2, p * 2 + 1].forEach((k) => items.push({ kind: 'unit', description: `Llanta usada ${used[k].spec.brand} ${used[k].spec.model} ${used[k].spec.size}`, qty: 1, unitCost: r2(used[k].cost / (imp ? 6.96 : 1)), discount: 0, tire: used[k].spec }));
      const pur: any = await purchases.create({ supplierId: supplier.id, date: atDays(ev.day, 9), type: imp ? 'Importación' : 'Local', currency: imp ? 'USD' : 'BOB', exchangeRate: imp ? 6.96 : 1, docNumber: `${imp ? 'DUI' : 'FAC'}-${between(1000, 9999)}`, warehouseId: wh.id, notes: imp ? 'Importación de mercadería por zona franca.' : '', country: supplier.country,
        extras: imp ? { transport: between(1800, 4200), insurance: between(300, 700), customs: between(900, 1800), tariffs: between(1500, 3800), storage: between(200, 600), other: between(100, 400) } : { transport: between(0, 350) }, items } as any);
      const locOf = (it: any, k: number) => { if (wh.id !== W1.id) return undefined; if (it.kind === 'unit') return locFor('Llanta usada', k); const pr = prods.find((x) => x.id === it.productId); return locFor(pr.category, k); };
      const lines = pur.items.map((it: any, k: number) => ({ itemId: it.id, received: it.qty, damaged: 0, locationId: locOf(it, k) }));
      if (p <= 12) await purchases.receive(pur.id, { lines, note: 'Recepción completa', date: atDays(ev.day, 15) });
      else if (p === 13) await purchases.receive(pur.id, { lines: pur.items.map((it: any, k: number) => ({ itemId: it.id, received: Math.floor(it.qty / 2) - (k === 0 ? 1 : 0), damaged: k === 0 ? 1 : 0, locationId: locOf(it, k) })), note: 'Recepción parcial: una unidad dañada', date: atDays(ev.day, 15) });
      const full: any = await purchases.get(pur.id);
      const tot = r2(full.items.reduce((a: number, i: any) => a + i.qty * i.unitCost - i.discount, 0) * (imp ? 6.96 : 1) + (Object.values(full.extras as Record<string, any>) as any[]).reduce((a: number, b: any) => a + Number(b), 0));
      const frac = p <= 12 ? (p % 3 === 0 ? 1 : p % 3 === 1 ? 0.5 : 0.6) : p === 13 ? 0.3 : 0;
      if (frac > 0) await prisma.run((tx) => payments.registerTx(tx, { refType: 'purchase', refId: pur.id, amount: r2(tot * frac), method: pick(['Transferencia', 'Efectivo', 'Cheque']), date: parseLocal(atDays(ev.day, 16)), notes: frac < 1 ? 'Pago parcial' : 'Pago total' }));
    } else {
      const i = ev.i; const cust = cus[(i * 7 + 3) % cus.length]; const items: any[] = []; const n = between(2, 4);
      const tires = await prisma.usedTire.findMany({ where: { status: 'Disponible', warehouseId: W1.id } });
      const prodsStock = await products.list({}); 
      for (let k = 0; k < n; k++) {
        const pool = tires.filter((t) => !items.some((x) => x.refId === t.id));
        if (r() < 0.38 && usedSold < 6 && pool.length > 3) { const t = pick(pool); usedSold++; items.push({ kind: 'unit', refId: t.id, qty: 1, price: Math.round((Number(t.price) * (0.94 + r() * 0.08)) / 10) * 10, discount: 0 }); }
        else {
          const pool2 = prodsStock.filter((x: any) => x.stockByLocation.filter((l: any) => l.warehouseId === W1.id).reduce((a: number, l: any) => a + l.available, 0) > 3 && !items.some((y) => y.refId === x.id));
          if (!pool2.length) continue; const pr: any = pick(pool2); const avail = pr.stockByLocation.filter((l: any) => l.warehouseId === W1.id).reduce((a: number, l: any) => a + l.available, 0);
          const qty = pr.category === 'Llanta nueva' ? between(2, 3) : pr.cost < 20 ? between(8, 25) : between(1, 4);
          items.push({ kind: 'qty', refId: pr.id, qty: Math.min(qty, avail), price: Math.round(pr.price * (0.95 + r() * 0.06) * 100) / 100, discount: 0 });
        }
      }
      if (!items.length) continue;
      const gross = items.reduce((a, x) => a + x.qty * x.price, 0); const credit = i % 5 === 3; const half = i % 5 === 4; const global = i % 6 === 2 ? Math.round(gross * 0.03) : 0; const total = r2(gross - global);
      const sale: any = await sales.create({ customerId: cust.id, type: credit ? 'Crédito' : cust.type === 'Mayorista' ? 'Mayorista' : 'Contado', warehouseId: W1.id, payMethod: pick(methods), discount: global, notes: '', items, paid: credit ? 0 : half ? r2(total / 2) : total, date: ev.day === 0 ? atDays(0, 9, between(0, 40)) : atDays(ev.day, between(9, 17), between(0, 59)) });
      if (i === 5) await sales.annul(sale.id, 'Error de digitación');
      if (i === 9 || i === 12 || i === 15) { const it = sale.items.find((x: any) => x.kind === 'qty') || sale.items[0]; const ret: any = await sales.createReturn({ saleId: sale.id, itemId: it.id, qty: 1, reason: i === 9 ? 'Medida equivocada' : 'Producto con defecto de fábrica', date: atDays(Math.max(0, ev.day - 2), 11) }); if (i !== 15) await sales.reviewReturn(ret.id, { resolution: i === 9 ? 'Reingresado' : 'Descartado', notes: 'Revisado en almacén' }); }
      const s2: any = await sales.get(sale.id);
      if (credit && ev.day > 60 && s2.status !== 'Anulada') await prisma.run((tx) => payments.registerTx(tx, { refType: 'sale', refId: sale.id, amount: r2((s2.total - s2.returned - s2.paid) * 0.5), method: 'Transferencia', date: parseLocal(atDays(ev.day - 20, 10)), notes: 'Abono parcial' }));
    }
  }
  // Estados especiales y transferencias entre depósitos
  const avail = () => prisma.usedTire.findMany({ where: { status: 'Disponible' }, orderBy: { code: 'asc' } });
  const rev = (await avail())[0]; if (rev) await prisma.usedTire.update({ where: { id: rev.id }, data: { status: 'En revisión', notes: 'Pendiente de inspección de talones.' } });
  const dmg = (await avail()).find((t) => t.overall === 'Malo') || (await avail()).slice(-1)[0]; if (dmg) await prisma.usedTire.update({ where: { id: dmg.id }, data: { status: 'Dañada', published: false, cuts: 'Profundos', notes: 'Corte profundo en lateral; no apta para venta.' } });
  const stock = await inventory.stock({ warehouseId: W1.id });
  for (const row of stock.filter((x: any) => x.kind === 'product' && x.category === 'Llanta nueva' && x.available >= 4).slice(0, 2)) await inventory.transfer({ fromWarehouseId: W1.id, toWarehouseId: W2.id, productId: row.productId, qty: 2, toLocationId: loc(w2, 'A', '1'), notes: 'Reposición del depósito secundario', date: atDays(1, 11) });
  const tireToMove = (await avail())[0]; if (tireToMove) await inventory.transfer({ fromWarehouseId: W1.id, toWarehouseId: W2.id, usedTireId: tireToMove.id, toLocationId: loc(w2, 'B', '1'), notes: 'Exhibición en depósito secundario', date: atDays(1, 12) });
  void W3;

  // Reservas
  const rt = async () => (await avail()).find((t) => t.warehouseId === W1.id);
  const rp = async (k: number) => (await products.list({})).filter((p: any) => p.stockByLocation.filter((l: any) => l.warehouseId === W1.id).reduce((a: number, l: any) => a + l.available, 0) > 8)[k];
  const R = async (cust: number, kind: 'unit' | 'qty', ref: any, qty: number, dayIn: number, dueIn: number, dep: number, notes = '') => ref ? reservations.create({ customerId: cus[cust].id, kind, refId: ref.id, qty, warehouseId: W1.id, due: addDaysStr(ymd(new Date()), dueIn), deposit: dep, notes, date: atDays(dayIn, 11), method: 'Efectivo' }) : undefined;
  await R(0, 'unit', await rt(), 1, 6, 6, 500, 'Retira el viernes');
  const r2_: any = await R(3, 'qty', await rp(0), 3, 4, 10, 800); if (r2_) await reservations.confirm(r2_.id);
  const r3_: any = await R(4, 'unit', await rt(), 1, 3, 9, 600); if (r3_) await reservations.confirm(r3_.id);
  const r4_: any = await R(7, 'qty', await rp(1), 2, 20, -10, 400); if (r4_) await prisma.reservation.update({ where: { id: r4_.id }, data: { due: parseLocal(daysAgo(0)) } }).then(() => reservations.convert(r4_.id, {}));
  const r5_: any = await R(8, 'qty', await rp(2), 2, 12, 2, 0); if (r5_) await reservations.cancel(r5_.id);
  const r6_: any = await R(9, 'unit', await rt(), 1, 10, 5, 300); if (r6_) await reservations.cancel(r6_.id);
  await R(10, 'unit', await rt(), 1, 25, 1, 400, 'Cliente no retiró');
  await R(11, 'qty', await rp(3), 4, 22, 1, 0);
  await R(12, 'qty', await rp(4), 2, 1, 14, 250, 'Pendiente de confirmar');
  await R(13, 'unit', await rt(), 1, 0, 7, 700, 'Contactar para confirmar');
  await prisma.reservation.updateMany({ where: { notes: { in: ['Cliente no retiró', ''] }, status: 'Pendiente', qty: { gte: 1 }, customerId: { in: [cus[10].id, cus[11].id] } }, data: { due: parseLocal(daysAgo(8)) } });
  await reservations.expireOverdue();

  // Gastos
  const cats = ['Transporte', 'Alquiler', 'Servicios básicos', 'Carga y descarga', 'Mantenimiento', 'Administración', 'Otros'];
  const concepts: any = { Transporte: ['Flete de mercadería a Oruro', 'Combustible camioneta'], Alquiler: ['Alquiler de almacén'], 'Servicios básicos': ['Energía eléctrica', 'Agua e internet'], 'Carga y descarga': ['Estibadores descarga contenedor', 'Montacargas'], Mantenimiento: ['Reparación de portón', 'Mantenimiento de compresor'], Administración: ['Papelería y suministros', 'Honorarios contables'], Otros: ['Limpieza', 'Refrigerios personal'] };
  for (let i = 0; i < 15; i++) { const c = cats[i % cats.length]; await finance.createExpense({ concept: pick<string>(concepts[c]), category: c, date: daysAgo(150 - i * 10), amount: c === 'Alquiler' ? 6500 : c === 'Administración' ? between(400, 1800) : between(120, 2200), doc: `REC-${between(100, 999)}` }); }

  // Cotizaciones
  const qp = (await products.list({})).filter((p: any) => p.stock > 6); const qt = (await avail()).filter((t) => t.warehouseId === W1.id);
  const mkq = (c: number, off: number, valid: number, items: any[]) => quotations.create({ customerId: cus[c].id, date: atDays(off, 10), validUntil: addDaysStr(ymd(new Date()), valid), items, discount: 0, notes: 'Entrega inmediata en depósito.' });
  const q1: any = await mkq(1, 5, 10, [{ kind: 'qty', refId: qp[0].id, qty: 4, price: qp[0].price, discount: 0 }]);
  const q2: any = await mkq(2, 4, 9, [{ kind: 'qty', refId: qp[1].id, qty: 2, price: qp[1].price, discount: 100 }, ...(qt[0] ? [{ kind: 'unit', refId: qt[0].id, qty: 1, price: Number(qt[0].price), discount: 0 }] : [])]); await quotations.approve(q2.id);
  const q3: any = await mkq(5, 3, 15, [{ kind: 'qty', refId: qp[2].id, qty: 2, price: qp[2].price, discount: 0 }]); await quotations.approve(q3.id); await quotations.convert(q3.id, { warehouseId: W1.id, payMethod: 'Efectivo', paid: 0 });
  const q4: any = await mkq(6, 8, 7, [{ kind: 'qty', refId: qp[3].id, qty: 1, price: qp[3].price, discount: 0 }]); await quotations.annul(q4.id);
  const q5: any = await quotations.create({ customerName: 'Taller Mecánico El Alto', customerPhone: '71234567', date: atDays(30, 10), validUntil: addDaysStr(ymd(new Date()), -20), items: [{ kind: 'qty', refId: qp[4].id, qty: 3, price: qp[4].price, discount: 0 }], notes: 'Cotización de ejemplo vencida' });
  void q1; void q5;

  // Consultas públicas
  const inq = [['Marcos Villca', '71234567', 'Consulto precio por 4 llantas 12R22.5 para entrega en El Alto.'], ['Transportes Sol', '72345678', '¿Tienen llantas usadas 295/80R22.5 con trilla mayor a 10 mm?'], ['Elena Ticona', '73456789', 'Necesito cámaras 12.00-20, ¿hacen envíos a Oruro?'], ['Raúl Gutiérrez', '74567890', '¿Facturan? Quiero comprar 2 aros 22.5.'], ['Cooperativa 16 de Julio', '75678901', 'Solicito cotización para 8 llantas nuevas.'], ['Daniel Flores', '76789012', '¿Aceptan transferencia QR?']];
  for (const [i, q] of inq.entries()) { const pr = prods[(i * 4) % prods.length]; await prisma.inquiry.create({ data: { date: parseLocal(atDays((inq.length - i) * 2, 10 + i)), name: q[0], phone: q[1], productId: pr.id, productName: pr.name, message: q[2], status: i < 3 ? 'Nueva' : 'Atendida' } }); }

  // Caja: apertura calculada para que el saldo resulte coherente
  const mv = await prisma.cashMovement.findMany({ orderBy: { date: 'asc' } }); let run = 0, min = 0;
  for (const m of mv) { run += m.type === 'Ingreso' ? Number(m.amount) : -Number(m.amount); min = Math.min(min, run); }
  const s1 = await prisma.cashSession.findFirstOrThrow({ orderBy: { number: 'asc' } });
  await prisma.cashSession.update({ where: { id: s1.id }, data: { opening: Math.max(20000, Math.ceil(-min / 1000) * 1000 + 15000), openedAt: parseLocal(atDays(180, 8)), isOpen: true } });
  console.log('Seed completado.');
  await app.close();
}
function parseLocal(s: string) { return s.length <= 10 ? new Date(s + 'T12:00:00') : new Date(s); }
main().catch((e) => { console.error('Error en el seed:', e); process.exit(1); });
