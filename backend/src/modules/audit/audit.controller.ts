import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import { AuditQueryDto } from './audit-query.dto';
import { AuditService } from './audit.service';

@Controller('audit-logs')
@Roles(Role.ADMIN)
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  findAll(@Query() q: AuditQueryDto) {
    return this.audit.findAll(q);
  }

  @Get('actions')
  actions() {
    return this.audit.distinctActions();
  }
}
