import {
  BadRequestException, ConflictException, Inject, Injectable, Logger, NotFoundException,
} from '@nestjs/common';
import { randomBytes, randomInt } from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { In, Repository } from 'typeorm';
import { Role } from '../../common/enums/role.enum';
import { buildPage, normalizeOrder, safeSort } from '../../common/utils/paginate';
import { ServiceItem } from '../catalog/service-item.entity';
import { EMAIL_SENDER } from '../integrations/email/email-sender.interface';
import type { EmailSender } from '../integrations/email/email-sender.interface';
import {
  ChangePasswordDto, CreateUserDto, QuickClientDto, UpdateProfileDto, UpdateUserDto, UsersQueryDto,
} from './dto/user.dto';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    @InjectRepository(ServiceItem) private readonly services: Repository<ServiceItem>,
    @Inject(EMAIL_SENDER) private readonly emailSender: EmailSender,
  ) {}

  async findAll(q: UsersQueryDto) {
    const qb = this.repo.createQueryBuilder('u');
    if (q.role) qb.andWhere('u.role = :role', { role: q.role });
    if (q.isActive !== undefined) qb.andWhere('u.isActive = :a', { a: q.isActive });
    if (q.search) {
      qb.andWhere('(u.fullName ILIKE :s OR u.email ILIKE :s OR u.phone ILIKE :s)', { s: `%${q.search}%` });
    }
    const sort = safeSort(q.sortBy, ['fullName', 'email', 'role', 'createdAt'], 'createdAt');
    qb.orderBy(`u.${sort}`, normalizeOrder(q.sortOrder)).skip((q.page - 1) * q.limit).take(q.limit);
    const [items, total] = await qb.getManyAndCount();
    return buildPage(items, total, q.page, q.limit);
  }

  findProviders(serviceId?: number) {
    const qb = this.repo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.services', 's')
      .where('u.role = :r AND u.isActive = true', { r: Role.PROVIDER });
    if (serviceId) {
      qb.andWhere('u.id IN (SELECT ps."providerId" FROM provider_services ps WHERE ps."serviceId" = :sid)', { sid: serviceId });
    }
    return qb.orderBy('u.fullName', 'ASC').getMany();
  }

  async findOne(id: number) {
    const user = await this.repo.findOne({ where: { id }, relations: { services: true } });
    if (!user) throw new NotFoundException(`User #${id} not found`);
    return user;
  }

  findActiveById(id: number) {
    return this.repo.findOne({ where: { id, isActive: true } });
  }

  findByEmailWithPassword(email: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('LOWER(u.email) = LOWER(:email)', { email })
      .getOne();
  }

  async create(dto: CreateUserDto) {
    const exists = await this.repo.exists({ where: { email: dto.email.toLowerCase() } });
    if (exists) throw new ConflictException('This e-mail is already registered');

    const user = this.repo.create({
      fullName: dto.fullName,
      email: dto.email.toLowerCase(),
      phone: dto.phone ?? null,
      role: dto.role ?? Role.CLIENT,
      specialty: dto.specialty ?? null,
      // never save the real password, only a hash
      passwordHash: await bcrypt.hash(dto.password, 10),
    });
    if (dto.serviceIds?.length) user.services = await this.services.findBy({ id: In(dto.serviceIds) });
    const saved = await this.repo.save(user);
    const { passwordHash, ...safe } = saved;
    return safe as User;
  }

  async createClientByStaff(dto: QuickClientDto) {
    const tempPassword = `Mw${randomInt(100000, 999999)}${randomBytes(2).toString('hex')}`;
    const user = await this.create({ ...dto, password: tempPassword, role: Role.CLIENT });
    await this.repo.update(user.id, { mustChangePassword: true });
    user.mustChangePassword = true;

    let emailStatus = 'failed';
    try {
      const res = await this.emailSender.send({ to: user.email, subject: 'موعد | Mawid — حسابك جاهز / Your account is ready', html: welcomeEmail(user.fullName, user.email, tempPassword) });
      emailStatus = res.status;
    } catch (err) {
      this.logger.warn(`Welcome e-mail failed for ${user.email}: ${(err as Error).message}`);
    }
    return { user, tempPassword, emailStatus };
  }

  async update(id: number, dto: UpdateUserDto, actorId?: number) {
    const user = await this.findOne(id);
    if (actorId === id && (dto.isActive === false || (dto.role && dto.role !== user.role))) {
      throw new BadRequestException('You cannot disable yourself or change your own role');
    }
    if (dto.email && dto.email.toLowerCase() !== user.email) {
      if (await this.repo.exists({ where: { email: dto.email.toLowerCase() } })) {
        throw new ConflictException('This e-mail is already registered');
      }
      user.email = dto.email.toLowerCase();
    }
    const { serviceIds, email, ...rest } = dto;
    Object.assign(user, rest);
    if (serviceIds) user.services = await this.services.findBy({ id: In(serviceIds) });
    return this.repo.save(user);
  }

  async remove(id: number, actorId: number) {
    if (id === actorId) throw new BadRequestException('You cannot delete your own account');
    const user = await this.findOne(id);
    await this.repo.remove(user);
    return { id, deleted: true };
  }

  async setMyServices(providerId: number, serviceIds: number[]) {
    const ids = [...new Set(serviceIds)];
    const found = ids.length ? await this.services.findBy({ id: In(ids), isActive: true }) : [];
    if (found.length !== ids.length) {
      throw new BadRequestException('Some selected services do not exist or are not active');
    }
    const provider = await this.findOne(providerId);
    provider.services = found;
    await this.repo.save(provider);
    return found;
  }

  async updateProfile(id: number, dto: UpdateProfileDto) {
    const user = await this.findOne(id);
    Object.assign(user, dto);
    return this.repo.save(user);
  }

  async changePassword(id: number, dto: ChangePasswordDto) {
    const user = await this.repo.createQueryBuilder('u').addSelect('u.passwordHash').where('u.id = :id', { id }).getOne();
    if (!user || !(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    if (dto.currentPassword === dto.newPassword) throw new BadRequestException('The new password must be different from the current one');
    await this.setPassword(id, dto.newPassword);
    return { changed: true };
  }

  async setPassword(id: number, newPassword: string) {
    await this.repo.update(id, { passwordHash: await bcrypt.hash(newPassword, 10), mustChangePassword: false });
  }
}

function welcomeEmail(name: string, email: string, password: string) {
  const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  return `<div style="font-family:Tahoma,Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #e5e7eb;border-radius:12px;padding:24px">
    <div dir="rtl" style="text-align:right">
      <h2 style="color:#2563eb;margin-top:0">موعد</h2>
      <p>مرحباً ${esc(name)}، تم إنشاء حساب لك في نظام موعد لإدارة المواعيد.</p>
      <p>البريد: <b dir="ltr">${esc(email)}</b><br>كلمة المرور المؤقتة: <b dir="ltr">${password}</b></p>
      <p>يُنصح بتغيير كلمة المرور من صفحة "الملف والإعدادات" بعد أول دخول.</p>
    </div>
    <hr style="border:0;border-top:1px solid #e5e7eb">
    <div dir="ltr" style="color:#374151;font-size:13px">
      <p>Hello ${esc(name)}, an account was created for you on Mawid.<br>E-mail: <b>${esc(email)}</b> · Temporary password: <b>${password}</b><br>Please change it after your first login.</p>
    </div></div>`;
}
