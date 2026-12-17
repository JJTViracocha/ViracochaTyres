// Invocado exclusivamente por auth-postgres.js en un clúster recién inicializado.
const assert = require('node:assert/strict');
const { today, addDays } = require('../dist/common/fmt');

module.exports = async function trade(request,db,userId,customerId) {
  async function call(path,body,status=body?201:200,method) {
    const response = await request(path,body,true,method);
    if (response.status!==status) console.error('Estado inesperado',path,status,response.status);
    assert.equal(response.status,status);
    return response.data;
  }
  const ask = (question,status=200)=>call('assistant/query',{question},status);
  await ask('Proveedores con más compras',403);
  await ask('Elimina las ventas de hoy',400);
  const admin = await db.role.findUnique({where:{code:'ADMIN'}});
  await db.userRole.create({data:{userId,roleId:admin.id}});
  assert((await call('users')).some(u=>u.id===userId));
  assert((await call('roles')).length>=6);
  const empty=await call('dashboard/stats');
  assert.equal(empty.grossProfit,null);
  assert.equal(empty.productsAvailable,0);
  assert.equal(empty.hasSalesMonth,false);
  assert.equal((await call('public/company')).whatsapp,'59177278566');
  assert.match((await ask('Ventas hoy')).title,/Sin ventas/);
  const supplier = await call('suppliers',{name:'Proveedor Andino'});
  const w = await call('warehouses',{name:'Central'});
  const other = await call('warehouses',{name:'Auxiliar'});
  const product = await call('products',{code:'QA-LL',name:'Neumático QA',brand:'Marca QA',
    category:'Llanta nueva',size:'R16',price:100,cost:60,minStock:8,photos:['/logo/viracocha-logo.jpg']});
  const read = ()=>call('products/'+product.id);
  const purchase = {supplierId:supplier.id,warehouseId:w.id,type:'Local',currency:'BOB',exchangeRate:1,
    items:[{kind:'qty',productId:product.id,qty:11,unitCost:60,description:product.name}]};
  await call('purchases',{...purchase,extras:{transport:-1}},400);
  const order = await call('purchases',purchase);
  assert.equal((await read()).stock,0);
  const duplicate = {itemId:order.items[0].id,received:1,damaged:0};
  await call('purchases/'+order.id+'/receive',{lines:[duplicate,duplicate]},400);
  const receive = (received,damaged,status)=>call('purchases/'+order.id+'/receive',
    {lines:[{itemId:order.items[0].id,received,damaged}]},status);
  assert.equal((await receive(5,1)).status,'Parcial');
  await receive(6,0,400);
  assert.equal((await receive(5,0)).status,'Recibida');
  await receive(1,0,400);
  assert.equal((await read()).stock,10);
  await call('transfers',{fromWarehouseId:w.id,toWarehouseId:other.id,productId:product.id,qty:2});
  assert.equal((await read()).stock,10);
  const line={kind:'qty',refId:product.id,qty:2,price:100};
  const sale={customerId,warehouseId:w.id,items:[line]};
  await call('sales',{...sale,items:[{...line,qty:9}]},400);
  const s=await call('sales',{...sale,paid:100});
  assert.equal((await read()).stock,8);
  await call('payments',{refType:'sale',refId:s.id,amount:101,method:'QR'},400);
  await call('payments',{refType:'sale',refId:s.id,amount:100,method:'QR'});
  assert.equal((await call('receipts?saleId='+s.id)).length,2);
  const warranty=(await call('sales/warranties')).find(x=>x.saleId===s.id);
  assert(warranty);
  await call('sales/warranties/'+warranty.id+'/claim',{});
  await call('sales/warranties/'+warranty.id+'/claim',{},400);
  const returned=await call('sales/returns',{saleId:s.id,itemId:s.items[0].id,qty:1,reason:'Prueba de revisión'});
  assert.equal((await read()).stock,8);
  const review='sales/returns/'+returned.id+'/review';
  await call(review,{resolution:'Reingresado'});
  await call(review,{resolution:'Reingresado'},400);
  assert.equal((await read()).stock,9);
  const reservation = await call('reservations',{customerId,warehouseId:w.id,kind:'qty',refId:product.id,
    qty:2,due:addDays(today(),3),deposit:20});
  assert.equal((await read()).reserved,2);
  assert((await ask('¿Qué reservas están por vencer?')).rows.some(row=>row.includes(reservation.number)));
  await call('sales',{...sale,items:[{...line,qty:6}]},400);
  await call('reservations/'+reservation.id+'/confirm',{});
  const converted=await call('reservations/'+reservation.id+'/convert',{});
  assert.equal((await call('sales/'+converted.saleId)).paid,20);
  assert.equal((await read()).reserved,0);
  await call('reservations/'+reservation.id+'/convert',{},400);
  const quote=await call('quotations',{customerId,validUntil:addDays(today(),2),items:[line]});
  assert.equal((await read()).stock,7);
  await call('quotations/'+quote.id+'/approve',{});
  await call('quotations/'+quote.id+'/convert',{warehouseId:w.id});
  await call('quotations/'+quote.id+'/convert',{warehouseId:w.id},409);
  assert.equal((await read()).stock,5);
  const expired = await call('reservations',{customerId,warehouseId:w.id,kind:'qty',refId:product.id,qty:1,due:today()});
  await db.reservation.update({where:{id:expired.id},data:{due:new Date(0)}});
  await call('reservations/'+expired.id+'/confirm',{},400);
  await call('reservations/'+expired.id+'/convert',{},400);
  assert.equal((await call('reservations')).find(r=>r.id===expired.id).status,'Vencida');
  assert.equal((await read()).reserved,0);
  const cash=async()=> (await call('cash')).balance;
  assert.equal(await cash(),120);
  const expense=await call('expenses',{concept:'Transporte QA',amount:20,category:'Otros',date:today()});
  assert.equal(await cash(),100);
  await call('expenses/'+expense.id,undefined,200,'DELETE');
  assert.equal(await cash(),120);
  const stats=await call('dashboard/stats');
  assert.equal(stats.salesMonth,500);
  assert.equal(stats.cashInMonth-stats.cashOutMonth,120);
  const flow=await ask('¿Cuánto ingresó y cuánto salió de caja hoy?');
  assert.match(flow.title,/120/);
  assert.equal(flow.rows.length,2);
  const reports=await call('reports');
  assert.equal(reports.length,17);
  const pdfData = [];
  for(const report of reports) {
    const data=await call('reports/'+report.id);
    pdfData.push(data);
    assert(Array.isArray(data.rows));
    if(report.id==='ventas') assert.equal(data.totals[5],stats.salesMonth);
  }
  if (process.env.QA_PDF === '1') {
    const fs = require('node:fs');
    const file = fs.mkdtempSync('/tmp/vt-reports-')+'/reports.json';
    fs.writeFileSync(file, JSON.stringify(pdfData), {mode:0o600});
    const fd = fs.openSync(file,'r');
    try {
      require('node:child_process').execFileSync(process.execPath,['scripts/report-pdf-test.js'],{stdio:[fd,'inherit','inherit']});
    } finally { fs.closeSync(fd); }
  }
  assert.match((await ask('¿Cuánto vendimos hoy?')).title,/500/);
  assert.match((await ask('¿Cuántas llantas vendimos este mes?')).title,/^5 llantas/);
  assert.match((await ask('¿Qué productos tienen poco stock?')).rows[0],/reponer 3/);
  assert.match((await ask('¿Cuáles son los productos más vendidos?')).rows[0],/QA-LL/);
  assert.match((await ask('¿Qué clientes tienen más compras?')).rows[0],/Cambio QA/);
  assert.match((await ask('¿Qué proveedores registran más compras?')).rows[0],/Proveedor Andino/);
  assert.match((await ask('Productos sin vender en 90 días')).title,/^0 productos/);
  assert.equal((await ask('Rendimiento de ventas')).rows.length,3);
  assert.equal((await ask('Cotizaciones del mes')).rows.length,1);
  await call('sales',{...sale,items:[{...line,discount:201},line]},400);
  const discounted = await call('sales',{...sale,discount:15.01});
  const refund = ()=>call('sales/returns',{saleId:discounted.id,itemId:discounted.items[0].id,qty:1,reason:'Descuento aplicado'});
  assert.equal(Math.round(((await refund()).amount+(await refund()).amount)*100),18499);
  await call('cash/close',{});
  const count = await db.expense.count();
  await call('expenses',{concept:'Caja cerrada',amount:20,category:'Otros',date:today()},400);
  assert.equal(await db.expense.count(),count);
  const tireInput={brand:'QA',model:'Carga',size:'R16',warehouseId:w.id,treadMm:9,purchasePrice:40,price:80};
  for (const status of ['Vendida','Reservada']) await call('used-tires',{...tireInput,status},400);
  await call('used-tires',{...tireInput,photos:['data:image/svg+xml;utf8,invalid']},400);
  // JPEG sintético de 1 px. Se comprueba el recorrido JSON → PostgreSQL → GET.
  const photo='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgICAgMCAgIDAwMDBAYEBAQEBAgGBgUGCQgKCgkICQkKDA8MCgsOCwkJDRENDg8QEBEQCgwSExIQEw8QEBD/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AJ//Z';
  const tire=await call('used-tires',{...tireInput,photos:[photo]});
  assert.equal(tire.status,'Disponible');
  const path='used-tires/'+tire.id;
  assert.deepEqual((await call(path)).photos,[photo]);
  await call(path,{status:'Vendida'},400,'PATCH');
  const updated=await call(path,{photos:[],status:'En revisión'},200,'PATCH');
  assert.deepEqual(updated.photos,[]);
  assert.equal(updated.status,'En revisión');
  assert.deepEqual((await call(path)).photos,[]);
  await call(path,undefined,200,'DELETE');
  assert.equal((await call(path)).active,false);
  await call(path+'/restore',{});
  assert.equal((await call(path)).active,true);
  console.log('OK flujo comercial y asistente local');
};
