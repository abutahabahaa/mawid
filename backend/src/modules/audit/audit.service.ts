import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { buildPage } from '../../common/utils/paginate';
import { AuditQueryDto } from './audit-query.dto';
import { AuditLog, AuditLogDocument } from './schemas/audit-log.schema';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectModel(AuditLog.name) private readonly model: Model<AuditLogDocument>) {}

  async record(entry: Partial<AuditLog> & { entityId?: unknown }) {
    try {
      await this.model.create({ ...entry, entityId: entry.entityId?.toString() });
    } catch (err) {
      this.logger.warn(`Could not write audit log: ${(err as Error).message}`);
    }
  }

  async findAll(q: AuditQueryDto) {
    const filter: QueryFilter<AuditLogDocument> = {};
    if (q.action) filter.action = q.action;
    if (q.userId) filter.userId = q.userId;
    if (q.search) filter.$or = [
      { userEmail: { $regex: q.search, $options: 'i' } },
      { action: { $regex: q.search, $options: 'i' } },
    ];
    const sort: Record<string, 1 | -1> = { createdAt: q.sortOrder?.toUpperCase() === 'ASC' ? 1 : -1 };
    const [items, total] = await Promise.all([
      this.model.find(filter).sort(sort).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
      this.model.countDocuments(filter),
    ]);
    return buildPage(items, total, q.page, q.limit);
  }

  async distinctActions(): Promise<string[]> {
    return this.model.distinct('action');
  }
}
