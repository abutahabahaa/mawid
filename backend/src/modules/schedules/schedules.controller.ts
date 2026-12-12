import { Body, Controller, Get, Param, ParseIntPipe, Put } from '@nestjs/common';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { SetScheduleDto } from './dto/schedule.dto';
import { SchedulesService } from './schedules.service';

@Controller('schedules')
export class SchedulesController {
  constructor(private readonly schedules: SchedulesService) {}

  @Get('provider/:providerId')
  get(@Param('providerId', ParseIntPipe) providerId: number) {
    return this.schedules.forProvider(providerId);
  }

  @Put('provider/:providerId')
  @Roles(Role.ADMIN, Role.PROVIDER)
  @Audit('schedule.update')
  set(
    @Param('providerId', ParseIntPipe) providerId: number,
    @Body() dto: SetScheduleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.schedules.setSchedule(providerId, dto.slots, user);
  }
}
