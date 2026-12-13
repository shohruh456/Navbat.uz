import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { BookingStatus } from '../database/entities';

export class GetSlotsQueryDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  date!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  serviceId!: number;
}

export class CreateBookingDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  businessId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  staffId!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  serviceId!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  customerName!: string;

  @IsString()
  @Matches(/^\+998[0-9]{9}$/, {
    message: 'customerPhone must follow Uzbekistan format +998XXXXXXXXX',
  })
  customerPhone!: string;

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'bookingDate must be in YYYY-MM-DD format',
  })
  bookingDate!: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'startTime must be in HH:mm format',
  })
  startTime!: string;
}

export class UpdateBookingStatusDto {
  @IsEnum(BookingStatus)
  status!: BookingStatus;
}
