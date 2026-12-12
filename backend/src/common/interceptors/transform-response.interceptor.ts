import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, Observable } from 'rxjs';

@Injectable()
export class TransformResponseInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((result) => {
        if (result && typeof result === 'object' && '__raw' in result) return (result as any).__raw;
        if (Buffer.isBuffer(result) || result?.constructor?.name === 'StreamableFile') return result;
        if (result && typeof result === 'object' && 'items' in result && 'meta' in result) {
          return { success: true, data: (result as any).items, meta: (result as any).meta };
        }
        return { success: true, data: result ?? null };
      }),
    );
  }
}
