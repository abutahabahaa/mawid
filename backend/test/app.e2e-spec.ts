import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { DataSource, Repository } from 'typeorm';
import { AppModule } from '../src/app.module';
import { AppointmentStatus } from '../src/common/enums/appointment-status.enum';
import { Role } from '../src/common/enums/role.enum';
import { toZonedYmd } from '../src/common/utils/timezone';
import { MongoDatabaseModule } from '../src/database/mongo-database.module';
import { Appointment } from '../src/modules/appointments/appointment.entity';
import { EMAIL_SENDER } from '../src/modules/integrations/email/email-sender.interface';
import { CALENDAR_PROVIDER } from '../src/modules/integrations/calendar/calendar-provider.interface';
import { UsersService } from '../src/modules/users/users.service';
import { setupApp } from '../src/setup-app';
import { FakeMongoModule } from './fake-mongo.module';

process.env.DATABASE_URL ??= 'postgres://postgres:postgres@localhost:5432/mawid_test';
process.env.MONGO_URI ??= 'mongodb://fake';
process.env.JWT_SECRET ??= 'test-secret';
process.env.DB_SYNC = 'true';
process.env.REMINDERS_ENABLED = 'false';
process.env.THROTTLE_DISABLED = 'true'; // many logins in a few seconds

describe('Mawid API (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const emailSender = { send: jest.fn().mockResolvedValue({ status: 'sent' }) };
  const futureDate = toZonedYmd(new Date(Date.now() + 7 * 864e5), 'Asia/Hebron');
  const eidDate = toZonedYmd(new Date(Date.now() + 8 * 864e5), 'Asia/Hebron');
  const calendar = {
    getHijriDay: jest.fn(async (date: string) => (date === eidDate
      ? { day: 1, month: 10, monthAr: 'شوال', monthEn: 'Shawwal', year: 1448, holidays: ['Eid-ul-Fitr'] }
      : { day: 5, month: 6, monthAr: 'جمادى الآخرة', monthEn: 'Jumada al-Akhirah', year: 1448, holidays: [] })),
  };
  const tokens: Record<string, string> = {};
  const ids: Record<string, number> = {};
  const auth = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideModule(MongoDatabaseModule).useModule(FakeMongoModule)
      .overrideProvider(EMAIL_SENDER).useValue(emailSender)
      .overrideProvider(CALENDAR_PROVIDER).useValue(calendar)
      .compile();
    app = setupApp(moduleRef.createNestApplication());
    await app.init();
    await app.get(DataSource).query('TRUNCATE users, services, appointments, invoices, availabilities, provider_services, password_resets RESTART IDENTITY CASCADE');
    await app.get(UsersService).create({ fullName: 'Admin User', email: 'admin@test.ps', password: 'Password123', role: Role.ADMIN });
    http = request(app.getHttpServer());
  });

  afterAll(async () => app.close());

  it('GET /api/health is public and reports both databases', async () => {
    const res = await http.get('/api/health').expect(200);
    expect(res.body).toMatchObject({ success: true, data: { sql: 'up', nosql: 'up' } });
  });

  it('rejects protected routes without a token (401)', async () => {
    const res = await http.get('/api/appointments').expect(401);
    expect(res.body.success).toBe(false);
  });

  it('validates registration input on the server (400 with field errors)', async () => {
    const res = await http.post('/api/auth/register').send({ fullName: 'A', email: 'bad', password: '123' }).expect(400);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('registers a client and logs in the admin', async () => {
    const reg = await http.post('/api/auth/register')
      .send({ fullName: 'Client One', email: 'client@test.ps', password: 'Password123', phone: '0591234567' }).expect(201);
    expect(reg.body.data.user.role).toBe('client');
    expect(reg.body.data.user.passwordHash).toBeUndefined();
    tokens.client = reg.body.data.accessToken;
    ids.client = reg.body.data.user.id;

    await http.post('/api/auth/login').send({ email: 'admin@test.ps', password: 'wrong' }).expect(401);
    const login = await http.post('/api/auth/login').send({ email: 'admin@test.ps', password: 'Password123' }).expect(200);
    tokens.admin = login.body.data.accessToken;
  });

  it('admin quick-adds a client with a temporary password (welcome e-mail sent)', async () => {
    emailSender.send.mockClear();
    const res = await http.post('/api/users/clients').set(auth('admin'))
      .send({ fullName: 'Walk-in Patient', email: 'walkin@test.ps', phone: '0599999999' }).expect(201);
    expect(res.body.data.user).toMatchObject({ role: 'client', email: 'walkin@test.ps' });
    expect(res.body.data.tempPassword).toMatch(/^Mw\d{6}[0-9a-f]{4}$/);
    expect(res.body.data.emailStatus).toBe('sent');
    expect(emailSender.send).toHaveBeenCalledWith(expect.objectContaining({ to: 'walkin@test.ps' }));
    const login = await http.post('/api/auth/login').send({ email: 'walkin@test.ps', password: res.body.data.tempPassword }).expect(200);
    expect(login.body.data.user.mustChangePassword).toBe(true);
    tokens.walkin = login.body.data.accessToken;
    tokens.walkinTemp = res.body.data.tempPassword;

    await http.post('/api/users/clients').set(auth('admin')).send({ fullName: 'Again', email: 'walkin@test.ps' }).expect(409);
    await http.post('/api/users/clients').set(auth('client')).send({ fullName: 'Nope', email: 'x@test.ps' }).expect(403);
    await http.post('/api/users/clients').set(auth('admin')).send({ fullName: 'Ab', email: 'bad' }).expect(400);
  });

  it('a temporary password must be changed before the account can use the API', async () => {
    const blocked = await http.get('/api/appointments').set(auth('walkin')).expect(403);
    expect(blocked.body.message).toMatch(/PASSWORD_CHANGE_REQUIRED/);
    const me = await http.get('/api/auth/me').set(auth('walkin')).expect(200);
    expect(me.body.data.mustChangePassword).toBe(true);

    await http.patch('/api/users/me/password').set(auth('walkin'))
      .send({ currentPassword: tokens.walkinTemp, newPassword: 'NewPass123' }).expect(200);
    await http.get('/api/appointments').set(auth('walkin')).expect(200);
    await http.post('/api/auth/login').send({ email: 'walkin@test.ps', password: tokens.walkinTemp }).expect(401);
  });

  it('forgot / reset password: one-time e-mailed link, no account enumeration', async () => {
    emailSender.send.mockClear();
    const known = await http.post('/api/auth/forgot-password').send({ email: 'client@test.ps' }).expect(200);
    const unknown = await http.post('/api/auth/forgot-password').send({ email: 'nobody@test.ps' }).expect(200);
    expect(unknown.body.data).toEqual(known.body.data);
    expect(emailSender.send).toHaveBeenCalledTimes(1);

    const token = /token=([a-f0-9]{64})/.exec(emailSender.send.mock.calls[0][0].html)![1];
    await http.post('/api/auth/reset-password').send({ token, newPassword: 'short' }).expect(400);
    await http.post('/api/auth/reset-password').send({ token, newPassword: 'Changed123' }).expect(200);
    await http.post('/api/auth/reset-password').send({ token, newPassword: 'Again12345' }).expect(400); // used once
    await http.post('/api/auth/login').send({ email: 'client@test.ps', password: 'Password123' }).expect(401);
    await http.post('/api/auth/login').send({ email: 'client@test.ps', password: 'Changed123' }).expect(200);
  });

  it('enforces roles on the server: a client cannot list users (403)', async () => {
    await http.get('/api/users').set(auth('client')).expect(403);
    await http.get('/api/users').set(auth('admin')).expect(200);
  });

  it('admin creates services, then lists them with search, sort and pagination', async () => {
    for (const [name, duration, price] of [['Teeth Cleaning', 30, 100], ['Consultation', 20, 50], ['Filling', 45, 150]] as const) {
      const r = await http.post('/api/services').set(auth('admin')).send({ name, category: 'Dental', durationMinutes: duration, price }).expect(201);
      ids[name] = r.body.data.id;
    }
    await http.post('/api/services').set(auth('admin')).send({ name: 'Consultation', durationMinutes: 20, price: 50 }).expect(409);
    await http.post('/api/services').set(auth('client')).send({ name: 'X', durationMinutes: 20, price: 5 }).expect(403);

    const page = await http.get('/api/services?limit=2&page=1&sortBy=price&sortOrder=ASC').set(auth('client')).expect(200);
    expect(page.body.data.map((s: any) => s.name)).toEqual(['Consultation', 'Teeth Cleaning']);
    expect(page.body.meta).toMatchObject({ total: 3, totalPages: 2, page: 1 });

    const search = await http.get('/api/services?search=fill').set(auth('client')).expect(200);
    expect(search.body.data).toHaveLength(1);
  });

  it('bulk-imports services from CSV with a dry-run preview first', async () => {
    const csv = 'name,category,durationMinutes,price\nX-Ray,Imaging,15,60\nBad Row,Imaging,2,10\nFilling,Dental,45,150\n';
    const dry = await http.post('/api/services/bulk-import').set(auth('admin')).attach('file', Buffer.from(csv), 'services.csv').expect(201);
    expect(dry.body.data).toMatchObject({ dryRun: true, valid: 1, duplicateRows: [4] });
    expect(dry.body.data.invalid[0].row).toBe(3);
    const real = await http.post('/api/services/bulk-import?dryRun=false').set(auth('admin')).attach('file', Buffer.from(csv), 'services.csv').expect(201);
    expect(real.body.data.created).toBe(1);
  });

  it('admin creates a provider who sets weekly working hours', async () => {
    const p = await http.post('/api/users').set(auth('admin')).send({
      fullName: 'Dr Provider', email: 'provider@test.ps', password: 'Password123', role: 'provider',
      specialty: 'Dentist', serviceIds: [ids['Teeth Cleaning'], ids['Consultation']],
    }).expect(201);
    ids.provider = p.body.data.id;
    tokens.provider = (await http.post('/api/auth/login').send({ email: 'provider@test.ps', password: 'Password123' })).body.data.accessToken;

    const slots = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ dayOfWeek: d, startTime: '09:00', endTime: '12:00' }));
    await http.put(`/api/schedules/provider/${ids.provider}`).set(auth('provider')).send({ slots: [{ dayOfWeek: 1, startTime: '12:00', endTime: '09:00' }] }).expect(400);
    const res = await http.put(`/api/schedules/provider/${ids.provider}`).set(auth('provider')).send({ slots }).expect(200);
    expect(res.body.data).toHaveLength(7);
  });

  it('a provider chooses which services they offer (but cannot create services)', async () => {
    const res = await http.put('/api/users/me/services').set(auth('provider'))
      .send({ serviceIds: [ids['Teeth Cleaning'], ids['Consultation'], ids['Filling']] }).expect(200);
    expect(res.body.data).toHaveLength(3);
    const me = await http.get('/api/auth/me').set(auth('provider')).expect(200);
    expect(me.body.data.services.map((s: any) => s.name).sort()).toEqual(['Consultation', 'Filling', 'Teeth Cleaning']);

    await http.put('/api/users/me/services').set(auth('provider')).send({ serviceIds: [99999] }).expect(400);
    await http.put('/api/users/me/services').set(auth('client')).send({ serviceIds: [] }).expect(403);
    await http.post('/api/services').set(auth('provider')).send({ name: 'Mine', durationMinutes: 20, price: 5 }).expect(403);

    // back to the original two services for the next tests
    await http.put('/api/users/me/services').set(auth('provider')).send({ serviceIds: [ids['Teeth Cleaning'], ids['Consultation']] }).expect(200);
  });

  it('computes available slots and books an appointment; double booking is rejected', async () => {
    const slots = await http.get(`/api/appointments/slots?providerId=${ids.provider}&serviceId=${ids['Teeth Cleaning']}&date=${futureDate}`)
      .set(auth('client')).expect(200);
    expect(slots.body.data.slots.length).toBe(11);
    const start = slots.body.data.slots[0].start;

    await http.post('/api/appointments').set(auth('client'))
      .send({ providerId: ids.provider, serviceId: ids['Filling'], startAt: start }).expect(400); // provider does not offer it

    const booked = await http.post('/api/appointments').set(auth('client'))
      .send({ providerId: ids.provider, serviceId: ids['Teeth Cleaning'], startAt: start, notes: 'first visit' }).expect(201);
    expect(booked.body.data.status).toBe('pending');
    ids.appt = booked.body.data.id;
    expect(emailSender.send).toHaveBeenCalled();

    const again = await http.post('/api/appointments').set(auth('client'))
      .send({ providerId: ids.provider, serviceId: ids['Teeth Cleaning'], startAt: start }).expect(400);
    expect(again.body.message).toMatch(/already has an appointment/);

    const after = await http.get(`/api/appointments/slots?providerId=${ids.provider}&serviceId=${ids['Teeth Cleaning']}&date=${futureDate}`).set(auth('client'));
    expect(after.body.data.slots.length).toBe(9);
  });

  it('provider confirms; client cannot confirm; invalid transitions are refused', async () => {
    await http.patch(`/api/appointments/${ids.appt}/status`).set(auth('client')).send({ status: 'confirmed' }).expect(403);
    const res = await http.patch(`/api/appointments/${ids.appt}/status`).set(auth('provider')).send({ status: 'confirmed' }).expect(200);
    expect(res.body.data.status).toBe('confirmed');
    await http.patch(`/api/appointments/${ids.appt}/status`).set(auth('provider')).send({ status: 'completed' }).expect(400); // future
  });

  it('no slots and no booking on Eid days (Hijri calendar from the external API)', async () => {
    const res = await http.get(`/api/appointments/slots?providerId=${ids.provider}&serviceId=${ids['Teeth Cleaning']}&date=${eidDate}`)
      .set(auth('client')).expect(200);
    expect(res.body.data).toMatchObject({ closed: 'eid_fitr', slots: [] });
    expect(res.body.data.hijri.monthEn).toBe('Shawwal');

    const normal = await http.get(`/api/appointments/slots?providerId=${ids.provider}&serviceId=${ids['Teeth Cleaning']}&date=${futureDate}`).set(auth('client'));
    expect(normal.body.data.closed).toBeNull();

    const start = new Date(`${eidDate}T08:00:00Z`).toISOString(); // 10:00 in Gaza
    const booking = await http.post('/api/appointments').set(auth('client'))
      .send({ providerId: ids.provider, serviceId: ids['Teeth Cleaning'], startAt: start }).expect(400);
    expect(booking.body.message).toMatch(/closed/);

    const hijri = await http.get(`/api/integrations/hijri?date=${eidDate}`).set(auth('client')).expect(200);
    expect(hijri.body.data.holidays).toContain('Eid-ul-Fitr');
  });

  it('completing a past appointment issues an invoice with the service price', async () => {
    const repo = app.get<Repository<Appointment>>(getRepositoryToken(Appointment));
    const start = new Date(Date.now() - 2 * 3600e3);
    const past = await repo.save(repo.create({
      client: { id: ids.client }, provider: { id: ids.provider }, service: { id: ids['Teeth Cleaning'] },
      startAt: start, endAt: new Date(start.getTime() + 30 * 60e3), status: AppointmentStatus.CONFIRMED,
    }));
    const res = await http.patch(`/api/appointments/${past.id}/status`).set(auth('provider')).send({ status: 'completed' }).expect(200);
    const inv = res.body.data.invoice;
    expect(inv).toMatchObject({ total: 100, currency: 'ILS', status: 'unpaid' });
    expect(inv.number).toMatch(/^INV-\d{4}-\d{6}$/);

    const pdf = await http.get(`/api/invoices/${inv.id}/pdf`).set(auth('client')).expect(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    await http.patch(`/api/invoices/${inv.id}/pay`).set(auth('client')).expect(403);
    const paid = await http.patch(`/api/invoices/${inv.id}/pay`).set(auth('admin')).expect(200);
    expect(paid.body.data.status).toBe('paid');
  });

  it('bulk-cancels appointments and reports skipped ones', async () => {
    const res = await http.post('/api/appointments/bulk-cancel').set(auth('provider'))
      .send({ ids: [ids.appt, 9999], reason: 'Doctor is sick' }).expect(201);
    expect(res.body.data.cancelled).toEqual([ids.appt]);
    expect(res.body.data.skipped).toEqual([{ id: 9999, reason: 'not found' }]);
  });

  it('lists appointments scoped to the user, with filters', async () => {
    const mine = await http.get('/api/appointments?status=cancelled').set(auth('client')).expect(200);
    expect(mine.body.data).toHaveLength(1);
    expect(mine.body.data[0].cancelReason).toBe('Doctor is sick');
  });

  it('scheduled job sends a 24-hour reminder exactly once', async () => {
    const repo = app.get<Repository<Appointment>>(getRepositoryToken(Appointment));
    const start = new Date(Date.now() + 20 * 3600e3);
    const appt = await repo.save(repo.create({
      client: { id: ids.client }, provider: { id: ids.provider }, service: { id: ids['Consultation'] },
      startAt: start, endAt: new Date(start.getTime() + 20 * 60e3), status: AppointmentStatus.CONFIRMED,
    }));
    await app.get(DataSource).query(`UPDATE appointments SET "createdAt" = NOW() - INTERVAL '3 days' WHERE id = $1`, [appt.id]);

    await http.post('/api/appointments/reminders/run').set(auth('client')).expect(403);
    const first = await http.post('/api/appointments/reminders/run').set(auth('admin')).expect(201);
    expect(first.body.data.appointmentIds).toEqual([appt.id]);
    const second = await http.post('/api/appointments/reminders/run').set(auth('admin')).expect(201);
    expect(second.body.data.sent).toBe(0);

    const notes = await http.get('/api/notifications').set(auth('client')).expect(200);
    expect(notes.body.data[0].type).toBe('appointment.reminder');
    expect(notes.body.data[0].translations.ar.title).toBe('تذكير بموعدك غداً');
  });

  it('stores preferences and notifications in the NoSQL database', async () => {
    const def = await http.get('/api/preferences/me').set(auth('client')).expect(200);
    expect(def.body.data).toMatchObject({ theme: 'light', language: 'ar', fontSize: 'md' });
    const upd = await http.put('/api/preferences/me').set(auth('client')).send({ theme: 'dark', fontSize: 'lg', language: 'en' }).expect(200);
    expect(upd.body.data).toMatchObject({ theme: 'dark', fontSize: 'lg', language: 'en' });
    await http.put('/api/preferences/me').set(auth('client')).send({ theme: 'pink' }).expect(400);
    // a partial update must keep the other saved preferences
    const partial = await http.put('/api/preferences/me').set(auth('client')).send({ itemsPerPage: 20 }).expect(200);
    expect(partial.body.data).toMatchObject({ theme: 'dark', language: 'en', fontSize: 'lg', itemsPerPage: 20 });

    const notes = await http.get('/api/notifications').set(auth('client')).expect(200);
    expect(notes.body.meta.total).toBeGreaterThanOrEqual(3);
    const first = notes.body.data[notes.body.data.length - 1];
    expect(first.title).toBe('تم استلام حجزك');
    expect(first.translations.en.title).toBe('Appointment booked');
    expect(notes.body.meta.unread).toBe(notes.body.meta.total);
    const unread = await http.get('/api/notifications?unread=true&limit=1').set(auth('client')).expect(200);
    expect(unread.body.data).toHaveLength(1);
    await http.patch('/api/notifications/read-all').set(auth('client')).expect(200);
    const after = await http.get('/api/notifications?unread=true').set(auth('client')).expect(200);
    expect(after.body.meta.total).toBe(0);
  });

  it('dashboard summary and audit log', async () => {
    const dash = await http.get('/api/dashboard/summary').set(auth('admin')).expect(200);
    expect(dash.body.data.statusCounts).toMatchObject({ completed: 1, cancelled: 1 });
    expect(dash.body.data.totals.clients).toBe(2);

    const csv = await http.get('/api/dashboard/export/appointments.csv').set(auth('admin')).expect(200);
    expect(csv.text).toContain('id,date,time,status');

    const audit = await http.get('/api/audit-logs?limit=50').set(auth('admin')).expect(200);
    const actions = audit.body.data.map((a: any) => a.action);
    expect(actions).toEqual(expect.arrayContaining(['appointment.create', 'service.create', 'appointment.bulk-cancel']));
    await http.get('/api/audit-logs').set(auth('provider')).expect(403);
  });

  it('rate-limits login attempts (brute-force protection)', async () => {
    process.env.THROTTLE_DISABLED = 'false';
    const codes: number[] = [];
    for (let i = 0; i < 7; i++) {
      codes.push((await http.post('/api/auth/login').send({ email: 'admin@test.ps', password: 'wrong-password' })).status);
    }
    process.env.THROTTLE_DISABLED = 'true';
    expect(codes.slice(0, 5).every((c) => c === 401)).toBe(true);
    expect(codes).toContain(429);
  });
});
