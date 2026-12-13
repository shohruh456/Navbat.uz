import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { getCurrentDateTimeInTimezone } from '../common/utils/slot-calculator';
import { BookingStatus, UserRole } from '../database/entities';
import { NavbatStore } from '../database/navbat-store';
import {
  CreateServiceDto,
  CreateStaffDto,
  UpdateServiceDto,
  UpdateStaffDto,
  UpsertWorkingHoursDto,
} from './dashboard.dto';

@Controller('api/dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OWNER, UserRole.STAFF)
export class DashboardController {
  constructor(private readonly store: NavbatStore) {}

  private async resolveBusiness(userId: number) {
    const business = await this.store.findBusinessByOwnerId(userId);
    if (!business) {
      throw new NotFoundException('No business associated with this account');
    }
    return business;
  }

  @Get('bookings')
  async getBookings(
    @Req() req: { user: { id: number } },
    @Query('date') date?: string,
  ) {
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException('date must be in YYYY-MM-DD format');
    }
    const business = await this.resolveBusiness(req.user.id);
    return this.store.listBusinessBookings(business.id, date);
  }

  @Get('stats')
  async getStats(@Req() req: { user: { id: number } }) {
    const business = await this.resolveBusiness(req.user.id);
    const today = getCurrentDateTimeInTimezone(new Date(), business.timezone).date;
    const [todayBookings, allBookings, activeStaff] = await Promise.all([
      this.store.listBusinessBookings(business.id, today),
      this.store.listBusinessBookings(business.id),
      this.store.listStaffByBusiness(business.id, true),
    ]);

    const activeToday = todayBookings.filter(
      (b) => b.status !== BookingStatus.CANCELLED,
    );
    const expectedRevenueUzs = activeToday.reduce((sum, b) => sum + b.priceUzs, 0);

    const serviceCounts = new Map<string, number>();
    for (const booking of allBookings) {
      if (booking.status !== BookingStatus.CANCELLED) {
        serviceCounts.set(
          booking.serviceTitle,
          (serviceCounts.get(booking.serviceTitle) ?? 0) + 1,
        );
      }
    }

    let topService = 'No bookings yet';
    let maxCount = 0;
    for (const [title, count] of serviceCounts.entries()) {
      if (count > maxCount) {
        maxCount = count;
        topService = title;
      }
    }

    return {
      date: today,
      businessName: business.name,
      businessSlug: business.slug,
      totalBookingsToday: activeToday.length,
      expectedRevenueUzs,
      activeStaffCount: activeStaff.length,
      topService,
    };
  }

  // --- Staff CRUD & Working Hours ---
  @Get('staff')
  async listStaff(@Req() req: { user: { id: number } }) {
    const business = await this.resolveBusiness(req.user.id);
    const staffList = await this.store.listStaffByBusiness(business.id, false);
    const withHours = await Promise.all(
      staffList.map(async (member) => ({
        ...member,
        workingHours: await this.store.getWorkingHoursForStaff(member.id),
      })),
    );
    return withHours;
  }

  @Post('staff')
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.CREATED)
  async createStaff(
    @Req() req: { user: { id: number } },
    @Body() dto: CreateStaffDto,
  ) {
    const business = await this.resolveBusiness(req.user.id);
    return this.store.createStaff({
      businessId: business.id,
      name: dto.name.trim(),
      specialty: dto.specialty.trim(),
      avatarUrl: dto.avatarUrl ?? null,
      isActive: true,
      slotStepMinutes: dto.slotStepMinutes ?? 30,
    });
  }

  @Patch('staff/:id')
  @Roles(UserRole.OWNER)
  async updateStaff(
    @Req() req: { user: { id: number } },
    @Param('id', ParseIntPipe) staffId: number,
    @Body() dto: UpdateStaffDto,
  ) {
    const business = await this.resolveBusiness(req.user.id);
    return this.store.updateStaff(staffId, business.id, dto);
  }

  @Delete('staff/:id')
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteStaff(
    @Req() req: { user: { id: number } },
    @Param('id', ParseIntPipe) staffId: number,
  ) {
    const business = await this.resolveBusiness(req.user.id);
    await this.store.deleteStaff(staffId, business.id);
  }

  @Put('staff/:id/working-hours')
  @Roles(UserRole.OWNER, UserRole.STAFF)
  async updateWorkingHours(
    @Req() req: { user: { id: number } },
    @Param('id', ParseIntPipe) staffId: number,
    @Body() dto: UpsertWorkingHoursDto,
  ) {
    const business = await this.resolveBusiness(req.user.id);
    const member = await this.store.findStaffById(staffId);
    if (!member || member.businessId !== business.id) {
      throw new NotFoundException(`Staff #${staffId} not found`);
    }
    return this.store.upsertWorkingHours(
      staffId,
      dto.hours.map((h) => ({
        dayOfWeek: h.dayOfWeek,
        startTime: h.startTime,
        endTime: h.endTime,
        breakStart: h.breakStart ?? null,
        breakEnd: h.breakEnd ?? null,
        isDayOff: h.isDayOff,
      })),
    );
  }

  // --- Services CRUD ---
  @Get('services')
  async listServices(@Req() req: { user: { id: number } }) {
    const business = await this.resolveBusiness(req.user.id);
    return this.store.listServicesByBusiness(business.id, false);
  }

  @Post('services')
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.CREATED)
  async createService(
    @Req() req: { user: { id: number } },
    @Body() dto: CreateServiceDto,
  ) {
    const business = await this.resolveBusiness(req.user.id);
    return this.store.createService({
      businessId: business.id,
      title: dto.title.trim(),
      durationMinutes: dto.durationMinutes,
      priceUzs: dto.priceUzs,
      isActive: true,
    });
  }

  @Patch('services/:id')
  @Roles(UserRole.OWNER)
  async updateService(
    @Req() req: { user: { id: number } },
    @Param('id', ParseIntPipe) serviceId: number,
    @Body() dto: UpdateServiceDto,
  ) {
    const business = await this.resolveBusiness(req.user.id);
    return this.store.updateService(serviceId, business.id, dto);
  }

  @Delete('services/:id')
  @Roles(UserRole.OWNER)
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteService(
    @Req() req: { user: { id: number } },
    @Param('id', ParseIntPipe) serviceId: number,
  ) {
    const business = await this.resolveBusiness(req.user.id);
    await this.store.deleteService(serviceId, business.id);
  }
}
