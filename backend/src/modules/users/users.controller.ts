import {
  Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Put, Query,
} from '@nestjs/common';
import { AllowTempPassword } from '../../common/decorators/allow-temp-password.decorator';
import { Audit } from '../../common/decorators/audit.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { AuthUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '../../common/enums/role.enum';
import {
  ChangePasswordDto, CreateUserDto, MyServicesDto, ProvidersQueryDto, QuickClientDto, UpdateProfileDto, UpdateUserDto, UsersQueryDto,
} from './dto/user.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('providers')
  providers(@Query() q: ProvidersQueryDto) {
    return this.users.findProviders(q.serviceId);
  }

  @Patch('me/profile')
  @Audit('profile.update')
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.users.updateProfile(user.id, dto);
  }

  @Put('me/services')
  @Roles(Role.PROVIDER)
  @Audit('provider.services')
  setMyServices(@CurrentUser() user: AuthUser, @Body() dto: MyServicesDto) {
    return this.users.setMyServices(user.id, dto.serviceIds);
  }

  @Patch('me/password')
  @AllowTempPassword()
  @Audit('profile.password')
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.users.changePassword(user.id, dto);
  }

  @Post('clients')
  @Roles(Role.ADMIN)
  @Audit('user.quick-client')
  createClient(@Body() dto: QuickClientDto) {
    return this.users.createClientByStaff(dto);
  }

  @Get()
  @Roles(Role.ADMIN)
  findAll(@Query() q: UsersQueryDto) {
    return this.users.findAll(q);
  }

  @Get(':id')
  @Roles(Role.ADMIN)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.users.findOne(id);
  }

  @Post()
  @Roles(Role.ADMIN)
  @Audit('user.create')
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @Audit('user.update')
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateUserDto, @CurrentUser() actor: AuthUser) {
    return this.users.update(id, dto, actor.id);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @Audit('user.delete')
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() actor: AuthUser) {
    return this.users.remove(id, actor.id);
  }
}
