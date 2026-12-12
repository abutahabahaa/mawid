import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { AUDIT_KEY } from '../decorators/audit.decorator';
import { AuditService } from '../../modules/audit/audit.service';

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const action = this.reflector.get<string>(AUDIT_KEY, context.getHandler());
    if (!action) return next.handle();

    const req = context.switchToHttp().getRequest();
    return next.handle().pipe(
      // save the action in MongoDB after it succeeds
      tap((result: any) => {
        void this.auditService.record({
          action,
          userId: req.user?.id,
          userEmail: req.user?.email,
          role: req.user?.role,
          method: req.method,
          path: req.originalUrl,
          entityId: result?.id ?? req.params?.id,
          details: { params: req.params, body: sanitize(req.body) },
          ip: req.ip,
        });
      }),
    );
  }
}

function sanitize(body: any) {
  if (!body || typeof body !== 'object') return body;
  const { password, currentPassword, newPassword, ...rest } = body;
  return rest;
}
