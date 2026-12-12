import { BadRequestException, Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes } from 'crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { Role } from '../../common/enums/role.enum';
import { EMAIL_SENDER } from '../integrations/email/email-sender.interface';
import type { EmailSender } from '../integrations/email/email-sender.interface';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { resetPasswordEmail } from './auth-emails';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { PasswordReset } from './password-reset.entity';

const RESET_MINUTES = 30;
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(PasswordReset) private readonly resets: Repository<PasswordReset>,
    @Inject(EMAIL_SENDER) private readonly emailSender: EmailSender,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.users.findByEmailWithPassword(dto.email);
    if (!user || !user.isActive || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid e-mail or password');
    }
    return this.issueToken(user);
  }

  async register(dto: RegisterDto) {
    const user = await this.users.create({ ...dto, role: Role.CLIENT });
    return this.issueToken(user);
  }

  async forgotPassword(email: string) {
    const user = await this.users.findByEmailWithPassword(email);
    if (user?.isActive) {
      const token = randomBytes(32).toString('hex');
      await this.resets.save(this.resets.create({
        user: { id: user.id },
        tokenHash: sha256(token),
        expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000),
      }));
      const link = `${this.config.get<string>('appUrl')}/reset-password?token=${token}`;
      const res = await this.emailSender.send({
        to: user.email,
        subject: 'موعد | Mawid — إعادة تعيين كلمة المرور / Password reset',
        html: resetPasswordEmail(user.fullName, link, RESET_MINUTES),
      });
      if (res.status !== 'sent') this.logger.warn(`Reset e-mail for user ${user.id}: ${res.status}`);
    }
    return { message: 'If this e-mail is registered, a reset link has been sent.' };
  }

  async resetPassword(token: string, newPassword: string) {
    const reset = await this.resets.findOne({
      where: { tokenHash: sha256(token), usedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      relations: { user: true },
    });
    if (!reset) throw new BadRequestException('Invalid or expired reset link');

    await this.users.setPassword(reset.user.id, newPassword);
    await this.resets.update({ user: { id: reset.user.id }, usedAt: IsNull() }, { usedAt: new Date() });
    return { reset: true };
  }

  private issueToken(user: User) {
    const accessToken = this.jwt.sign({ sub: user.id, role: user.role });
    const { passwordHash, ...safe } = user as User & { passwordHash?: string };
    return { accessToken, user: safe };
  }
}
