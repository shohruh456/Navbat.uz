import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { MockAuthGuard } from './auth.guard.js';
import { StaffSlotsController } from './staff-slots.controller.js';
import { StaffSlotsRepository } from './staff-slots.repository.js';
import { StaffSlotsService } from './staff-slots.service.js';

describe('StaffSlotsController & StaffSlotsService', () => {
  let controller: StaffSlotsController;
  let guard: MockAuthGuard;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StaffSlotsController],
      providers: [StaffSlotsRepository, StaffSlotsService, MockAuthGuard],
    }).compile();

    controller = module.get(StaffSlotsController);
    guard = module.get(MockAuthGuard);
  });

  it('returns available slots for a working day (200)', async () => {
    const slots = await controller.getAvailableSlots(1, {
      date: '2026-12-20',
      serviceId: 3,
    });

    expect(slots).toEqual([
      '10:00',
      '10:30',
      '11:00',
      '12:30',
      '13:00',
      '13:30',
      '14:00',
      '16:00',
      '16:30',
      '17:00',
    ]);
  });

  it('returns empty array on staff day off', async () => {
    // Staff 2 is off on Sunday (2026-12-20)
    const slots = await controller.getAvailableSlots(2, {
      date: '2026-12-20',
      serviceId: 3,
    });
    expect(slots).toEqual([]);
  });

  it('throws NotFoundException (404) for unknown staff or unsupported service', async () => {
    await expect(
      controller.getAvailableSlots(999, { date: '2026-12-20', serviceId: 3 }),
    ).rejects.toThrow(NotFoundException);

    await expect(
      controller.getAvailableSlots(2, { date: '2026-12-20', serviceId: 4 }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws BadRequestException (400) for non-positive staff id or outside-hours booking', async () => {
    expect(() =>
      controller.getAvailableSlots(0, { date: '2026-12-20', serviceId: 3 }),
    ).toThrow(BadRequestException);

    await expect(
      controller.createBooking(
        1,
        {
          serviceId: 3,
          date: '2026-12-20',
          startTime: '17:30', // 17:30 + 60m exceeds 18:00
          customerName: 'Test User',
        },
        { user: { id: 1, role: 'owner' } } as never,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('creates a booking (201) and rejects overlapping booking with ConflictException (409)', async () => {
    const booking = await controller.createBooking(
      1,
      {
        serviceId: 3,
        date: '2026-12-20',
        startTime: '10:00',
        customerName: 'Jasur Alimov',
      },
      { user: { id: 1, role: 'owner' } } as never,
    );

    expect(booking.startTime).toBe('10:00');
    expect(booking.endTime).toBe('11:00');

    await expect(
      controller.createBooking(
        1,
        {
          serviceId: 1,
          date: '2026-12-20',
          startTime: '10:30',
          customerName: 'Overlap User',
        },
        { user: { id: 1, role: 'owner' } } as never,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('enforces 401 and 403 in MockAuthGuard', () => {
    const makeCtx = (
      headers: Record<string, string>,
      handler: unknown = Object.getOwnPropertyDescriptor(
        StaffSlotsController.prototype,
        'updateWorkingHours',
      )?.value,
    ) =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({ headers }),
        }),
        getHandler: () => handler,
        getClass: () => StaffSlotsController,
      }) as never;

    expect(() =>
      guard.canActivate(makeCtx({ authorization: 'Bearer invalid' })),
    ).toThrow(UnauthorizedException);

    expect(() =>
      guard.canActivate(makeCtx({ 'x-mock-role': 'customer' })),
    ).toThrow(ForbiddenException);

    expect(guard.canActivate(makeCtx({}))).toBe(true);
  });
});
