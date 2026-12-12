import {
  Controller, Get, Header, Param, ParseIntPipe, Patch, Post, Query, StreamableFile,
} from '@nestjs/common';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { InvoicesQueryDto } from './dto/invoice.dto';
import { InvoiceStatus } from './invoice.entity';
import { InvoicesService } from './invoices.service';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  findAll(@Query() q: InvoicesQueryDto, @CurrentUser() user: AuthUser) {
    return this.invoices.findAll(q, user);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.invoices.findOne(id, user);
  }

  @Get(':id/pdf')
  @Header('Content-Type', 'application/pdf')
  async pdf(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    const buffer = await this.invoices.pdf(id, user);
    return new StreamableFile(buffer, { disposition: `attachment; filename="invoice-${id}.pdf"` });
  }

  @Post('generate/:appointmentId')
  @Roles(Role.ADMIN)
  @Audit('invoice.generate')
  generate(@Param('appointmentId', ParseIntPipe) appointmentId: number) {
    return this.invoices.generateForAppointment(appointmentId);
  }

  @Patch(':id/pay')
  @Roles(Role.ADMIN)
  @Audit('invoice.pay')
  pay(@Param('id', ParseIntPipe) id: number) {
    return this.invoices.setStatus(id, InvoiceStatus.PAID);
  }

  @Patch(':id/void')
  @Roles(Role.ADMIN)
  @Audit('invoice.void')
  void(@Param('id', ParseIntPipe) id: number) {
    return this.invoices.setStatus(id, InvoiceStatus.VOID);
  }
}
