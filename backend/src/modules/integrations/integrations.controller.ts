import { BadRequestException, Controller, Get, Inject, Query } from '@nestjs/common';
import { CALENDAR_PROVIDER } from './calendar/calendar-provider.interface';
import type { CalendarProvider } from './calendar/calendar-provider.interface';

@Controller('integrations')
export class IntegrationsController {
  constructor(@Inject(CALENDAR_PROVIDER) private readonly calendar: CalendarProvider) {}

  // GET /api/integrations/hijri?date=2026-12-20
  @Get('hijri')
  async hijri(@Query('date') date: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw new BadRequestException('date must be YYYY-MM-DD');
    return this.calendar.getHijriDay(date);
  }
}
