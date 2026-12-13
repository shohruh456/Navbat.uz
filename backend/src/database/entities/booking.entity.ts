import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BusinessEntity } from './business.entity';
import { ServiceEntity } from './service.entity';
import { StaffEntity } from './staff.entity';

export enum BookingStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

@Entity('bookings')
export class BookingEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'business_id', type: 'int' })
  businessId!: number;

  @ManyToOne(() => BusinessEntity, (business) => business.bookings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'business_id' })
  business!: BusinessEntity;

  @Column({ name: 'staff_id', type: 'int' })
  staffId!: number;

  @ManyToOne(() => StaffEntity, (staff) => staff.bookings, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'staff_id' })
  staff!: StaffEntity;

  @Column({ name: 'service_id', type: 'int' })
  serviceId!: number;

  @ManyToOne(() => ServiceEntity, (service) => service.bookings, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'service_id' })
  service!: ServiceEntity;

  @Column({ name: 'customer_name', type: 'varchar', length: 150 })
  customerName!: string;

  @Column({ name: 'customer_phone', type: 'varchar', length: 20 })
  customerPhone!: string;

  @Column({ name: 'booking_code', type: 'varchar', length: 16, unique: true })
  bookingCode!: string;

  @Column({ name: 'booking_date', type: 'date' })
  bookingDate!: string;

  @Column({ name: 'start_time', type: 'time' })
  startTime!: string;

  @Column({ name: 'end_time', type: 'time' })
  endTime!: string;

  @Column({ type: 'varchar', length: 20, default: BookingStatus.CONFIRMED })
  status!: BookingStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
