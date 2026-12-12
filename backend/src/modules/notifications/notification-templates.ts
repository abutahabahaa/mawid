export type Lang = 'ar' | 'en';

export interface TemplateParams {
  service?: string;
  provider?: string;
  client?: string;
  date?: string;
  reason?: string;
  invoiceNumber?: string;
  total?: string;
}

export interface LocalizedText { title: string; message: string }
type Template = Record<Lang, (p: TemplateParams) => LocalizedText>;

const reasonAr = (r?: string) => (r ? ` السبب: ${r}` : '');
const ltr = (s?: string) => `\u2066${s ?? ''}\u2069`;
const reasonEn = (r?: string) => (r ? ` Reason: ${r}` : '');

export const NOTIFICATION_TEMPLATES = {
  'appointment.booked': {
    ar: (p) => ({ title: 'تم استلام حجزك', message: `تم استلام حجزك لخدمة "${p.service}" مع ${p.provider} بتاريخ ${ltr(p.date)}، وهو بانتظار التأكيد.` }),
    en: (p) => ({ title: 'Appointment booked', message: `Your appointment for "${p.service}" with ${p.provider} on ${p.date} was received and is pending confirmation.` }),
  },
  'appointment.new-booking': {
    ar: (p) => ({ title: 'حجز جديد', message: `حجز جديد من ${p.client} لخدمة "${p.service}" بتاريخ ${ltr(p.date)}.` }),
    en: (p) => ({ title: 'New booking', message: `New booking: ${p.client} — "${p.service}" on ${p.date}.` }),
  },
  'appointment.confirmed': {
    ar: (p) => ({ title: 'تم تأكيد موعدك', message: `تم تأكيد موعدك بتاريخ ${ltr(p.date)}.` }),
    en: (p) => ({ title: 'Appointment confirmed', message: `Your appointment on ${p.date} has been confirmed.` }),
  },
  'appointment.cancelled': {
    ar: (p) => ({ title: 'تم إلغاء الموعد', message: `تم إلغاء موعدك${p.service ? ` لخدمة "${p.service}"` : ''} بتاريخ ${ltr(p.date)}.${reasonAr(p.reason)}` }),
    en: (p) => ({ title: 'Appointment cancelled', message: `Your appointment${p.service ? ` for "${p.service}"` : ''} on ${p.date} was cancelled.${reasonEn(p.reason)}` }),
  },
  'appointment.cancelled-by-client': {
    ar: (p) => ({ title: 'ألغى المراجع موعده', message: `قام ${p.client} بإلغاء موعده بتاريخ ${ltr(p.date)}.${reasonAr(p.reason)}` }),
    en: (p) => ({ title: 'Appointment cancelled', message: `${p.client} cancelled the appointment on ${p.date}.${reasonEn(p.reason)}` }),
  },
  'appointment.completed': {
    ar: (p) => ({ title: 'شكراً لزيارتك', message: `شكراً لزيارتك. تم إصدار الفاتورة رقم ${ltr(p.invoiceNumber)} بمبلغ ${ltr(p.total)}.` }),
    en: (p) => ({ title: 'Thank you for your visit', message: `Thank you for your visit. Invoice ${p.invoiceNumber} (${p.total}) has been issued.` }),
  },
  'appointment.no_show': {
    ar: (p) => ({ title: 'لم تحضر موعدك', message: `تم تسجيل عدم حضورك للموعد بتاريخ ${ltr(p.date)}.` }),
    en: (p) => ({ title: 'Missed appointment', message: `You were marked as not attending the appointment on ${p.date}.` }),
  },
  'appointment.reminder': {
    ar: (p) => ({ title: 'تذكير بموعدك غداً', message: `نذكّرك بموعدك لخدمة "${p.service}" مع ${p.provider} بتاريخ ${ltr(p.date)}. إذا لم تستطع الحضور يرجى إلغاء الموعد من التطبيق.` }),
    en: (p) => ({ title: 'Appointment reminder', message: `Reminder: your appointment for "${p.service}" with ${p.provider} is on ${p.date}. If you cannot attend, please cancel it in the app.` }),
  },
  'appointment.rescheduled': {
    ar: (p) => ({ title: 'تم تغيير موعدك', message: `تم نقل موعدك إلى ${ltr(p.date)}.` }),
    en: (p) => ({ title: 'Appointment rescheduled', message: `Your appointment was moved to ${p.date}.` }),
  },
  'appointment.rescheduled-provider': {
    ar: (p) => ({ title: 'تم تغيير موعد', message: `تم نقل موعد ${p.client} إلى ${ltr(p.date)}.` }),
    en: (p) => ({ title: 'Appointment rescheduled', message: `Appointment of ${p.client} was moved to ${p.date}.` }),
  },
} satisfies Record<string, Template>;

export type NotificationKey = keyof typeof NOTIFICATION_TEMPLATES;

export function renderNotification(key: NotificationKey, params: TemplateParams): Record<Lang, LocalizedText> {
  const t: Template = NOTIFICATION_TEMPLATES[key];
  return { ar: t.ar(params), en: t.en(params) };
}
