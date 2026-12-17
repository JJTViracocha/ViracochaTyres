import { jsPDF } from 'jspdf';
import * as autoTableMod from 'jspdf-autotable';
import type { ReportResult } from '../services/reports.service';
import type { Quotation, Receipt } from '../types';
import { COMPANY } from './company';
import { bs, fdate, fdt, nowLocal } from './format';

const autoTable: (doc: jsPDF, opts: any) => void = (autoTableMod as any).default?.default ?? (autoTableMod as any).default ?? (autoTableMod as any).autoTable ?? (autoTableMod as any);

async function logoData(): Promise<string | null> {
  try { const b = await (await fetch(COMPANY.logo)).blob(); return await new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result as string); r.readAsDataURL(b); }); } catch { return null; }
}
const fmtCell = (v: string | number) => (typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : v);

export async function exportReportPdf(rep: ReportResult, filtersText: string) {
  const land = rep.columns.length > 6;
  const doc = new jsPDF({ orientation: land ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const logo = await logoData();
  if (logo) doc.addImage(logo, 'JPEG', 12, 8, 26, 26);
  doc.setTextColor(138, 21, 39).setFont('helvetica', 'bold').setFontSize(20).text(COMPANY.name, 42, 17);
  doc.setTextColor(80).setFont('helvetica', 'normal').setFontSize(8.5).text(COMPANY.slogan, 42, 22).text(`${COMPANY.address} · ${COMPANY.phone}`, 42, 26.5);
  doc.setDrawColor(138, 21, 39).setLineWidth(0.8).line(12, 37, W - 12, 37);
  doc.setTextColor(30).setFont('helvetica', 'bold').setFontSize(14).text(rep.title.toUpperCase(), 12, 46);
  doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(90).text(`Fecha de generación: ${fdt(nowLocal())}`, 12, 52).text(`Filtros aplicados: ${filtersText || 'Ninguno'}`, 12, 57);
  autoTable(doc, {
    startY: 62, head: [rep.columns], body: rep.rows.map((r) => r.map(fmtCell)), foot: rep.totals ? [rep.totals.map(fmtCell)] : undefined,
    styles: { fontSize: 8, cellPadding: 1.8 }, headStyles: { fillColor: [138, 21, 39], textColor: 255 }, footStyles: { fillColor: [235, 235, 235], textColor: 20, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 248, 248] }, margin: { left: 12, right: 12 },
    didDrawPage: () => { const H = doc.internal.pageSize.getHeight(); doc.setFontSize(8).setTextColor(120).text(`${COMPANY.name} · Documento generado desde el sistema de gestión`, 12, H - 7).text(`Página ${doc.getNumberOfPages()}`, W - 12, H - 7, { align: 'right' }); },
  });
  doc.save(`${rep.title.replace(/\s+/g, '_')}_${nowLocal().slice(0, 10)}.pdf`);
}

function header(doc: jsPDF, logo: string | null, title: string, number: string, W: number) {
  if (logo) doc.addImage(logo, 'JPEG', 12, 8, 24, 24);
  doc.setTextColor(138, 21, 39).setFont('helvetica', 'bold').setFontSize(18).text(COMPANY.name, 40, 16);
  doc.setTextColor(80).setFont('helvetica', 'normal').setFontSize(8).text(COMPANY.slogan, 40, 21).text(`${COMPANY.address}`, 40, 25.5).text(`Tel. ${COMPANY.phone} · ${COMPANY.email}`, 40, 30);
  doc.setTextColor(30).setFont('helvetica', 'bold').setFontSize(13).text(title, W - 12, 15, { align: 'right' });
  doc.setTextColor(138, 21, 39).setFontSize(12).text(number, W - 12, 21, { align: 'right' });
  doc.setDrawColor(138, 21, 39).setLineWidth(0.8).line(12, 35, W - 12, 35);
}
export async function exportReceiptPdf(r: Receipt) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5', orientation: 'landscape' });
  const W = doc.internal.pageSize.getWidth(); const logo = await logoData();
  header(doc, logo, 'RECIBO', r.number, W);
  const rows: [string, string][] = [['Fecha y hora', fdt(r.date)], [r.kind === 'Pago' ? 'Proveedor' : 'Cliente', r.partyName + (r.partyDoc ? ` (NIT/Doc. ${r.partyDoc})` : '')], ['Concepto', r.concept], ['Operación relacionada', `${r.refType} ${r.refNumber}`], ['Forma de pago', r.method], ['Importe', bs(r.amount)], ['Saldo anterior', bs(r.balanceBefore)], ['Saldo restante', bs(r.balanceAfter)]];
  autoTable(doc, { startY: 40, body: rows, theme: 'plain', styles: { fontSize: 9.5, cellPadding: 1.6 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 48, textColor: [90, 90, 90] } }, margin: { left: 12, right: 12 } });
  const y = (doc as any).lastAutoTable.finalY + 6;
  if (r.notes) doc.setFontSize(9).setTextColor(90).text(`Observaciones: ${r.notes}`, 12, y);
  const H = doc.internal.pageSize.getHeight();
  doc.setDrawColor(120).setLineWidth(0.3).line(20, H - 20, 80, H - 20).line(W - 80, H - 20, W - 20, H - 20);
  doc.setFontSize(8).setTextColor(100).text('Firma de quien recibe', 50, H - 16, { align: 'center' }).text(`Registrado por: ${r.issuedBy}`, W - 50, H - 16, { align: 'center' });
  doc.setFontSize(7).text('Documento interno sin validez fiscal.', W / 2, H - 8, { align: 'center' });
  doc.save(`${r.number}.pdf`);
}
export async function exportQuotationPdf(q: Quotation) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(); const logo = await logoData();
  header(doc, logo, 'COTIZACIÓN', q.number, W);
  doc.setTextColor(30).setFont('helvetica', 'normal').setFontSize(9.5);
  doc.text(`Fecha: ${fdate(q.date)}`, 12, 43).text(`Válida hasta: ${fdate(q.validUntil)}`, 12, 48.5);
  doc.setFont('helvetica', 'bold').text('Cliente', 110, 43).setFont('helvetica', 'normal').text([q.customerName, q.customerNit ? `NIT/Doc.: ${q.customerNit}` : '', q.customerPhone ? `Tel.: ${q.customerPhone}` : '', q.customerEmail].filter(Boolean), 110, 48.5);
  const sub = q.items.reduce((a, i) => a + i.qty * i.price - i.discount, 0);
  autoTable(doc, { startY: 70, head: [['Código', 'Descripción', 'Cant.', 'P. unit.', 'Desc.', 'Subtotal']], body: q.items.map((i) => [i.code, i.description, String(i.qty), bs(i.price), bs(i.discount), bs(i.qty * i.price - i.discount)]),
    styles: { fontSize: 8.5, cellPadding: 1.8 }, headStyles: { fillColor: [138, 21, 39], textColor: 255 }, columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } }, margin: { left: 12, right: 12 },
    foot: [['', '', '', '', 'Subtotal', bs(sub)], ['', '', '', '', 'Descuento', bs(q.discount)], ['', '', '', '', 'TOTAL', bs(q.total)]], footStyles: { fillColor: [240, 240, 240], textColor: 20, fontStyle: 'bold', halign: 'right' } });
  let y = (doc as any).lastAutoTable.finalY + 8;
  doc.setFont('helvetica', 'bold').setFontSize(9).setTextColor(30);
  if (q.notes) { doc.text('Observaciones', 12, y); doc.setFont('helvetica', 'normal').setTextColor(80).text(doc.splitTextToSize(q.notes, W - 24), 12, y + 5); y += 5 + 5 * doc.splitTextToSize(q.notes, W - 24).length + 3; }
  doc.setFont('helvetica', 'bold').setTextColor(30).text('Condiciones comerciales', 12, y); doc.setFont('helvetica', 'normal').setTextColor(80).text(doc.splitTextToSize(q.conditions || '', W - 24), 12, y + 5);
  doc.setFontSize(7.5).setTextColor(120).text(`${COMPANY.name} · ${COMPANY.phone} · WhatsApp ${COMPANY.whatsappLabel}`, W / 2, doc.internal.pageSize.getHeight() - 8, { align: 'center' });
  doc.save(`${q.number}.pdf`);
}
