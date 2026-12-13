import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { UserRole } from '../database/entities';
import {
  CreateBookingDto,
  GetSlotsQueryDto,
  UpdateBookingStatusDto,
} from './bookings.dto';
import { BookingsService } from './bookings.service';

@Controller('api')
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Get('staff/:id/slots')
  @HttpCode(HttpStatus.OK)
  getStaffSlots(
    @Param('id', ParseIntPipe) staffId: number,
    @Query() query: GetSlotsQueryDto,
  ) {
    if (staffId < 1) {
      throw new BadRequestException('staff id must be positive');
    }
    return this.bookingsService.getAvailableSlots(
      staffId,
      query.date,
      query.serviceId,
    );
  }

  @Post('bookings')
  @HttpCode(HttpStatus.CREATED)
  createBooking(@Body() dto: CreateBookingDto) {
    return this.bookingsService.createBooking(dto);
  }

  @Patch('bookings/:id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.OWNER, UserRole.STAFF)
  @HttpCode(HttpStatus.OK)
  updateStatus(
    @Param('id', ParseIntPipe) bookingId: number,
    @Body() dto: UpdateBookingStatusDto,
    @Req() req: { user: { id: number } },
  ) {
    return this.bookingsService.updateStatus(bookingId, req.user.id, dto.status);
  }
}
