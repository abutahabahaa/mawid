import { Type } from 'class-transformer';
import {
  ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsEnum, IsInt, IsOptional, IsString, Matches, MaxLength, MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { Role } from '../../../common/enums/role.enum';

const PHONE = /^(\+?970|\+?972|0)?5\d{8}$/;

export class CreateUserDto {
  @IsString() @MinLength(3) @MaxLength(100) fullName: string;
  @IsEmail() email: string;
  @IsString() @MinLength(8) password: string;
  @IsOptional() @Matches(PHONE, { message: 'Phone must be a valid mobile number, e.g. 0591234567' }) phone?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @IsString() @MaxLength(100) specialty?: string;
  @IsOptional() @IsArray() @IsInt({ each: true }) serviceIds?: number[];
}

export class UpdateUserDto {
  @IsOptional() @IsString() @MinLength(3) @MaxLength(100) fullName?: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @Matches(PHONE, { message: 'Phone must be a valid mobile number, e.g. 0591234567' }) phone?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @IsString() @MaxLength(100) specialty?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsArray() @IsInt({ each: true }) serviceIds?: number[];
}

export class UpdateProfileDto {
  @IsOptional() @IsString() @MinLength(3) @MaxLength(100) fullName?: string;
  @IsOptional() @Matches(PHONE, { message: 'Phone must be a valid mobile number, e.g. 0591234567' }) phone?: string;
}

export class ChangePasswordDto {
  @IsString() currentPassword: string;
  @IsString() @MinLength(8)
  @Matches(/(?=.*[A-Za-z])(?=.*\d)/, { message: 'Password must contain letters and numbers' })
  newPassword: string;
}

export class UsersQueryDto extends PaginationQueryDto {
  @IsOptional() @IsEnum(Role) role?: Role;
  @IsOptional() @Type(() => Boolean) @IsBoolean() isActive?: boolean;
}

export class ProvidersQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() serviceId?: number;
}

export class QuickClientDto {
  @IsString() @MinLength(3) @MaxLength(100) fullName: string;
  @IsEmail({}, { message: 'Please enter a valid e-mail address' }) email: string;
  @IsOptional() @Matches(PHONE, { message: 'Phone must be a valid mobile number, e.g. 0591234567' }) phone?: string;
}

export class MyServicesDto {
  @IsArray() @ArrayMaxSize(100) @IsInt({ each: true }) serviceIds: number[];
}
