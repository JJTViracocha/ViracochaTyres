import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../../prisma/prisma.service';
import { bs } from '../../common/fmt';
import { n, r2 } from '../../common/util';

type Answer = { title: string; detail: string; rows: string[] };

export function interpret(input: string) {
  const q = input.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/\b(elimina\w*|borra\w*|actualiza\w*|crea\w*|registra(?:r|me)?|modifica\w*|anula\w*|insert|drop|select|update|delete)\b/.test(q))
    throw new BadRequestException('Solo puedo consultar datos del negocio.');
  if (/caja|egres/.test(q)) return 'cash';
  if (/reserva/.test(q)) return 'due';
  if (/sin (vender|ventas|rotacion)|inmoviliz|estancad/.test(q)) return 'stale';
  if (/stock|existenci|inventario|reponer|agotad/.test(q)) return 'stock';
  if (/proveedor/.test(q)) return 'suppliers';
  if (/cliente/.test(q)) return 'clients';
  if (/cotiza/.test(q)) return 'quotes';
  if (/mas vendid|ranking|top |mayor salida/.test(q)) return 'top';
  if (/rendimiento|compar|evolucion|tendencia|crecimient/.test(q)) return 'trend';
  if (/vent[aá]|vend|factur|ingres/.test(q)) return /llanta|neumatic/.test(q) ? 'tires' : 'sales';
  throw new BadRequestException('Pruebe con ventas, productos más vendidos, stock bajo, cotizaciones, clientes o proveedores.');
}

function windowFor(input: string) {
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/La_Paz' }).format(new Date());
  const [y,m,d] = day.split('-').map(Number);
  const date = (month: number, num: number) => new Date(Date.UTC(y,month-1,num,4));
  const last = /mes (pasado|anterior)/i.test(input);
  const days = Number(input.match(/(\d+)\s*d[ií]as/i)?.[1] ?? 0);
  if (days > 365) throw new BadRequestException('Consulte hasta 365 días.');
  if (/\b(19|20)\d{2}\b|\b(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|semana|año)\b/i.test(input))
    throw new BadRequestException('Indique hoy, ayer, este mes, mes anterior o últimos N días.');
  const count = /\bhoy\b/i.test(input) ? 1 : days;
  const yesterday = /\bayer\b/i.test(input);
  const lt = last ? date(m,1) : date(m,yesterday ? d : d+1);
  const gte = last ? date(m-1,1) : yesterday ? date(m,d-1) : count ? date(m,d-count+1) : date(m,1);
  const label = (value: Date) => value.toLocaleDateString('es-BO',{ timeZone:'America/La_Paz' });
  return { gte, lt, period: label(gte) + ' – ' + label(new Date(lt.getTime()-1)) };
}

@Injectable()
export class AssistantService {
  constructor(private db: PrismaService) {}

