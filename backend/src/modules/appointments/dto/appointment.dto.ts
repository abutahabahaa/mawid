import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsDateString, IsEmail, IsEnum, IsInt, IsOptional, IsString,
  Matches, MaxLength, MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { AppointmentStatus } from '../../../common/enums/appointment-status.enum';

const YMD = /^\d{4}-\d{2}-\d{2}$/;

export class SlotsQueryDto {
  @Type(() => Number) @IsInt() providerId: number;
  @Type(() => Number) @IsInt() serviceId: number;
  @Matches(YMD, { message: 'date must be YYYY-MM-DD' }) date: string;
}

export class CreateAppointmentDto {
  @IsInt() providerId: number;
  @IsInt() serviceId: number;
  @IsDateString({}, { message: 'startAt must be an ISO date-time' }) startAt: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
  @IsOptional() @IsInt() clientId?: number;
}

export class UpdateStatusDto {
  @IsEnum(AppointmentStatus) status: AppointmentStatus;
  @IsOptional() @IsString() @MaxLength(255) reason?: string;
}

export class RescheduleDto {
  @IsDateString() startAt: string;
}

export class BulkCancelDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(200) @IsInt({ each: true }) ids: number[];
  @IsString() @MinLength(3, { message: 'Please give a cancellation reason (min 3 characters)' }) @MaxLength(255)
  reason: string;
}

export class AppointmentsQueryDto extends PaginationQueryDto {
  @IsOptional() @IsEnum(AppointmentStatus) status?: AppointmentStatus;
  @IsOptional() @Type(() => Number) @IsInt() providerId?: number;
  @IsOptional() @Type(() => Number) @IsInt() serviceId?: number;
  @IsOptional() @Type(() => Number) @IsInt() clientId?: number;
  @IsOptional() @Matches(YMD) dateFrom?: string;
  @IsOptional() @Matches(YMD) dateTo?: string;
}

export class ImportAppointmentRowDto {
  @IsEmail() clientEmail: string;
  @IsEmail() providerEmail: string;
  @IsString() @MinLength(2) serviceName: string;
  @Matches(YMD, { message: 'date must be YYYY-MM-DD' }) date: string;
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'time must be HH:mm' }) time: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}
