import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { StaffEntity } from './staff.entity';

@Entity('working_hours')
@Unique(['staffId', 'dayOfWeek'])
export class WorkingHourEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'staff_id', type: 'int' })
  staffId!: number;

  @ManyToOne(() => StaffEntity, (staff) => staff.workingHours, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'staff_id' })
  staff!: StaffEntity;

  @Column({ name: 'day_of_week', type: 'smallint' })
  dayOfWeek!: number;

  @Column({ name: 'start_time', type: 'time', default: '09:00' })
  startTime!: string;

  @Column({ name: 'end_time', type: 'time', default: '18:00' })
  endTime!: string;

  @Column({ name: 'break_start', type: 'time', nullable: true })
  breakStart!: string | null;

  @Column({ name: 'break_end', type: 'time', nullable: true })
  breakEnd!: string | null;

  @Column({ name: 'is_day_off', type: 'boolean', default: false })
  isDayOff!: boolean;
}
