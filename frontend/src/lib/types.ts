export type Role = 'admin' | 'provider' | 'client';
export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type InvoiceStatus = 'unpaid' | 'paid' | 'void';

export interface User {
  id: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: Role;
  specialty: string | null;
  isActive: boolean;
  mustChangePassword?: boolean;
  services?: Service[];
  createdAt: string;
}

export interface Service {
  id: number;
  name: string;
  description: string | null;
  category: string;
  durationMinutes: number;
  price: number;
  isActive: boolean;
}

export interface Availability { id: number; dayOfWeek: number; startTime: string; endTime: string }

export interface Invoice {
  id: number;
  number: string;
  total: number;
  currency: string;
  status: InvoiceStatus;
  issuedAt: string;
  paidAt: string | null;
  client?: User;
  appointment?: Appointment;
}

export interface Appointment {
  id: number;
  startAt: string;
  endAt: string;
  status: AppointmentStatus;
  notes: string | null;
  cancelReason: string | null;
  client: User;
  provider: User;
  service: Service;
  invoice?: Invoice | null;
}

export interface Preferences {
  theme: 'light' | 'dark';
  language: 'ar' | 'en';
  fontSize: 'sm' | 'md' | 'lg';
  itemsPerPage: number;
  emailNotifications: boolean;
}

export interface AppNotification {
  _id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  emailStatus: string;
  translations?: Record<'ar' | 'en', { title: string; message: string }>;
  createdAt: string;
}

export interface PageMeta { page: number; limit: number; total: number; totalPages: number; unread?: number }
export interface Paged<T> { data: T[]; meta: PageMeta }

export interface ImportResult {
  dryRun: boolean;
  totalRows: number;
  valid: number;
  invalid: { row: number; errors: string[] }[];
  duplicateRows?: number[];
  preview?: Record<string, unknown>[];
  created?: number;
}
