import { IsBoolean, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class UpdatePreferencesDto {
  @IsOptional() @IsIn(['light', 'dark']) theme?: string;
  @IsOptional() @IsIn(['ar', 'en']) language?: string;
  @IsOptional() @IsIn(['sm', 'md', 'lg']) fontSize?: string;
  @IsOptional() @IsInt() @Min(5) @Max(50) itemsPerPage?: number;
  @IsOptional() @IsBoolean() emailNotifications?: boolean;
}
