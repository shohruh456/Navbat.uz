import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class CreateStaffDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  specialty!: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(10)
  @Max(120)
  slotStepMinutes?: number;
}

export class UpdateStaffDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  specialty?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class WorkingHourEntryDto {
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(6)
  dayOfWeek!: number;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startTime!: string;

  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endTime!: string;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  breakStart?: string | null;

  @ValidateIf((_, value) => value !== undefined && value !== null)
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  breakEnd?: string | null;

  @IsBoolean()
  isDayOff!: boolean;
}

export class UpsertWorkingHoursDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => WorkingHourEntryDto)
  hours!: WorkingHourEntryDto[];
}

export class CreateServiceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;

  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(480)
  durationMinutes!: number;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceUzs!: number;
}

export class UpdateServiceDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  title?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(480)
  durationMinutes?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceUzs?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
