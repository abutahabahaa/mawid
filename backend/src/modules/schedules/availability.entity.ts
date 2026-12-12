import { Column, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../users/user.entity';

@Entity('availabilities')
@Index(['provider', 'dayOfWeek'])
export class Availability {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => User, (u) => u.availabilities, { onDelete: 'CASCADE', nullable: false })
  provider: User;

  @Column({ type: 'smallint' })
  dayOfWeek: number;

  @Column({ length: 5 })
  startTime: string;

  @Column({ length: 5 })
  endTime: string;
}
