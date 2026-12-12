import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuthUser } from '../../common/decorators/current-user.decorator';
import { Role } from '../../common/enums/role.enum';
import { User } from '../users/user.entity';
import { Availability } from './availability.entity';
import { AvailabilitySlotDto } from './dto/schedule.dto';

@Injectable()
export class SchedulesService {
  constructor(
    @InjectRepository(Availability) private readonly repo: Repository<Availability>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  forProvider(providerId: number) {
    return this.repo.find({
      where: { provider: { id: providerId } },
      order: { dayOfWeek: 'ASC', startTime: 'ASC' },
    });
  }

  forProviderOnDay(providerId: number, day: number) {
    return this.repo.find({ where: { provider: { id: providerId }, dayOfWeek: day }, order: { startTime: 'ASC' } });
  }

  async setSchedule(providerId: number, slots: AvailabilitySlotDto[], actor: AuthUser) {
    if (actor.role !== Role.ADMIN && actor.id !== providerId) {
      throw new ForbiddenException('You can only edit your own schedule');
    }
    const provider = await this.users.findOne({ where: { id: providerId, role: Role.PROVIDER } });
    if (!provider) throw new NotFoundException(`Provider #${providerId} not found`);

    for (const s of slots) {
      if (s.startTime >= s.endTime) throw new BadRequestException(`Day ${s.dayOfWeek}: start time must be before end time`);
    }
    for (let d = 0; d < 7; d++) {
      const day = slots.filter((s) => s.dayOfWeek === d).sort((a, b) => a.startTime.localeCompare(b.startTime));
      for (let i = 1; i < day.length; i++) {
        if (day[i].startTime < day[i - 1].endTime) throw new BadRequestException(`Day ${d}: shifts overlap`);
      }
    }

    await this.dataSource.transaction(async (m) => {
      await m.delete(Availability, { provider: { id: providerId } });
      await m.save(slots.map((s) => m.create(Availability, { ...s, provider: { id: providerId } })));
    });
    return this.forProvider(providerId);
  }
}
