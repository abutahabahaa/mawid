import { existsSync } from 'fs';
import { join } from 'path';
import PDFDocument from 'pdfkit';
import { toZonedHm, toZonedYmd } from '../../common/utils/timezone';
import { Invoice } from './invoice.entity';

const FONT_DIR = join(process.cwd(), 'assets', 'fonts');
const REGULAR = join(FONT_DIR, 'DejaVuSans.ttf');
const BOLD = join(FONT_DIR, 'DejaVuSans-Bold.ttf');

const ARABIC = /[؀-ۿ]/;
const STATUS_AR: Record<string, string> = { unpaid: 'غير مدفوعة', paid: 'مدفوعة', void: 'ملغاة' };

export function drawRight(doc: PDFKit.PDFDocument, text: string, right: number, y: number) {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.some((w) => ARABIC.test(w))) {
    doc.text(text, right - doc.widthOfString(text), y, { lineBreak: false });
    return;
  }
  const runs: { text: string; ar: boolean }[] = [];
  for (const w of words) {
    const ar = ARABIC.test(w);
    const last = runs[runs.length - 1];
    if (!ar && last && !last.ar) last.text += ` ${w}`;
    else runs.push({ text: w, ar });
  }
  const space = doc.widthOfString(' ');
  let x = right;
  for (const r of runs) {
    const width = doc.widthOfString(r.text);
    x -= width;
    doc.text(r.text, x, y, { lineBreak: false });
    x -= space;
  }
}

export function buildInvoicePdf(inv: Invoice, timezone: string): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A5', margin: 36 });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  const hasFonts = existsSync(REGULAR) && existsSync(BOLD);
  doc.registerFont('regular', hasFonts ? REGULAR : 'Helvetica');
  doc.registerFont('bold', hasFonts ? BOLD : 'Helvetica-Bold');

  const L = doc.page.margins.left;
  const R = doc.page.width - doc.page.margins.right;
  const VALUE_RIGHT = R - 130;
  const money = (v: number) => `${v.toFixed(2)} ${inv.currency}`;
  let y = 40;

  doc.font('bold').fontSize(22).fillColor('#2563eb');
  drawRight(doc, 'موعد', R, y);
  doc.font('regular').fontSize(10).fillColor('#6b7280').text('Mawid · Appointment Invoice', L, y + 8, { lineBreak: false });
  y += 34;
  doc.font('bold').fontSize(14).fillColor('#111827');
  drawRight(doc, 'فاتورة', R, y);
  doc.font('regular').fontSize(11).text(inv.number, L, y + 2, { lineBreak: false });
  y += 22;
  doc.moveTo(L, y).lineTo(R, y).strokeColor('#e5e7eb').stroke();
  y += 12;

  const row = (label: string, value: string, opts: { bold?: boolean; size?: number; color?: string } = {}) => {
    doc.font('regular').fontSize(opts.size ?? 10).fillColor('#6b7280');
    drawRight(doc, label, R, y);
    doc.font(opts.bold ? 'bold' : 'regular').fillColor(opts.color ?? '#111827');
    drawRight(doc, value, VALUE_RIGHT, y);
    y += (opts.size ?? 10) + 9;
  };

  const a = inv.appointment;
  row('تاريخ الإصدار', toZonedYmd(inv.issuedAt, timezone));
  row('الحالة', STATUS_AR[inv.status] ?? inv.status, { bold: true, color: inv.status === 'paid' ? '#15803d' : '#b45309' });
  row('المراجع', inv.client.fullName);
  row('البريد', inv.client.email);
  row('مقدم الخدمة', a.provider.fullName);
  row('الخدمة', a.service.name);
  row('الموعد', `${toZonedYmd(a.startAt, timezone)} ${toZonedHm(a.startAt, timezone)}`);

  y += 6;
  doc.moveTo(L, y).lineTo(R, y).strokeColor('#e5e7eb').stroke();
  y += 12;

  row('الإجمالي', money(inv.total), { bold: true, size: 14, color: '#2563eb' });

  doc.font('regular').fontSize(8).fillColor('#9ca3af');
  drawRight(doc, 'فاتورة صادرة إلكترونياً من نظام موعد لإدارة المواعيد', R, doc.page.height - 50);
  doc.end();
  return done;
}
