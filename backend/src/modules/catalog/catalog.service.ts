import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { parseAndValidateCsv } from '../../common/utils/csv-import';
import { buildPage, normalizeOrder, safeSort } from '../../common/utils/paginate';
import { Appointment } from '../appointments/appointment.entity';
import { CreateServiceDto, ServicesQueryDto, UpdateServiceDto } from './dto/service.dto';
import { ServiceItem } from './service-item.entity';

@Injectable()
export class CatalogService {
  constructor(
    @InjectRepository(ServiceItem) private readonly repo: Repository<ServiceItem>,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(q: ServicesQueryDto) {
    const qb = this.repo.createQueryBuilder('s');
    if (q.search) qb.andWhere('(s.name ILIKE :s OR s.description ILIKE :s)', { s: `%${q.search}%` });
    if (q.category) qb.andWhere('s.category = :c', { c: q.category });
    if (q.isActive !== undefined) qb.andWhere('s.isActive = :a', { a: q.isActive });
    if (q.minPrice !== undefined) qb.andWhere('s.price >= :min', { min: q.minPrice });
    if (q.maxPrice !== undefined) qb.andWhere('s.price <= :max', { max: q.maxPrice });
    const sort = safeSort(q.sortBy, ['name', 'price', 'durationMinutes', 'category', 'createdAt'], 'createdAt');
    qb.orderBy(`s.${sort}`, normalizeOrder(q.sortOrder)).skip((q.page - 1) * q.limit).take(q.limit);
    const [items, total] = await qb.getManyAndCount();
    return buildPage(items, total, q.page, q.limit);
  }

  async categories(): Promise<string[]> {
    const rows = await this.repo.createQueryBuilder('s').select('DISTINCT s.category', 'category').orderBy('category').getRawMany();
    return rows.map((r) => r.category);
  }

  async findOne(id: number) {
    const s = await this.repo.findOne({ where: { id }, relations: { providers: true } });
    if (!s) throw new NotFoundException(`Service #${id} not found`);
    return s;
  }

  async create(dto: CreateServiceDto) {
    if (await this.repo.exists({ where: { name: dto.name } })) {
      throw new ConflictException(`A service named "${dto.name}" already exists`);
    }
    return this.repo.save(this.repo.create(dto));
  }

  async update(id: number, dto: UpdateServiceDto) {
    const s = await this.findOne(id);
    Object.assign(s, dto);
    return this.repo.save(s);
  }

  async remove(id: number) {
    const s = await this.findOne(id);
    const used = await this.dataSource.getRepository(Appointment).count({ where: { service: { id } } });
    if (used > 0) {
      s.isActive = false;
      await this.repo.save(s);
      return { id, deleted: false, deactivated: true, reason: `Service has ${used} appointment(s)` };
    }
    await this.repo.remove(s);
    return { id, deleted: true };
  }

  async bulkImport(file: Buffer | undefined, dryRun: boolean) {
    const { valid, invalid } = await parseAndValidateCsv(file, CreateServiceDto);

    const names = valid.map((v) => v.data.name);
    const existing = names.length ? await this.repo.find({ where: { name: In(names) }, select: { name: true } }) : [];
    const existingNames = new Set(existing.map((e) => e.name.toLowerCase()));
    const seen = new Set<string>();
    const toInsert: CreateServiceDto[] = [];
    const duplicates: number[] = [];
    for (const v of valid) {
      const key = v.data.name.toLowerCase();
      if (existingNames.has(key) || seen.has(key)) duplicates.push(v.row);
      else { seen.add(key); toInsert.push(v.data); }
    }

    const summary = { totalRows: valid.length + invalid.length, valid: toInsert.length, invalid, duplicateRows: duplicates };
    if (dryRun) return { dryRun: true, ...summary, preview: toInsert.slice(0, 20) };

    // save all rows in one transaction
    const created = await this.dataSource.transaction((m) => m.getRepository(ServiceItem).save(toInsert.map((d) => m.create(ServiceItem, d))));
    return { dryRun: false, ...summary, created: created.length };
  }
}
