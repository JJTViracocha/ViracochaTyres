import { isISO8601 } from 'class-validator';
import { BadRequestException } from '@nestjs/common';
import type { Tx } from '../prisma/prisma.service';

export const n = (d: any): number => (d == null ? 0 : Number(d));
export const r2 = (x: number) => Math.round(x * 100) / 100;
const p2 = (x: number) => String(x).padStart(2, '0');
export const pad = (x: number, l: number) => String(x).padStart(l, '0');
/** 'YYYY-MM-DD' en hora local del servidor */
export const fmtD = (d?: Date | null) => (d ? `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` : '');
/** 'YYYY-MM-DDTHH:mm' en hora local del servidor */
export const fmtDT = (d?: Date | null) => (d ? `${fmtD(d)}T${p2(d.getHours())}:${p2(d.getMinutes())}` : '');
export const parseDT = (s?: string | Date | null): Date => {
  if (!s) return new Date();
  if (s instanceof Date) return s;
  if (!isISO8601(s, { strict: true })) throw new BadRequestException('Fecha no válida');
  const d = s.length <= 10 ? new Date(s + 'T12:00:00') : new Date(s);
  if (isNaN(d.getTime())) throw new BadRequestException('Fecha no válida: ' + s);
  return d;
};
export const addDays = (d: Date, k: number) => { const x = new Date(d); x.setDate(x.getDate() + k); return x; };
export const todayStr = () => fmtD(new Date());

/** Contador atómico por nombre (dentro de la transacción). */
export async function nextNumber(tx: Tx, name: string): Promise<number> {
  const c = await tx.counter.upsert({ where: { name }, create: { name, value: 1 }, update: { value: { increment: 1 } } });
  return c.value;
}
export const fail = (msg: string): never => { throw new BadRequestException(msg); };