  async ask(question: string, user: AuthUser): Promise<Answer> {
    const intent = interpret(question);
    const check = (...permissions: string[]) => {
      if (!user.roles.includes('SUPERADMIN') && !permissions.every(p => user.permissions.includes(p)))
        throw new ForbiddenException('Su perfil no permite consultar esos datos.');
    };
    const { gte, lt, period } = windowFor(question);
    const where = { status: { not:'Anulada' }, date:{ gte, lt } };
    const limit = Math.min(10, Math.max(1, Number(question.match(/(?:top|los|las)\s+(\d+)/i)?.[1] || 5)));

    if (intent === 'cash') {
      check('finance.read');
      const groups = await this.db.cashMovement.groupBy({by:['type'],where:{date:{gte,lt}},_sum:{amount:true}});
      const sum = (type:string) => Number(groups.find(x=>x.type===type)?._sum.amount ?? 0);
      const income = sum('Ingreso'), expenses = sum('Egreso');
      return {title:groups.length ? bs(r2(income-expenses))+' de flujo neto' : 'Sin movimientos de caja',
        detail:period+' · No incluye saldo de apertura',
        rows:groups.length ? ['Ingresos · '+bs(income),'Egresos · '+bs(expenses)] : []};
    }
    if (intent === 'due') {
      check('reservations.read');
      const start = windowFor('hoy').gte;
      const days = /hoy/i.test(question) ? 1 : Number(question.match(/(\d+)\s*d[ií]as/i)?.[1] ?? 7);
      if (days < 1 || days > 30) throw new BadRequestException('Indique entre uno y treinta días para reservas.');
      const end = new Date(start.getTime()+days*86400000);
      const pending = {status:{in:['Pendiente','Confirmada']},due:{gte:start,lt:end}};
      const records = await this.db.reservation.findMany({where:pending,orderBy:{due:'asc'},take:limit,
        select:{number:true,due:true,description:true,qty:true}});
      return {title:records.length ? 'Reservas próximas a vencer' : 'Sin reservas próximas a vencer',
        detail:`Próximos ${days} días incluyendo hoy · Hasta ${limit} resultados`,
        rows:records.map(r=>r.number+' · '+r.due.toLocaleDateString('es-BO',{timeZone:'America/La_Paz'})+' · '+r.qty+' × '+r.description)};
    }
    if (intent === 'stock' || intent === 'stale') {
      check('inventory.read');
      const days = Number(question.match(/(\d+)\s*d[ií]as/i)?.[1]) || 90;
      const since = new Date(lt.getTime() - days * 86400000);
      const stale = intent === 'stale';
      if (stale) check('sales.read');
      const sold = new Set(stale ? (await this.db.saleItem.findMany({
        where:{ sale:{status:{not:'Anulada'},date:{gte:since,lt}},productId:{not:null} },
        select:{productId:true,qty:true,returned:true},
      })).filter(i=>i.qty>i.returned).map(i=>i.productId) : []);
      const catalog = await this.db.product.findMany({
        where:{ active:true, ...(stale ? {createdAt:{lte:since}} : {}) },
        select:{id:true,name:true,code:true,minStock:true,stock:{select:{available:true}}},
      });
      const items = catalog.map(p=>({...p,qty:p.stock.reduce((sum,s)=>sum+s.available,0)}))
        .filter(p=>stale ? p.qty>0 && !sold.has(p.id) : p.qty<=p.minStock)
        .sort((a,b)=>stale ? b.qty-a.qty : a.qty-b.qty || b.minStock-a.minStock);
      return {
        title: stale ? `${items.length} productos sin ventas netas en ${days} días` : `${items.length} productos en el mínimo o por debajo`,
        detail: stale ? 'Revise estos saldos antes de comprar más. Solo productos con antigüedad suficiente.' :
          'Disponible actual en todos los depósitos, sin reservas. La reposición sugerida cubre el mínimo configurado.',
        rows: items.slice(0,limit).map(p=>`${p.code} · ${p.name} — ${p.qty} disponibles` +
          (stale ? '' : p.minStock>p.qty ? ` · reponer ${p.minStock-p.qty}` : ' · revisar mínimo')),
      };
    }
    if (intent === 'quotes') {
      check('quotations.read');
      const stats = await this.db.quotation.groupBy({by:['status'],where:{date:{gte,lt}},_count:{_all:true}});
      return {title:'Cotizaciones por estado',detail:period+' · Por fecha de emisión',rows:stats.map(s=>s.status+' · '+s._count._all)};
    }
    if (intent === 'suppliers' || intent === 'clients') {
      const supplier = intent === 'suppliers';
      const totals = new Map<string,{name:string;count:number}>();
      const add = (id:string,name:string) => totals.set(id,{name,count:(totals.get(id)?.count || 0)+1});
      if (supplier) {
        check('purchases.read','suppliers.read');
        const data = await this.db.purchase.findMany({where,select:{supplierId:true,supplier:{select:{name:true}}}});
        for (const x of data) add(x.supplierId,x.supplier.name);
      } else {
        check('sales.read','customers.read');
        const data = await this.db.sale.findMany({where,select:{customerId:true,customer:{select:{name:true}}}});
        for (const x of data) add(x.customerId,x.customer.name);
      }
      return {title:supplier?'Proveedores con más compras registradas':'Clientes con más compras',
        detail:period+' · Por número de operaciones, sin anuladas',
        rows:[...totals.values()].sort((a,b)=>b.count-a.count).slice(0,limit).map(x=>x.name+' · '+x.count)};
    }
    check('sales.read');
    if (intent === 'top' || intent === 'tires') {
      const items = await this.db.saleItem.findMany({where:{sale:where},select:{
        productId:true,kind:true,code:true,description:true,qty:true,returned:true,
      }});
      if (intent === 'tires') {
        check('products.read');
        const tires = new Set((await this.db.product.findMany({where:{category:{name:{contains:'llanta',mode:'insensitive'}}},select:{id:true}})).map(p=>p.id));
        const sum = (unit:boolean) => items.reduce((s,i)=>s+((unit ? i.kind==='unit' : i.productId && tires.has(i.productId)) ? i.qty-i.returned : 0),0);
        const used = sum(true), standard = sum(false);
        return {title:`${used+standard} llantas vendidas`,detail:period+' · Descontando devoluciones',rows:[`De catálogo · ${standard}`,`Usadas individuales · ${used}`]};
      }
      const top = new Map<string,{description:string;qty:number}>();
      for (const i of items) top.set(i.code,{description:i.description,qty:(top.get(i.code)?.qty || 0)+i.qty-i.returned});
      return {title:'Productos más vendidos',detail:period+' · Unidades netas por código',
        rows:[...top].filter(([,x])=>x.qty>0).sort((a,b)=>b[1].qty-a[1].qty).slice(0,limit).map(([code,x])=>`${code} · ${x.description} — ${x.qty}`)};
    }
    const aggregate = async (start:Date,end:Date) => {
      const result = await this.db.sale.aggregate({where:{...where,date:{gte:start,lt:end}},_sum:{total:true,returned:true},_count:true});
      return {value:r2(n(result._sum.total)-n(result._sum.returned)), count:result._count};
    };
    const current = await aggregate(gte,lt);
    const rows = [`${current.count} ventas sin anulaciones`];
    if (intent === 'trend') {
      const previous = await aggregate(new Date(2*gte.getTime()-lt.getTime()),gte);
      rows.push('Período anterior de igual duración · '+bs(previous.value));
      rows.push(previous.value ? 'Variación · '+r2(100*(current.value-previous.value)/previous.value)+' %' : 'Sin base anterior para calcular un porcentaje.');
    }
    return {title:current.count ? bs(current.value)+' en ventas netas' : 'Sin ventas en el período',detail:period+' · Según fecha de venta, descontando devoluciones',rows};
  }
}
