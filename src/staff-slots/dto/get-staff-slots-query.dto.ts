import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Min,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';
import { getDayOfWeekFromDateString } from '../slot-calculator.js';

export function IsCalendarDate(validationOptions?: ValidationOptions) {
  return (object: object, propertyName: string) => {
    registerDecorator({
      name: 'isCalendarDate',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string') {
            return false;
          }
          try {
            getDayOfWeekFromDateString(value);
            return true;
          } catch {
            return false;
          }
        },
        defaultMessage() {
          return '$property must be a valid calendar date in YYYY-MM-DD format';
        },
      },
    });
  };
}

export class GetStaffSlotsQueryDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'date must be in YYYY-MM-DD format',
  })
  @IsCalendarDate()
  date!: string;

  @Type(() => Number)
  @IsInt({ message: 'serviceId must be an integer' })
  @Min(1, { message: 'serviceId must be a positive integer' })
  serviceId!: number;
}
