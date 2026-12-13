import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { BookingStatus, UserRole } from '../database/entities';
import { NavbatStore } from '../database/navbat-store';

export class CreateBusinessAdminDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @IsString()
  @Matches(/^[a-z0-9-]+$/, {
    message: 'slug must contain only lowercase letters, numbers, and hyphens',
  })
  slug!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  address!: string;

  @IsString()
  @Matches(/^\+998[0-9]{9}$/, {
    message: 'phone must follow Uzbekistan format +998XXXXXXXXX',
  })
  phone!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  ownerId?: number;
}

export class UpdateUserRoleDto {
  @IsEnum(UserRole)
  role!: UserRole;
}

export class AdminBookingStatusDto {
  @IsEnum(BookingStatus)
  status!: BookingStatus;
}

@Controller('api/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminController {
  constructor(private readonly store: NavbatStore) {}

  @Get('overview')
  getOverview() {
    return this.store.getAdminOverview();
  }

  @Post('businesses')
  @HttpCode(HttpStatus.CREATED)
  createBusiness(
    @Body() dto: CreateBusinessAdminDto,
    @Req() req: { user: { id: number } },
  ) {
    return this.store.createBusinessAdmin({
      name: dto.name.trim(),
      slug: dto.slug.trim().toLowerCase(),
      address: dto.address.trim(),
      phone: dto.phone.trim(),
      ownerId: dto.ownerId ?? req.user.id,
    });
  }

  @Patch('users/:id/role')
  updateUserRole(
    @Param('id', ParseIntPipe) userId: number,
    @Body() dto: UpdateUserRoleDto,
  ) {
    return this.store.updateUserRole(userId, dto.role);
  }

  @Patch('bookings/:id/status')
  updateBookingStatus(
    @Param('id', ParseIntPipe) bookingId: number,
    @Body() dto: AdminBookingStatusDto,
  ) {
    return this.store.updateAnyBookingStatus(bookingId, dto.status);
  }
}
