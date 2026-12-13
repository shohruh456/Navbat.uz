import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  calculateAvailableSlots,
  formatMinutesToTime,
  getDayOfWeekFromDateString,
  parseTimeToMinutes,
  type WorkingHoursWindow,
} from './slot-calculator.js';
import {
  StaffSlotsRepository,
  type BookingRecord,
  type StaffWithServices,
} from './staff-slots.repository.js';
import { CreateBookingDto } from './dto/create-booking.dto.js';
import { UpdateWorkingHoursDto } from './dto/update-working-hours.dto.js';

@Injectable()
export class StaffSlotsService {
  constructor(private readonly repository: StaffSlotsRepository) {}

  async listStaff(): Promise<StaffWithServices[]> {
    return this.repository.listStaffWithServices();
  }

  async getAvailableSlots(
    staffId: number,
    date: string,
    serviceId: number,
    now: Date = new Date(),
  ): Promise<string[]> {
    const staff = await this.repository.findStaffById(staffId);
    if (!staff) {
      throw new NotFoundException(`Staff member #${staffId} was not found`);
    }

    const service = await this.repository.findServiceForStaff(staffId, serviceId);
    if (!service) {
      throw new NotFoundException(
        `Service #${serviceId} is not available for staff member #${staffId}`,
      );
    }

    const dayOfWeek = getDayOfWeekFromDateString(date);
    const workingHours = await this.repository.getWorkingHoursForDate(
      staffId,
      date,
      dayOfWeek,
    );

    if (!workingHours || !workingHours.isWorking) {
      return [];
    }

    const existingBookings = await this.repository.getActiveBookingsForDate(
      staffId,
      date,
    );

    return calculateAvailableSlots({
      date,
      workingHours,
      serviceDurationMinutes: service.durationMinutes,
      existingBookings,
      slotStepMinutes: staff.slotStepMinutes,
      timezone: staff.timezone,
      now,
    });
  }

  async createBooking(
    staffId: number,
    dto: CreateBookingDto,
    customerId: number | null,
    now: Date = new Date(),
  ): Promise<BookingRecord> {
    const staff = await this.repository.findStaffById(staffId);
    if (!staff) {
      throw new NotFoundException(`Staff member #${staffId} was not found`);
    }

    const service = await this.repository.findServiceForStaff(staffId, dto.serviceId);
    if (!service) {
      throw new NotFoundException(
        `Service #${dto.serviceId} is not available for staff member #${staffId}`,
      );
    }

    const dayOfWeek = getDayOfWeekFromDateString(dto.date);
    const workingHours = await this.repository.getWorkingHoursForDate(
      staffId,
      dto.date,
      dayOfWeek,
    );

    if (!workingHours || !workingHours.isWorking) {
      throw new BadRequestException(`Staff member #${staffId} is not working on ${dto.date}`);
    }

    // Check slot against working hours & elapsed time first (400 if invalid/past/outside hours),
    // then against existing bookings (409 Conflict if taken).
    const availableWithoutBookings = calculateAvailableSlots({
      date: dto.date,
      workingHours,
      serviceDurationMinutes: service.durationMinutes,
      existingBookings: [],
      slotStepMinutes: staff.slotStepMinutes,
      timezone: staff.timezone,
      now,
    });

    if (!availableWithoutBookings.includes(dto.startTime)) {
      throw new BadRequestException(
        `Start time ${dto.startTime} on ${dto.date} is outside working hours, in the past, or cannot fit ${service.durationMinutes} minutes`,
      );
    }

    const startMinutes = parseTimeToMinutes(dto.startTime);
    const endTime = formatMinutesToTime(startMinutes + service.durationMinutes);

    return this.repository.createBooking({
      staffId,
      serviceId: dto.serviceId,
      customerId,
      customerName: dto.customerName.trim(),
      customerPhone: dto.customerPhone?.trim() ?? null,
      date: dto.date,
      startTime: dto.startTime,
      endTime,
    });
  }

  async updateWorkingHours(
    staffId: number,
    dto: UpdateWorkingHoursDto,
  ): Promise<WorkingHoursWindow> {
    const staff = await this.repository.findStaffById(staffId);
    if (!staff) {
      throw new NotFoundException(`Staff member #${staffId} was not found`);
    }

    const startMin = parseTimeToMinutes(dto.startTime);
    const endMin = parseTimeToMinutes(dto.endTime);

    if (dto.isWorking && endMin <= startMin) {
      throw new BadRequestException('endTime must be strictly after startTime');
    }

    const hasBreakStart = Boolean(dto.breakStart);
    const hasBreakEnd = Boolean(dto.breakEnd);
    if (hasBreakStart !== hasBreakEnd) {
      throw new BadRequestException('Both breakStart and breakEnd must be provided together');
    }

    if (dto.breakStart && dto.breakEnd) {
      const breakStartMin = parseTimeToMinutes(dto.breakStart);
      const breakEndMin = parseTimeToMinutes(dto.breakEnd);
      if (breakEndMin <= breakStartMin || breakStartMin < startMin || breakEndMin > endMin) {
        throw new BadRequestException(
          'Break window must be valid and fall inside working hours',
        );
      }
    }

    return this.repository.upsertWorkingHours({
      staffId,
      dayOfWeek: dto.dayOfWeek,
      isWorking: dto.isWorking,
      startTime: dto.startTime,
      endTime: dto.endTime,
      breakStart: dto.breakStart ?? null,
      breakEnd: dto.breakEnd ?? null,
    });
  }
}
