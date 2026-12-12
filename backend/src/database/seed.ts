import { INestApplicationContext, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { AppModule } from '../app.module';
import { AppointmentStatus as S } from '../common/enums/appointment-status.enum';
import { Role } from '../common/enums/role.enum';
import { toZonedYmd, zonedTimeToUtc } from '../common/utils/timezone';
import { Appointment } from '../modules/appointments/appointment.entity';
import { ServiceItem } from '../modules/catalog/service-item.entity';
import { InvoicesService } from '../modules/invoices/invoices.service';
import { Availability } from '../modules/schedules/availability.entity';
import { User } from '../modules/users/user.entity';

const PASSWORD = 'Password123';
const TZ = process.env.CLINIC_TIMEZONE ?? 'Asia/Hebron';

export async function seedDatabase(app: INestApplicationContext, options: { reset?: boolean } = {}) {
  const ds = app.get(DataSource);
  const invoices = app.get(InvoicesService);
  const log = new Logger('Seed');

  if (options.reset) {
    await ds.query('TRUNCATE invoices, appointments, availabilities, provider_services, services, users RESTART IDENTITY CASCADE');
    const mongo = app.get<Connection>(getConnectionToken());
    for (const name of ['audit_logs', 'notifications', 'user_preferences']) {
      await mongo.collection(name).deleteMany({});
    }
    log.warn('All existing data was deleted (reset).');
  }

  const users = ds.getRepository(User);
  if (await users.exists({ where: { email: 'admin@mawid.ps' } })) {
    log.warn('Database already seeded — nothing to do.');
    return;
  }
  const hash = await bcrypt.hash(PASSWORD, 10);

  const services = await ds.getRepository(ServiceItem).save([
    { name: 'استشارة عامة', category: 'طب عام', durationMinutes: 20, price: 50, description: 'كشف أولي وتشخيص' },
    { name: 'زيارة متابعة', category: 'طب عام', durationMinutes: 15, price: 30, description: 'مراجعة العلاج السابق' },
    { name: 'تنظيف الأسنان', category: 'أسنان', durationMinutes: 30, price: 80, description: 'إزالة الجير وتلميع' },
    { name: 'حشوة أسنان', category: 'أسنان', durationMinutes: 45, price: 150, description: 'حشوة تجميلية' },
    { name: 'جلسة علاج طبيعي', category: 'علاج طبيعي', durationMinutes: 60, price: 120, description: 'جلسة تأهيل' },
    { name: 'تقييم آلام الظهر', category: 'علاج طبيعي', durationMinutes: 30, price: 70 },
    { name: 'خطة تغذية', category: 'تغذية', durationMinutes: 40, price: 90, description: 'نظام غذائي شخصي' },
    { name: 'قياس ضغط الدم', category: 'طب عام', durationMinutes: 10, price: 15 },
  ].map((s) => ds.getRepository(ServiceItem).create(s)));
  const svc = (name: string) => services.find((s) => s.name === name)!;

  await users.save(users.create({ fullName: 'مدير النظام', email: 'admin@mawid.ps', role: Role.ADMIN, passwordHash: hash, phone: '0599000000' }));
  const providers = await users.save([
    users.create({ fullName: 'سارة المصري', email: 'sara@mawid.ps', role: Role.PROVIDER, specialty: 'طبيبة عامة', passwordHash: hash, phone: '0599111111',
      services: [svc('استشارة عامة'), svc('زيارة متابعة'), svc('قياس ضغط الدم'), svc('خطة تغذية')] }),
    users.create({ fullName: 'عمر حداد', email: 'omar@mawid.ps', role: Role.PROVIDER, specialty: 'طبيب أسنان', passwordHash: hash, phone: '0599222222',
      services: [svc('تنظيف الأسنان'), svc('حشوة أسنان'), svc('زيارة متابعة')] }),
    users.create({ fullName: 'لينا خليل', email: 'lina@mawid.ps', role: Role.PROVIDER, specialty: 'أخصائية علاج طبيعي', passwordHash: hash, phone: '0599333333',
      services: [svc('جلسة علاج طبيعي'), svc('تقييم آلام الظهر')] }),
  ]);
  const clients = await users.save([
    ['أحمد صالح', 'ahmad@example.com'], ['منى ناصر', 'mona@example.com'], ['يوسف عودة', 'yousef@example.com'],
    ['رنا شاهين', 'rana@example.com'], ['خالد عابد', 'khaled@example.com'],
  ].map(([fullName, email], i) => users.create({ fullName, email, role: Role.CLIENT, passwordHash: hash, phone: `059944444${i}` })));

  const av = ds.getRepository(Availability);
  for (const p of providers) {
    for (const day of [6, 0, 1, 2, 3, 4]) {
      await av.save([
        av.create({ provider: p, dayOfWeek: day, startTime: '09:00', endTime: '13:00' }),
        av.create({ provider: p, dayOfWeek: day, startTime: '14:00', endTime: '17:00' }),
      ]);
    }
  }

  const apptRepo = ds.getRepository(Appointment);
  const hours = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00'];
  let seed = 7;
  const rand = (n: number) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * n); };
  const completedIds: number[] = [];

  for (let offset = -75; offset <= 14; offset++) {
    const date = toZonedYmd(new Date(Date.now() + offset * 864e5), TZ);
    if (new Date(date + 'T12:00:00Z').getUTCDay() === 5) continue; // Friday
    const used = new Set<string>();
    for (let k = 0; k < (offset < 0 ? 2 : 1); k++) {
      const provider = providers[rand(providers.length)];
      const time = hours[rand(hours.length)];
      if (used.has(provider.id + time)) continue;
      used.add(provider.id + time);
      const service = provider.services[rand(provider.services.length)];
      const startAt = zonedTimeToUtc(date, time, TZ);
      if (offset === 0 && startAt.getTime() < Date.now()) continue;
      let status: S;
      if (offset < 0) { const r = rand(10); status = r < 7 ? S.COMPLETED : r < 9 ? S.CANCELLED : S.NO_SHOW; }
      else status = rand(2) ? S.CONFIRMED : S.PENDING;
      const saved = await apptRepo.save(apptRepo.create({
        client: clients[rand(clients.length)], provider, service, startAt,
        endAt: new Date(startAt.getTime() + service.durationMinutes * 60000), status,
        cancelReason: status === S.CANCELLED ? 'Client request' : null,
      }));
      if (status === S.COMPLETED) completedIds.push(saved.id);
    }
  }

  let paid = 0;
  for (const id of completedIds) {
    const inv = await invoices.generateForAppointment(id);
    if (rand(10) < 7) { await invoices.setStatus(inv.id, 'paid' as any); paid++; }
    await ds.query(
      `UPDATE invoices i SET "issuedAt" = a."endAt", "paidAt" = CASE WHEN i."paidAt" IS NULL THEN NULL ELSE a."endAt" END
       FROM appointments a WHERE a.id = i."appointmentId" AND i.id = $1`, [inv.id]);
  }

  log.log(`Seed complete: ${services.length} services, ${providers.length} providers, ${clients.length} clients, ${completedIds.length} invoices (${paid} paid).`);
  log.log(`Login with admin@mawid.ps / sara@mawid.ps / ahmad@example.com — password: ${PASSWORD}`);
}

if (require.main === module) {
  NestFactory.createApplicationContext(AppModule, { logger: ['log', 'error', 'warn'] })
    .then(async (app) => { await seedDatabase(app, { reset: process.argv.includes('--reset') }); await app.close(); })
    .catch((e) => { console.error(e); process.exit(1); });
}
