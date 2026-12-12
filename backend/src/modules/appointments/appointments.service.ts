import {
  BadRequestException, ForbiddenException, Inject, Injectable, Logger, NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, In, Not, Repository } from 'typeorm';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { AppointmentStatus as S } from '../../common/enums/appointment-status.enum';
import { Role } from '../../common/enums/role.enum';
import { parseAndValidateCsv } from '../../common/utils/csv-import';
import { buildPage, normalizeOrder, safeSort } from '../../common/utils/paginate';
import { dayOfWeek, toZonedHm, toZonedYmd, zonedTimeToUtc } from '../../common/utils/timezone';
import { ServiceItem } from '../catalog/service-item.entity';
import { InvoicesService } from '../invoices/invoices.service';
import type { NotificationKey, TemplateParams } from '../notifications/notification-templates';
import { NotificationsService } from '../notifications/notifications.service';
import { Availability } from '../schedules/availability.entity';
import { User } from '../users/user.entity';
import { Appointment } from './appointment.entity';
import { CALENDAR_PROVIDER } from '../integrations/calendar/calendar-provider.interface';
import type { CalendarProvider } from '../integrations/calendar/calendar-provider.interface';
import { getClosedReason } from './domain/holidays';
import { BusyInterval, checkSlot, computeAvailableSlots } from './domain/slot-calculator';
import {
  AppointmentsQueryDto, CreateAppointmentDto, ImportAppointmentRowDto,
} from './dto/appointment.dto';

