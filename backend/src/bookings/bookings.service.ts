import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  calculateAvailableSlots,
  getWeekdayFromDate,
  isValidCalendarDate,
} from '../common/utils/slot-calculator';
import { BookingStatus } from '../database/entities';
import { NavbatStore } from '../database/navbat-store';
import { CreateBookingDto } from './bookings.dto';

@Injectable()
export class BookingsService {
  constructor(private readonly store: NavbatStore) {}

  async getAvailableSlots(
    staffId: number,
    date: string,
    serviceId: number,
    now: Date = new Date(),
  ): Promise<string[]> {
    const staff = await this.store.findStaffById(staffId);
    if (!staff || !staff.isActive) {
      throw new NotFoundException(`Staff member #${staffId} was not found`);
    }

    const service = await this.store.findServiceById(serviceId);
    if (!service || !service.isActive || service.businessId !== staff.businessId) {
      throw new NotFoundException(
        `Service #${serviceId} is not available for staff #${staffId}`,
      );
    }

    if (!isValidCalendarDate(date)) {
      return [];
    }

    const business = await this.store.findBusinessById(staff.businessId);
    const weekday = getWeekdayFromDate(date);
    const workingHours = await this.store.getWorkingHourForWeekday(staffId, weekday);
    const existingBookings = await this.store.getBookingsForStaffDate(staffId, date);

    return calculateAvailableSlots({
      date,
      workingHours: workingHours
        ? {
            isDayOff: workingHours.isDayOff,
            startTime: workingHours.startTime,
            endTime: workingHours.endTime,
            breakStart: workingHours.breakStart,
            breakEnd: workingHours.breakEnd,
          }
        : null,
      serviceDurationMinutes: service.durationMinutes,
      existingBookings: existingBookings.map((b) => ({
        startTime: b.startTime,
        endTime: b.endTime,
        status: b.status,
      })),
      slotStepMinutes: staff.slotStepMinutes,
      leadTimeBufferMinutes: 15,
      timezone: business?.timezone ?? 'Asia/Tashkent',
      now,
    });
  }

  async createBooking(dto: CreateBookingDto, now: Date = new Date()) {
    if (!isValidCalendarDate(dto.bookingDate)) {
      throw new BadRequestException(`Invalid calendar date "${dto.bookingDate}"`);
    }

    const business = await this.store.findBusinessById(dto.businessId);
    if (!business) {
      throw new NotFoundException(`Business #${dto.businessId} was not found`);
    }

    const staff = await this.store.findStaffById(dto.staffId);
    if (!staff || !staff.isActive || staff.businessId !== dto.businessId) {
      throw new NotFoundException(
        `Staff #${dto.staffId} does not belong to business #${dto.businessId}`,
      );
    }

    const service = await this.store.findServiceById(dto.serviceId);
    if (!service || !service.isActive || service.businessId !== dto.businessId) {
      throw new NotFoundException(
        `Service #${dto.serviceId} does not belong to business #${dto.businessId}`,
      );
    }

    const weekday = getWeekdayFromDate(dto.bookingDate);
    const workingHours = await this.store.getWorkingHourForWeekday(dto.staffId, weekday);

    const scheduleValidSlots = calculateAvailableSlots({
      date: dto.bookingDate,
      workingHours: workingHours
        ? {
            isDayOff: workingHours.isDayOff,
            startTime: workingHours.startTime,
            endTime: workingHours.endTime,
            breakStart: workingHours.breakStart,
            breakEnd: workingHours.breakEnd,
          }
        : null,
      serviceDurationMinutes: service.durationMinutes,
      existingBookings: [],
      slotStepMinutes: staff.slotStepMinutes,
      leadTimeBufferMinutes: 15,
      timezone: business.timezone,
      now,
    });

    if (!scheduleValidSlots.includes(dto.startTime)) {
      throw new BadRequestException(
        `Time slot ${dto.startTime} on ${dto.bookingDate} is outside working hours, during break, or past the 15-minute lead-time cutoff`,
      );
    }

    return this.store.createBookingTransactional({
      businessId: dto.businessId,
      staffId: dto.staffId,
      serviceId: dto.serviceId,
      customerName: dto.customerName.trim(),
      customerPhone: dto.customerPhone.trim(),
      bookingDate: dto.bookingDate,
      startTime: dto.startTime,
      durationMinutes: service.durationMinutes,
    });
  }

  async updateStatus(bookingId: number, ownerId: number, status: BookingStatus) {
    const business = await this.store.findBusinessByOwnerId(ownerId);
    if (!business) {
      throw new NotFoundException('No business found for current user');
    }
    return this.store.updateBookingStatus(bookingId, business.id, status);
  }
}
