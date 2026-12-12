import { z } from 'zod';
import type { Dict } from './i18n';

export const PHONE_RE = /^(\+?970|\+?972|0)?5\d{8}$/;
export const PASSWORD_RE = /(?=.*[A-Za-z])(?=.*\d)/;

export const loginSchema = (d: Dict) => z.object({
  email: z.string().min(1, d.required).email(d.invalidEmail),
  password: z.string().min(1, d.required),
});

export const registerSchema = (d: Dict) => z.object({
  fullName: z.string().trim().min(3, d.required).max(100),
  email: z.string().min(1, d.required).email(d.invalidEmail),
  phone: z.string().trim().regex(PHONE_RE, d.phoneRule).or(z.literal('')).optional(),
  password: z.string().min(8, d.passwordRule).regex(PASSWORD_RE, d.passwordRule),
});

export const serviceSchema = (d: Dict) => z.object({
  name: z.string().trim().min(2, d.required).max(120),
  category: z.string().trim().max(60).optional(),
  description: z.string().max(1000).optional(),
  durationMinutes: z.coerce.number<string | number>().int().min(5).max(480),
  price: z.coerce.number<string | number>().min(0).max(100000),
  isActive: z.boolean(),
});

export const userSchema = (d: Dict, isNew: boolean) => z.object({
  fullName: z.string().trim().min(3, d.required).max(100),
  email: z.string().min(1, d.required).email(d.invalidEmail),
  phone: z.string().trim().regex(PHONE_RE, d.phoneRule).or(z.literal('')).optional(),
  password: isNew ? z.string().min(8, d.passwordRule).regex(PASSWORD_RE, d.passwordRule) : z.string().optional(),
  role: z.enum(['admin', 'provider', 'client']),
  specialty: z.string().max(100).optional(),
  isActive: z.boolean(),
  serviceIds: z.array(z.number()),
});

export const quickClientSchema = (d: Dict) => z.object({
  fullName: z.string().trim().min(3, d.required).max(100),
  email: z.string().min(1, d.required).email(d.invalidEmail),
  phone: z.string().trim().regex(PHONE_RE, d.phoneRule).or(z.literal('')).optional(),
});

export const newPasswordSchema = (d: Dict) => z.object({
  newPassword: z.string().min(8, d.passwordRule).regex(PASSWORD_RE, d.passwordRule),
  confirm: z.string().min(1, d.required),
}).refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: d.passwordsDontMatch });