const TRANSITIONS: Record<S, S[]> = {
  [S.PENDING]: [S.CONFIRMED, S.CANCELLED],
  [S.CONFIRMED]: [S.COMPLETED, S.NO_SHOW, S.CANCELLED],
  [S.COMPLETED]: [],
  [S.CANCELLED]: [],
  [S.NO_SHOW]: [],
};
const ACTIVE = [S.PENDING, S.CONFIRMED];
const CLIENT_CANCEL_HOURS = 2;

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    @InjectRepository(Appointment) private readonly repo: Repository<Appointment>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(ServiceItem) private readonly services: Repository<ServiceItem>,
    @InjectRepository(Availability) private readonly availability: Repository<Availability>,
    private readonly invoices: InvoicesService,
    private readonly notifications: NotificationsService,
    private readonly dataSource: DataSource,
    private readonly config: ConfigService,
    @Inject(CALENDAR_PROVIDER) private readonly calendar: CalendarProvider,
  ) {}

  private get tz() { return this.config.get<string>('business.timezone')!; }

  async findAll(q: AppointmentsQueryDto, user: AuthUser) {
    const qb = this.repo.createQueryBuilder('a')
      .leftJoinAndSelect('a.client', 'c')
      .leftJoinAndSelect('a.provider', 'p')
      .leftJoinAndSelect('a.service', 's')
      .leftJoinAndSelect('a.invoice', 'i');

    if (user.role === Role.CLIENT) qb.andWhere('c.id = :me', { me: user.id });
    else if (user.role === Role.PROVIDER) qb.andWhere('p.id = :me', { me: user.id });
    else {
      if (q.providerId) qb.andWhere('p.id = :pid', { pid: q.providerId });
      if (q.clientId) qb.andWhere('c.id = :cid', { cid: q.clientId });
    }
    if (q.status) qb.andWhere('a.status = :st', { st: q.status });
    if (q.serviceId) qb.andWhere('s.id = :sid', { sid: q.serviceId });
    if (q.dateFrom) qb.andWhere('a.startAt >= :df', { df: zonedTimeToUtc(q.dateFrom, '00:00', this.tz) });
    if (q.dateTo) qb.andWhere('a.startAt < :dt', { dt: new Date(zonedTimeToUtc(q.dateTo, '00:00', this.tz).getTime() + 864e5) });
    if (q.search) {
      qb.andWhere('(c.fullName ILIKE :q OR p.fullName ILIKE :q OR s.name ILIKE :q OR a.notes ILIKE :q)', { q: `%${q.search}%` });
    }
    const sort = safeSort(q.sortBy, ['startAt', 'createdAt', 'status'], 'startAt');
    qb.orderBy(`a.${sort}`, normalizeOrder(q.sortOrder)).skip((q.page - 1) * q.limit).take(q.limit);
    const [items, total] = await qb.getManyAndCount();
    return buildPage(items, total, q.page, q.limit);
  }

  async findOne(id: number, user: AuthUser) {
    const appt = await this.repo.findOne({
      where: { id }, relations: { client: true, provider: true, service: true, invoice: true },
    });
    if (!appt) throw new NotFoundException(`Appointment #${id} not found`);
    this.assertCanAccess(appt, user);
    return appt;
  }

  private assertCanAccess(appt: Appointment, user: AuthUser) {
    const ok = user.role === Role.ADMIN
      || (user.role === Role.CLIENT && appt.client.id === user.id)
      || (user.role === Role.PROVIDER && appt.provider.id === user.id);
    if (!ok) throw new ForbiddenException('You cannot access this appointment');
  }

  private async loadProviderAndService(providerId: number, serviceId: number, m?: EntityManager) {
    const users = m ? m.getRepository(User) : this.users;
    const provider = await users.findOne({
      where: { id: providerId, role: Role.PROVIDER, isActive: true }, relations: { services: true },
    });
    if (!provider) throw new NotFoundException(`Provider #${providerId} not found`);
    const service = await (m ? m.getRepository(ServiceItem) : this.services).findOne({ where: { id: serviceId, isActive: true } });
    if (!service) throw new NotFoundException(`Service #${serviceId} not found or inactive`);
    if (!provider.services.some((s) => s.id === serviceId)) {
      throw new BadRequestException(`${provider.fullName} does not offer "${service.name}"`);
    }
    return { provider, service };
  }

  private async busyOnDay(providerId: number, ymd: string, excludeId?: number, m?: EntityManager): Promise<BusyInterval[]> {
    const from = zonedTimeToUtc(ymd, '00:00', this.tz);
    const to = new Date(from.getTime() + 864e5);
    const qb = (m ? m.getRepository(Appointment) : this.repo).createQueryBuilder('a')
      .select(['a.id', 'a.startAt', 'a.endAt'])
      .where('a.providerId = :p', { p: providerId })
      .andWhere('a.status IN (:...st)', { st: ACTIVE })
      .andWhere('a.startAt < :to AND a.endAt > :from', { from, to });
    if (excludeId) qb.andWhere('a.id <> :ex', { ex: excludeId });
    return qb.getMany();
  }

  private windowsOnDay(providerId: number, ymd: string, m?: EntityManager) {
    return (m ? m.getRepository(Availability) : this.availability).find({
      where: { provider: { id: providerId }, dayOfWeek: dayOfWeek(ymd) },
    });
  }

  async getSlots(providerId: number, serviceId: number, date: string) {
    const { service } = await this.loadProviderAndService(providerId, serviceId);
    const [windows, busy, hijri] = await Promise.all([
      this.windowsOnDay(providerId, date),
      this.busyOnDay(providerId, date),
      this.calendar.getHijriDay(date),
    ]);
    const closed = getClosedReason(hijri);
    const slots = closed ? [] : computeAvailableSlots({
      date, timezone: this.tz, windows, busy, durationMinutes: service.durationMinutes, now: new Date(),
    });
    return {
      date, timezone: this.tz, durationMinutes: service.durationMinutes, hijri, closed,
      workingHours: windows.map((w) => `${w.startTime}-${w.endTime}`),
      slots: slots.map((s) => ({ start: s.start.toISOString(), end: s.end.toISOString(), label: toZonedHm(s.start, this.tz) })),
    };
  }

  private async assertBookable(m: EntityManager, providerId: number, start: Date, duration: number, excludeId?: number) {
    // lock the provider row so two people can't book the same time
    await m.getRepository(User).createQueryBuilder('u').setLock('pessimistic_write').where('u.id = :id', { id: providerId }).getOne();
    const ymd = toZonedYmd(start, this.tz);
    const [windows, busy] = await Promise.all([this.windowsOnDay(providerId, ymd, m), this.busyOnDay(providerId, ymd, excludeId, m)]);
    const problem = checkSlot(start, duration, ymd, this.tz, windows, busy, new Date());
    if (problem) throw new BadRequestException(problem);
  }

  private async assertNotHoliday(date: string) {
    const closed = getClosedReason(await this.calendar.getHijriDay(date));
    if (closed) throw new BadRequestException(`The clinic is closed on this day (${closed === 'eid_fitr' ? 'Eid al-Fitr' : 'Eid al-Adha'})`);
  }

  async create(dto: CreateAppointmentDto, user: AuthUser) {
    let clientId = user.id;
    if (dto.clientId && dto.clientId !== user.id) {
      if (user.role !== Role.ADMIN) throw new ForbiddenException('Only administrators can book for another client');
      clientId = dto.clientId;
    }
    if (user.role === Role.PROVIDER && !dto.clientId) throw new BadRequestException('Providers cannot book for themselves');
    await this.assertNotHoliday(toZonedYmd(new Date(dto.startAt), this.tz));

    const saved = await this.dataSource.transaction(async (m) => {
      const client = await m.getRepository(User).findOne({ where: { id: clientId, role: Role.CLIENT, isActive: true } });
      if (!client) throw new NotFoundException(`Client #${clientId} not found`);
      const { service } = await this.loadProviderAndService(dto.providerId, dto.serviceId, m);
      const start = new Date(dto.startAt);
      await this.assertBookable(m, dto.providerId, start, service.durationMinutes);
      return m.getRepository(Appointment).save(m.create(Appointment, {
        client: { id: clientId }, provider: { id: dto.providerId }, service: { id: service.id },
        startAt: start, endAt: new Date(start.getTime() + service.durationMinutes * 60000),
        notes: dto.notes ?? null,
      }));
    });

    const full = await this.repo.findOneOrFail({ where: { id: saved.id }, relations: { client: true, provider: true, service: true } });
    await this.safeNotify(full.client, 'appointment.booked', this.params(full), full.id);
    await this.safeNotify(full.provider, 'appointment.new-booking', this.params(full), full.id);
    return full;
  }

  async updateStatus(id: number, status: S, reason: string | undefined, user: AuthUser) {
    const appt = await this.findOne(id, user);

    // check the status change is allowed
    if (!TRANSITIONS[appt.status].includes(status)) {
      throw new BadRequestException(`Cannot change status from "${appt.status}" to "${status}"`);
    }
    if (user.role === Role.CLIENT) {
      if (status !== S.CANCELLED) throw new ForbiddenException('Clients can only cancel their appointments');
      if (appt.startAt.getTime() - Date.now() < CLIENT_CANCEL_HOURS * 3600000) {
        throw new BadRequestException(`Appointments can be cancelled at least ${CLIENT_CANCEL_HOURS} hours in advance`);
      }
    }
    if ((status === S.COMPLETED || status === S.NO_SHOW) && appt.startAt.getTime() > Date.now()) {
      throw new BadRequestException('An appointment cannot be completed before it starts');
    }

    await this.dataSource.transaction(async (m) => {
      await m.update(Appointment, id, { status, cancelReason: status === S.CANCELLED ? reason ?? null : appt.cancelReason });
      // completing an appointment creates the invoice
      if (status === S.COMPLETED) await this.invoices.generateForAppointment(id, m);
    });

    const updated = await this.findOne(id, user);
    const params = {
      ...this.params(updated),
      reason,
      invoiceNumber: updated.invoice?.number,
      total: updated.invoice ? `${updated.invoice.total} ${updated.invoice.currency}` : undefined,
    };
    const keys: Record<string, NotificationKey> = {
      [S.CONFIRMED]: 'appointment.confirmed',
      [S.CANCELLED]: 'appointment.cancelled',
      [S.COMPLETED]: 'appointment.completed',
      [S.NO_SHOW]: 'appointment.no_show',
    };
    await this.safeNotify(updated.client, keys[status], params, id);
    if (status === S.CANCELLED && user.role === Role.CLIENT) {
      await this.safeNotify(updated.provider, 'appointment.cancelled-by-client', params, id);
    }
    return updated;
  }

  async reschedule(id: number, startAt: string, user: AuthUser) {
    const appt = await this.findOne(id, user);
    if (!ACTIVE.includes(appt.status)) throw new BadRequestException('Only pending or confirmed appointments can be rescheduled');
    const start = new Date(startAt);
    await this.assertNotHoliday(toZonedYmd(start, this.tz));
    await this.dataSource.transaction(async (m) => {
      await this.assertBookable(m, appt.provider.id, start, appt.service.durationMinutes, id);
      await m.update(Appointment, id, {
        startAt: start,
        endAt: new Date(start.getTime() + appt.service.durationMinutes * 60000),
        status: user.role === Role.CLIENT ? S.PENDING : appt.status,
      });
    });
    const updated = await this.findOne(id, user);
    await this.safeNotify(updated.client, 'appointment.rescheduled', this.params(updated), id);
    await this.safeNotify(updated.provider, 'appointment.rescheduled-provider', this.params(updated), id);
    return updated;
  }

  async remove(id: number) {
    const appt = await this.repo.findOne({ where: { id }, relations: { invoice: true } });
    if (!appt) throw new NotFoundException(`Appointment #${id} not found`);
    if (appt.invoice) throw new BadRequestException('Appointments with an invoice cannot be deleted; void the invoice instead');
    await this.repo.remove(appt);
    return { id, deleted: true };
  }

  async bulkCancel(ids: number[], reason: string, user: AuthUser) {
    const unique = [...new Set(ids)];
    const found = await this.repo.find({ where: { id: In(unique) }, relations: { client: true, provider: true, service: true } });
    const skipped: { id: number; reason: string }[] = [];
    const toCancel: Appointment[] = [];

    for (const id of unique) {
      const a = found.find((f) => f.id === id);
      if (!a) skipped.push({ id, reason: 'not found' });
      else if (user.role === Role.PROVIDER && a.provider.id !== user.id) skipped.push({ id, reason: 'not your appointment' });
      else if (!ACTIVE.includes(a.status)) skipped.push({ id, reason: `status is ${a.status}` });
      else toCancel.push(a);
    }

    if (toCancel.length) {
      await this.dataSource.transaction((m) =>
        m.update(Appointment, { id: In(toCancel.map((a) => a.id)), status: In(ACTIVE) }, { status: S.CANCELLED, cancelReason: reason }));
      for (const a of toCancel) {
        await this.safeNotify(a.client, 'appointment.cancelled', { ...this.params(a), reason }, a.id);
      }
    }
    return { requested: unique.length, cancelled: toCancel.map((a) => a.id), skipped };
  }

  async bulkImport(file: Buffer | undefined, dryRun: boolean) {
    const { valid, invalid } = await parseAndValidateCsv(file, ImportAppointmentRowDto);
    const errors = [...invalid];
    const ready: { row: number; client: User; provider: User; service: ServiceItem; start: Date }[] = [];
    const extraBusy = new Map<number, BusyInterval[]>();

    const emails = [...new Set(valid.flatMap((v) => [v.data.clientEmail.toLowerCase(), v.data.providerEmail.toLowerCase()]))];
    const people = emails.length ? await this.users.find({ where: { email: In(emails), isActive: true }, relations: { services: true } }) : [];
    const services = await this.services.find({ where: { isActive: true } });

    for (const { row, data } of valid) {
      const client = people.find((p) => p.email === data.clientEmail.toLowerCase() && p.role === Role.CLIENT);
      const provider = people.find((p) => p.email === data.providerEmail.toLowerCase() && p.role === Role.PROVIDER);
      const service = services.find((s) => s.name.toLowerCase() === data.serviceName.toLowerCase());
      const rowErrors: string[] = [];
      if (!client) rowErrors.push(`client ${data.clientEmail} not found`);
      if (!provider) rowErrors.push(`provider ${data.providerEmail} not found`);
      if (!service) rowErrors.push(`service "${data.serviceName}" not found`);
      if (provider && service && !provider.services.some((s) => s.id === service.id)) rowErrors.push('provider does not offer this service');
      if (rowErrors.length) { errors.push({ row, errors: rowErrors }); continue; }

      const start = zonedTimeToUtc(data.date, data.time, this.tz);
      if (getClosedReason(await this.calendar.getHijriDay(data.date))) { errors.push({ row, errors: ['The clinic is closed on this day (Eid)'] }); continue; }
      const [windows, busy] = await Promise.all([this.windowsOnDay(provider!.id, data.date), this.busyOnDay(provider!.id, data.date)]);
      const allBusy = [...busy, ...(extraBusy.get(provider!.id) ?? [])];
      const problem = checkSlot(start, service!.durationMinutes, data.date, this.tz, windows, allBusy, new Date());
      if (problem) { errors.push({ row, errors: [problem] }); continue; }

      const end = new Date(start.getTime() + service!.durationMinutes * 60000);
      extraBusy.set(provider!.id, [...(extraBusy.get(provider!.id) ?? []), { startAt: start, endAt: end }]);
      ready.push({ row, client: client!, provider: provider!, service: service!, start });
    }

    const summary = { totalRows: valid.length + invalid.length, valid: ready.length, invalid: errors.sort((a, b) => a.row - b.row) };
    if (dryRun) {
      return {
        dryRun: true, ...summary,
        preview: ready.slice(0, 20).map((r) => ({ row: r.row, client: r.client.fullName, provider: r.provider.fullName, service: r.service.name, startAt: r.start })),
      };
    }
    const created = await this.dataSource.transaction((m) => m.getRepository(Appointment).save(ready.map((r) => m.create(Appointment, {
      client: { id: r.client.id }, provider: { id: r.provider.id }, service: { id: r.service.id },
      startAt: r.start, endAt: new Date(r.start.getTime() + r.service.durationMinutes * 60000), status: S.CONFIRMED,
    }))));
    return { dryRun: false, ...summary, created: created.length };
  }

  private fmt(d: Date) {
    return `${toZonedYmd(d, this.tz)} ${toZonedHm(d, this.tz)}`;
  }

  private params(a: Appointment): TemplateParams {
    return { service: a.service.name, provider: a.provider.fullName, client: a.client.fullName, date: this.fmt(a.startAt) };
  }

  private async safeNotify(u: User, key: NotificationKey, params: TemplateParams, appointmentId: number) {
    try {
      await this.notifications.notify({ userId: u.id, email: u.email, key, params, meta: { appointmentId } });
    } catch (err) {
      this.logger.warn(`Notification failed for user ${u.id}: ${(err as Error).message}`);
    }
  }
}
