import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BookingEntity } from './booking.entity';
import { ServiceEntity } from './service.entity';
import { StaffEntity } from './staff.entity';
import { UserEntity } from './user.entity';

@Entity('businesses')
export class BusinessEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 150 })
  name!: string;

  @Column({ type: 'varchar', length: 120, unique: true })
  slug!: string;

  @Column({ type: 'varchar', length: 255 })
  address!: string;

  @Column({ type: 'varchar', length: 20 })
  phone!: string;

  @Column({ type: 'varchar', length: 64, default: 'Asia/Tashkent' })
  timezone!: string;

  @Column({ name: 'owner_id', type: 'int' })
  ownerId!: number;

  @ManyToOne(() => UserEntity, (user) => user.businesses, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'owner_id' })
  owner!: UserEntity;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @OneToMany(() => StaffEntity, (staff) => staff.business)
  staff!: StaffEntity[];

  @OneToMany(() => ServiceEntity, (service) => service.business)
  services!: ServiceEntity[];

  @OneToMany(() => BookingEntity, (booking) => booking.business)
  bookings!: BookingEntity[];
}
