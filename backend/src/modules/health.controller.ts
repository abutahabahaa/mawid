import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import { DataSource } from 'typeorm';
import { Public } from '../common/decorators/public.decorator';

@Controller('health')
export class HealthController {
  constructor(
    private readonly ds: DataSource,
    @InjectConnection() private readonly mongo: Connection,
  ) {}

  @Public()
  @Get()
  async check() {
    let sql = 'down';
    try { await this.ds.query('SELECT 1'); sql = 'up'; } catch { /* reported below */ }
    return { status: 'ok', sql, nosql: this.mongo.readyState === 1 ? 'up' : 'down', time: new Date().toISOString() };
  }
}
