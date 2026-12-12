import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../enums/role.enum';
import { RolesGuard } from './roles.guard';

const ctx = (role?: Role) => ({
  getHandler: () => ({}), getClass: () => ({}),
  switchToHttp: () => ({ getRequest: () => ({ user: role ? { role } : undefined }) }),
}) as unknown as ExecutionContext;

describe('RolesGuard (server-side authorization)', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  it('allows routes without @Roles', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(ctx(Role.CLIENT))).toBe(true);
  });
  it('allows a user whose role is listed', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN, Role.PROVIDER]);
    expect(guard.canActivate(ctx(Role.PROVIDER))).toBe(true);
  });
  it('rejects other roles with 403', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);
    expect(() => guard.canActivate(ctx(Role.CLIENT))).toThrow(ForbiddenException);
  });
});
