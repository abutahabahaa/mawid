import { Body, Controller, Get, Put } from '@nestjs/common';
import { AllowTempPassword } from '../../common/decorators/allow-temp-password.decorator';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { PreferencesService } from './preferences.service';

@Controller('preferences')
@AllowTempPassword()
export class PreferencesController {
  constructor(private readonly prefs: PreferencesService) {}

  @Get('me')
  mine(@CurrentUser() user: AuthUser) {
    return this.prefs.get(user.id);
  }

  @Put('me')
  @Audit('preferences.update')
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdatePreferencesDto) {
    return this.prefs.update(user.id, dto);
  }
}
