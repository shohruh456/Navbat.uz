import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  MockAuthGuard,
  Roles,
  type AuthenticatedRequest,
} from './auth.guard.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { GetStaffSlotsQueryDto } from './dto/get-staff-slots-query.dto.js';
import { UpdateWorkingHoursDto } from './dto/update-working-hours.dto.js';
import { StaffSlotsService } from './staff-slots.service.js';

@Controller('api/staff')
@UseGuards(MockAuthGuard)
export class StaffSlotsController {
  constructor(private readonly staffSlotsService: StaffSlotsService) {}

  @Get()
  @HttpCode(HttpStatus.OK)
  listStaff() {
    return this.staffSlotsService.listStaff();
  }

  @Get(':id/slots')
  @HttpCode(HttpStatus.OK)
  getAvailableSlots(
    @Param('id', ParseIntPipe) staffId: number,
    @Query() query: GetStaffSlotsQueryDto,
  ): Promise<string[]> {
    if (staffId < 1) {
      throw new BadRequestException('id must be a positive integer');
    }
    return this.staffSlotsService.getAvailableSlots(
      staffId,
      query.date,
      query.serviceId,
    );
  }

  @Post(':id/bookings')
  @HttpCode(HttpStatus.CREATED)
  createBooking(
    @Param('id', ParseIntPipe) staffId: number,
    @Body() dto: CreateBookingDto,
    @Req() req: AuthenticatedRequest,
  ) {
    if (staffId < 1) {
      throw new BadRequestException('id must be a positive integer');
    }
    return this.staffSlotsService.createBooking(
      staffId,
      dto,
      req.user?.id ?? null,
    );
  }

  @Put(':id/working-hours')
  @Roles('owner', 'staff')
  @HttpCode(HttpStatus.OK)
  updateWorkingHours(
    @Param('id', ParseIntPipe) staffId: number,
    @Body() dto: UpdateWorkingHoursDto,
  ) {
    if (staffId < 1) {
      throw new BadRequestException('id must be a positive integer');
    }
    return this.staffSlotsService.updateWorkingHours(staffId, dto);
  }
}
