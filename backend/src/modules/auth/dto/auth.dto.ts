import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail({}, { message: 'Please enter a valid e-mail address' })
  email: string;

  @IsString() @IsNotEmpty({ message: 'Password is required' })
  password: string;
}

export class ForgotPasswordDto {
  @IsEmail({}, { message: 'Please enter a valid e-mail address' })
  email: string;
}

export class ResetPasswordDto {
  @IsString() @Matches(/^[a-f0-9]{64}$/, { message: 'Invalid or expired reset link' })
  token: string;

  @IsString() @MinLength(8, { message: 'Password must be at least 8 characters' })
  @Matches(/(?=.*[A-Za-z])(?=.*\d)/, { message: 'Password must contain letters and numbers' })
  newPassword: string;
}

export class RegisterDto {
  @IsString() @MinLength(3) @MaxLength(100)
  fullName: string;

  @IsEmail({}, { message: 'Please enter a valid e-mail address' })
  email: string;

  @IsString() @MinLength(8, { message: 'Password must be at least 8 characters' })
  @Matches(/(?=.*[A-Za-z])(?=.*\d)/, { message: 'Password must contain letters and numbers' })
  password: string;

  @IsOptional()
  @Matches(/^(\+?970|\+?972|0)?5\d{8}$/, { message: 'Phone must be a valid mobile number, e.g. 0591234567' })
  phone?: string;
}
