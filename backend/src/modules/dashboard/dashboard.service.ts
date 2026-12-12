import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { AppointmentStatus } from '../../common/enums/appointment-status.enum';
import { Role } from '../../common/enums/role.enum';
import { toZonedHm, toZonedYmd, zonedTimeToUtc } from '../../common/utils/timezone';

@Injectable()
export class DashboardService {
  constructor(
    private readonly ds: DataSource,
    private readonly config: ConfigService,
  ) {}

  async summary(user: AuthUser) {
    const tz = this.config.get<string>('business.timezone')!;
    const scope = user.role === Role.CLIENT ? 'a."clientId" = $1' : user.role === Role.PROVIDER ? 'a."providerId" = $1' : '$1::int IS NOT NULL';
    const today = toZonedYmd(new Date(), tz);
    const dayStart = zonedTimeToUtc(today, '00:00', tz);
    const dayEnd = new Date(dayStart.getTime() + 864e5);

    const [byStatus, todayCount, upcoming, revenue, topServices, totals] = await Promise.all([
      this.ds.query(`SELECT a.status, COUNT(*)::int AS count FROM appointments a WHERE ${scope} GROUP BY a.status`, [user.id]),
      this.ds.query(`SELECT COUNT(*)::int AS count FROM appointments a WHERE ${scope} AND a."startAt" >= $2 AND a."startAt" < $3 AND a.status IN ('pending','confirmed')`, [user.id, dayStart, dayEnd]),
      this.ds.query(
        `SELECT a.id, a."startAt", a.status, s.name AS service, c."fullName" AS client, p."fullName" AS provider
         FROM appointments a JOIN services s ON s.id = a."serviceId" JOIN users c ON c.id = a."clientId" JOIN users p ON p.id = a."providerId"
         WHERE ${scope} AND a."startAt" >= NOW() AND a.status IN ('pending','confirmed') ORDER BY a."startAt" LIMIT 5`, [user.id]),
      this.ds.query(
        `SELECT to_char(date_trunc('month', i."issuedAt"), 'YYYY-MM') AS month,
                COALESCE(SUM(i.total) FILTER (WHERE i.status = 'paid'), 0)::float AS paid,
                COALESCE(SUM(i.total) FILTER (WHERE i.status = 'unpaid'), 0)::float AS unpaid
         FROM invoices i JOIN appointments a ON a.id = i."appointmentId"
         WHERE ${scope} AND i."issuedAt" >= date_trunc('month', NOW()) - INTERVAL '5 months'
         GROUP BY 1 ORDER BY 1`, [user.id]),
      this.ds.query(
        `SELECT s.name, COUNT(*)::int AS count FROM appointments a JOIN services s ON s.id = a."serviceId"
         WHERE ${scope} AND a.status <> 'cancelled' GROUP BY s.name ORDER BY count DESC LIMIT 5`, [user.id]),
      this.ds.query(
        `SELECT (SELECT COUNT(*) FROM users WHERE role = 'client')::int AS clients,
                (SELECT COUNT(*) FROM users WHERE role = 'provider' AND "isActive")::int AS providers,
                (SELECT COUNT(*) FROM services WHERE "isActive")::int AS services,
                (SELECT COALESCE(SUM(i.total),0) FROM invoices i JOIN appointments a ON a.id = i."appointmentId" WHERE ${scope} AND i.status = 'unpaid')::float AS "unpaidTotal"`, [user.id]),
    ]);

    const statusCounts = Object.fromEntries(Object.values(AppointmentStatus).map((s) => [s, 0]));
    for (const r of byStatus) statusCounts[r.status] = r.count;
    const total = Object.values(statusCounts).reduce((a: number, b) => a + (b as number), 0);
    const finished = statusCounts.completed + statusCounts.no_show;

    return {
      role: user.role,
      currency: this.config.get<string>('business.currency'),
      statusCounts,
      totalAppointments: total,
      todayAppointments: todayCount[0].count,
      attendanceRate: finished ? Math.round((statusCounts.completed / finished) * 100) : null,
      cancellationRate: total ? Math.round((statusCounts.cancelled / total) * 100) : 0,
      upcoming: upcoming.map((u: any) => ({ ...u, date: toZonedYmd(u.startAt, tz), time: toZonedHm(u.startAt, tz) })),
      revenueByMonth: revenue,
      topServices,
      totals: user.role === Role.ADMIN ? totals[0] : { unpaidTotal: totals[0].unpaidTotal },
    };
  }

  async exportCsv(user: AuthUser): Promise<string> {
    const tz = this.config.get<string>('business.timezone')!;
    const scope = user.role === Role.CLIENT ? 'a."clientId" = $1' : user.role === Role.PROVIDER ? 'a."providerId" = $1' : '$1::int IS NOT NULL';
    const rows = await this.ds.query(
      `SELECT a.id, a."startAt", a.status, s.name AS service, s.price, c."fullName" AS client, p."fullName" AS provider, i.number AS invoice, i.total
       FROM appointments a JOIN services s ON s.id = a."serviceId" JOIN users c ON c.id = a."clientId" JOIN users p ON p.id = a."providerId"
       LEFT JOIN invoices i ON i."appointmentId" = a.id WHERE ${scope} ORDER BY a."startAt" DESC`, [user.id]);
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = 'id,date,time,status,service,price,client,provider,invoice,invoiceTotal';
    const lines = rows.map((r: any) => [r.id, toZonedYmd(r.startAt, tz), toZonedHm(r.startAt, tz), r.status, r.service, r.price, r.client, r.provider, r.invoice, r.total].map(esc).join(','));
    return '﻿' + [header, ...lines].join('\n');
  }
}
