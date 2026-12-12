import {
  Body, Controller, Delete, Get, Param, ParseBoolPipe, ParseIntPipe, Patch, Post, Query,
  UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AppointmentsService } from './appointments.service';
import { RemindersService } from './reminders.service';
import {
  AppointmentsQueryDto, BulkCancelDto, CreateAppointmentDto, RescheduleDto, SlotsQueryDto, UpdateStatusDto,
} from './dto/appointment.dto';

@Controller('appointments')
export class AppointmentsController {
  constructor(
    private readonly appointments: AppointmentsService,
    private readonly reminders: RemindersService,
  ) {}

  @Post('reminders/run')
  @Roles(Role.ADMIN)
  @Audit('appointment.reminders-run')
  runReminders() {
    return this.reminders.sendDueReminders();
  }

  @Get()
  findAll(@Query() q: AppointmentsQueryDto, @CurrentUser() user: AuthUser) {
    return this.appointments.findAll(q, user);
  }

  @Get('slots')
  slots(@Query() q: SlotsQueryDto) {
    return this.appointments.getSlots(q.providerId, q.serviceId, q.date);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.appointments.findOne(id, user);
  }

  @Post()
  @Roles(Role.CLIENT, Role.ADMIN)
  @Audit('appointment.create')
  create(@Body() dto: CreateAppointmentDto, @CurrentUser() user: AuthUser) {
    return this.appointments.create(dto, user);
  }

  @Post('bulk-cancel')
  @Roles(Role.ADMIN, Role.PROVIDER)
  @Audit('appointment.bulk-cancel')
  bulkCancel(@Body() dto: BulkCancelDto, @CurrentUser() user: AuthUser) {
    return this.appointments.bulkCancel(dto.ids, dto.reason, user);
  }

  @Post('bulk-import')
  @Roles(Role.ADMIN)
  @Audit('appointment.bulk-import')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 1024 * 1024 } }))
  bulkImport(
    @UploadedFile() file: { buffer: Buffer } | undefined,
    @Query('dryRun', new ParseBoolPipe({ optional: true })) dryRun = true,
  ) {
    return this.appointments.bulkImport(file?.buffer, dryRun);
  }

  @Patch(':id/status')
  @Audit('appointment.status')
  updateStatus(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateStatusDto, @CurrentUser() user: AuthUser) {
    return this.appointments.updateStatus(id, dto.status, dto.reason, user);
  }

  @Patch(':id/reschedule')
  @Audit('appointment.reschedule')
  reschedule(@Param('id', ParseIntPipe) id: number, @Body() dto: RescheduleDto, @CurrentUser() user: AuthUser) {
    return this.appointments.reschedule(id, dto.startAt, user);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @Audit('appointment.delete')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.appointments.remove(id);
  }
}
