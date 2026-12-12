import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { toZonedHm, toZonedYmd } from '../../common/utils/timezone';
import { NotificationsService } from '../notifications/notifications.service';
import { Appointment } from './appointment.entity';

@Injectable()
export class RemindersService {
  private readonly logger = new Logger(RemindersService.name);

  constructor(
    private readonly ds: DataSource,
    @InjectRepository(Appointment) private readonly repo: Repository<Appointment>,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService,
  ) {}

  // runs automatically every 30 minutes
  @Cron(CronExpression.EVERY_30_MINUTES, { name: 'appointment-reminders' })
  async scheduledRun() {
    if (process.env.REMINDERS_ENABLED === 'false') return;
    await this.sendDueReminders();
  }

  async sendDueReminders(): Promise<{ sent: number; appointmentIds: number[] }> {
    const claimed: { id: number }[] = await this.ds.query(
      `UPDATE appointments a SET "reminderSentAt" = NOW()
       WHERE a.status IN ('pending', 'confirmed')
         AND a."reminderSentAt" IS NULL
         AND a."startAt" > NOW()
         AND a."startAt" <= NOW() + INTERVAL '24 hours'
         AND a."createdAt" < a."startAt" - INTERVAL '24 hours'
       RETURNING a.id`,
    ).then((r: any) => (Array.isArray(r[0]) ? r[0] : r));

    if (claimed.length === 0) return { sent: 0, appointmentIds: [] };

    const tz = this.config.get<string>('business.timezone')!;
    const list = await this.repo.find({ where: { id: In(claimed.map((c) => c.id)) }, relations: { client: true, provider: true, service: true } });
    for (const a of list) {
      try {
        await this.notifications.notify({
          userId: a.client.id,
          email: a.client.email,
          key: 'appointment.reminder',
          params: { service: a.service.name, provider: a.provider.fullName, date: `${toZonedYmd(a.startAt, tz)} ${toZonedHm(a.startAt, tz)}` },
          meta: { appointmentId: a.id },
        });
      } catch (err) {
        this.logger.warn(`Reminder for appointment ${a.id} failed: ${(err as Error).message}`);
      }
    }
    this.logger.log(`Sent ${list.length} appointment reminder(s)`);
    return { sent: list.length, appointmentIds: list.map((a) => a.id) };
  }
}
