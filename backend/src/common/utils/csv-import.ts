import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { parse } from 'csv-parse/sync';

export interface RowError {
  row: number;
  errors: string[];
}

export async function parseAndValidateCsv<T extends object>(
  buffer: Buffer | undefined,
  dto: new () => T,
  maxRows = 500,
): Promise<{ valid: { row: number; data: T }[]; invalid: RowError[] }> {
  if (!buffer?.length) throw new BadRequestException('Please upload a non-empty CSV file');

  let records: Record<string, string>[];
  try {
    records = parse(buffer, { columns: true, skip_empty_lines: true, trim: true, bom: true });
  } catch (e) {
    throw new BadRequestException(`Invalid CSV: ${(e as Error).message}`);
  }
  if (records.length === 0) throw new BadRequestException('CSV has no data rows');
  if (records.length > maxRows) throw new BadRequestException(`CSV is limited to ${maxRows} rows`);

  const valid: { row: number; data: T }[] = [];
  const invalid: RowError[] = [];
  for (let i = 0; i < records.length; i++) {
    const instance = plainToInstance(dto, records[i], { enableImplicitConversion: true });
    const errs = await validate(instance, { whitelist: true });
    const row = i + 2; // +1 header, +1 human numbering
    if (errs.length) invalid.push({ row, errors: errs.flatMap((e) => Object.values(e.constraints ?? {})) });
    else valid.push({ row, data: instance });
  }
  return { valid, invalid };
}
