import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { AppointmentStatus } from '../../common/enums/appointment-status.enum';
import { Role } from '../../common/enums/role.enum';
import { buildPage, normalizeOrder, safeSort } from '../../common/utils/paginate';
import { Appointment } from '../appointments/appointment.entity';
import { buildInvoicePdf } from './invoice-pdf';
import { InvoicesQueryDto } from './dto/invoice.dto';
import { Invoice, InvoiceStatus } from './invoice.entity';

@Injectable()
export class InvoicesService {
  constructor(
    @InjectRepository(Invoice) private readonly repo: Repository<Invoice>,
    @InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    private readonly config: ConfigService,
  ) {}

  async generateForAppointment(appointmentId: number, m?: EntityManager): Promise<Invoice> {
    const repo = m ? m.getRepository(Invoice) : this.repo;
    const existing = await repo.findOne({ where: { appointment: { id: appointmentId } } });
    if (existing) return existing;

    const appt = await (m ? m.getRepository(Appointment) : this.appointments).findOne({
      where: { id: appointmentId },
      relations: { client: true, service: true },
    });
    if (!appt) throw new NotFoundException(`Appointment #${appointmentId} not found`);
    if (appt.status !== AppointmentStatus.COMPLETED) {
      throw new BadRequestException('Invoices are issued only for completed appointments');
    }

    const saved = await repo.save(repo.create({
      number: `TMP-${Date.now()}-${appointmentId}`,
      appointment: { id: appt.id },
      client: { id: appt.client.id },
      total: appt.service.price,
      currency: this.config.get<string>('business.currency')!,
    }));
    // invoice number looks like INV-2026-000015
    saved.number = `INV-${new Date().getFullYear()}-${String(saved.id).padStart(6, '0')}`;
    await repo.update(saved.id, { number: saved.number });
    return saved;
  }

  async findAll(q: InvoicesQueryDto, user: AuthUser) {
    const qb = this.repo.createQueryBuilder('i')
      .leftJoinAndSelect('i.client', 'c')
      .leftJoinAndSelect('i.appointment', 'a')
      .leftJoinAndSelect('a.service', 's')
      .leftJoinAndSelect('a.provider', 'p');

    // each role sees only its own invoices
    if (user.role === Role.CLIENT) qb.andWhere('c.id = :me', { me: user.id });
    else if (user.role === Role.PROVIDER) qb.andWhere('p.id = :me', { me: user.id });
    else if (q.clientId) qb.andWhere('c.id = :cid', { cid: q.clientId });

    if (q.status) qb.andWhere('i.status = :st', { st: q.status });
    if (q.dateFrom) qb.andWhere('i.issuedAt >= :df', { df: q.dateFrom });
    if (q.dateTo) qb.andWhere('i.issuedAt < (:dt::date + 1)', { dt: q.dateTo });
    if (q.search) qb.andWhere('(i.number ILIKE :s OR c.fullName ILIKE :s OR s.name ILIKE :s)', { s: `%${q.search}%` });

    const sort = safeSort(q.sortBy, ['issuedAt', 'total', 'number', 'status'], 'issuedAt');
    qb.orderBy(`i.${sort}`, normalizeOrder(q.sortOrder)).skip((q.page - 1) * q.limit).take(q.limit);
    const [items, total] = await qb.getManyAndCount();
    return buildPage(items, total, q.page, q.limit);
  }

  async findOne(id: number, user: AuthUser) {
    const inv = await this.repo.findOne({
      where: { id },
      relations: { client: true, appointment: { service: true, provider: true } },
    });
    if (!inv) throw new NotFoundException(`Invoice #${id} not found`);

    const allowed = user.role === Role.ADMIN
      || (user.role === Role.CLIENT && inv.client.id === user.id)
      || (user.role === Role.PROVIDER && inv.appointment.provider.id === user.id);
    if (!allowed) throw new ForbiddenException('You cannot view this invoice');
    return inv;
  }

  async setStatus(id: number, status: InvoiceStatus) {
    const inv = await this.repo.findOne({ where: { id } });
    if (!inv) throw new NotFoundException(`Invoice #${id} not found`);
    if (inv.status === InvoiceStatus.VOID) throw new BadRequestException('A void invoice cannot be changed');
    if (status === InvoiceStatus.PAID && inv.status === InvoiceStatus.PAID) throw new BadRequestException('Invoice is already paid');

    inv.status = status;
    inv.paidAt = status === InvoiceStatus.PAID ? new Date() : null;
    return this.repo.save(inv);
  }

  async pdf(id: number, user: AuthUser): Promise<Buffer> {
    const inv = await this.findOne(id, user);
    return buildInvoicePdf(inv, this.config.get<string>('business.timezone')!);
  }
}
