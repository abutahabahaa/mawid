import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { buildPage } from '../../common/utils/paginate';
import { EMAIL_SENDER } from '../integrations/email/email-sender.interface';
import type { EmailSender } from '../integrations/email/email-sender.interface';
import { PreferencesService } from '../preferences/preferences.service';
import { NotificationKey, renderNotification, TemplateParams } from './notification-templates';
import { Notification, NotificationDocument } from './schemas/notification.schema';

export interface NotifyInput {
  userId: number;
  email: string;
  key: NotificationKey;
  params: TemplateParams;
  meta?: Record<string, unknown>;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name) private readonly model: Model<NotificationDocument>,
    // we use the EmailSender interface, not a real class
    @Inject(EMAIL_SENDER) private readonly emailSender: EmailSender,
    private readonly preferences: PreferencesService,
  ) {}

  async notify(input: NotifyInput) {
    const translations = renderNotification(input.key, input.params);
    const { language, emailNotifications } = await this.preferences.notificationSettings(input.userId);
    const text = translations[language];

    let emailStatus = 'skipped';
    if (emailNotifications) {
      const result = await this.emailSender.send({
        to: input.email,
        subject: `${language === 'ar' ? 'موعد' : 'Mawid'} — ${text.title}`,
        html: emailTemplate(text.title, text.message, language),
      });
      emailStatus = result.status;
    }
    return this.model.create({
      userId: input.userId,
      type: input.key,
      title: text.title,
      message: text.message,
      translations,
      meta: input.meta,
      emailStatus,
    });
  }

  async findMine(userId: number, page = 1, limit = 10, unreadOnly = false) {
    const filter: Record<string, unknown> = { userId };
    if (unreadOnly) filter.read = false;
    const [items, total, unread] = await Promise.all([
      this.model.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      this.model.countDocuments(filter),
      this.model.countDocuments({ userId, read: false }),
    ]);
    const result = buildPage(items, total, page, limit);
    return { ...result, meta: { ...result.meta, unread } };
  }

  async markRead(userId: number, id: string) {
    const doc = await this.model.findOneAndUpdate({ _id: id, userId }, { read: true }, { new: true }).lean();
    if (!doc) throw new NotFoundException('Notification not found');
    return doc;
  }

  async markAllRead(userId: number) {
    const res = await this.model.updateMany({ userId, read: false }, { read: true });
    return { updated: res.modifiedCount };
  }
}

function emailTemplate(title: string, message: string, lang: 'ar' | 'en') {
  const rtl = lang === 'ar';
  const footer = rtl ? 'هذه رسالة تلقائية من نظام موعد لإدارة المواعيد.' : 'This is an automated message from Mawid appointment system.';
  return `<div dir="${rtl ? 'rtl' : 'ltr'}" style="font-family:Tahoma,Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #e5e7eb;border-radius:12px;padding:24px;text-align:${rtl ? 'right' : 'left'}">
    <h2 style="color:#2563eb;margin-top:0">${rtl ? 'موعد | Mawid' : 'Mawid | موعد'}</h2>
    <h3>${escapeHtml(title)}</h3><p style="font-size:15px;line-height:1.7">${escapeHtml(message)}</p>
    <p style="color:#6b7280;font-size:12px">${footer}</p></div>`;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
