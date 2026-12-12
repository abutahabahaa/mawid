import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { EMAIL_SENDER, EmailSender } from '../integrations/email/email-sender.interface';
import { PreferencesService } from '../preferences/preferences.service';
import { NotificationsService } from './notifications.service';
import { Notification } from './schemas/notification.schema';

describe('NotificationsService', () => {
  const email: jest.Mocked<EmailSender> = { send: jest.fn().mockResolvedValue({ status: 'sent' }) };
  const model = { create: jest.fn((d) => Promise.resolve(d)) };
  const prefs = { notificationSettings: jest.fn() };
  let service: NotificationsService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        NotificationsService,
        { provide: EMAIL_SENDER, useValue: email },
        { provide: getModelToken(Notification.name), useValue: model },
        { provide: PreferencesService, useValue: prefs },
      ],
    }).compile();
    service = moduleRef.get(NotificationsService);
  });

  const input = {
    userId: 1, email: 'a@b.com', key: 'appointment.confirmed' as const,
    params: { date: '2026-12-08 16:15', service: 'Teeth Cleaning' },
  };

  it('stores both languages and e-mails the user in Arabic by default', async () => {
    prefs.notificationSettings.mockResolvedValue({ language: 'ar', emailNotifications: true });
    const saved: any = await service.notify(input);
    expect(saved).toMatchObject({ userId: 1, emailStatus: 'sent', type: 'appointment.confirmed', title: 'تم تأكيد موعدك' });
    expect(saved.translations.en.title).toBe('Appointment confirmed');
    expect(saved.translations.ar.message).toContain('2026-12-08 16:15');
    const mail = email.send.mock.calls[0][0];
    expect(mail.to).toBe('a@b.com');
    expect(mail.html).toContain('dir="rtl"');
  });

  it('uses English when the user chose English', async () => {
    prefs.notificationSettings.mockResolvedValue({ language: 'en', emailNotifications: true });
    const saved: any = await service.notify(input);
    expect(saved.title).toBe('Appointment confirmed');
    expect(email.send.mock.calls[0][0].html).toContain('dir="ltr"');
  });

  it('respects the user preference to disable e-mails', async () => {
    prefs.notificationSettings.mockResolvedValue({ language: 'ar', emailNotifications: false });
    const saved = await service.notify(input);
    expect(email.send).not.toHaveBeenCalled();
    expect(saved).toMatchObject({ emailStatus: 'skipped' });
  });

  it('escapes user-provided text in the e-mail HTML', async () => {
    prefs.notificationSettings.mockResolvedValue({ language: 'en', emailNotifications: true });
    await service.notify({ ...input, key: 'appointment.cancelled', params: { ...input.params, reason: '<script>x</script>' } });
    expect(email.send.mock.calls[0][0].html).not.toContain('<script>');
  });
});
