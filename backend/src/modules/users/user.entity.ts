import {
  Column, CreateDateColumn, Entity, JoinTable, ManyToMany, OneToMany,
  PrimaryGeneratedColumn, UpdateDateColumn,
} from 'typeorm';
import { Role } from '../../common/enums/role.enum';
import { ServiceItem } from '../catalog/service-item.entity';
import { Availability } from '../schedules/availability.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ length: 100 })
  fullName: string;

  @Column({ unique: true, length: 150 })
  email: string;

  @Column({ select: false })
  passwordHash: string;

  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string | null;

  @Column({ type: 'enum', enum: Role, default: Role.CLIENT })
  role: Role;

  @Column({ type: 'varchar', length: 100, nullable: true })
  specialty: string | null;

  @Column({ default: true })
  isActive: boolean;

  @Column({ default: false })
  mustChangePassword: boolean;

  @ManyToMany(() => ServiceItem, (s) => s.providers)
  @JoinTable({
    name: 'provider_services',
    joinColumn: { name: 'providerId' },
    inverseJoinColumn: { name: 'serviceId' },
  })
  services: ServiceItem[];

  @OneToMany(() => Availability, (a) => a.provider)
  availabilities: Availability[];

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
