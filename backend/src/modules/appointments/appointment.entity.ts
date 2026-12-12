import {
  Column, CreateDateColumn, Entity, Index, ManyToOne, OneToOne,
  PrimaryGeneratedColumn, UpdateDateColumn,
} from 'typeorm';
import { AppointmentStatus } from '../../common/enums/appointment-status.enum';
import { ServiceItem } from '../catalog/service-item.entity';
import { Invoice } from '../invoices/invoice.entity';
import { User } from '../users/user.entity';

@Entity('appointments')
@Index(['provider', 'startAt'])
export class Appointment {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  client: User;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  provider: User;

  @ManyToOne(() => ServiceItem, { nullable: false, onDelete: 'RESTRICT' })
  service: ServiceItem;

  @Column({ type: 'timestamptz' })
  startAt: Date;

  @Column({ type: 'timestamptz' })
  endAt: Date;

  @Column({ type: 'enum', enum: AppointmentStatus, default: AppointmentStatus.PENDING })
  status: AppointmentStatus;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  cancelReason: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  reminderSentAt: Date | null;

  @OneToOne(() => Invoice, (i) => i.appointment)
  invoice?: Invoice;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
