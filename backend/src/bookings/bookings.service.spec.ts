import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { NavbatStore } from '../database/navbat-store';
import { BookingsService } from './bookings.service';

describe('BookingsService', () => {
  let store: NavbatStore;
  let service: BookingsService;

  beforeEach(async () => {
    delete process.env.DATABASE_URL;
    store = new NavbatStore();
    await store.onModuleInit();
    service = new BookingsService(store);
  });

  afterEach(async () => {
    await store.onModuleDestroy();
  });

  it('calculates available slots from seeded Tashkent schedule', async () => {
    const slots = await service.getAvailableSlots(
      1,
      '2026-12-20',
      3,
      new Date('2026-12-11T05:00:00.000Z'),
    );

    // Sun 10:00-18:00; 11:30-12:00 & 15:00-16:00 booked; 60m combo excludes 11:00, 11:30, 14:30, 15:00, 15:30, 17:30
    expect(slots).toEqual(['10:00', '10:30', '12:00', '12:30', '13:00', '13:30', '14:00', '16:00', '16:30', '17:00']);
  });

  it('throws 404 when staff or service is missing', async () => {
    await expect(service.getAvailableSlots(999, '2026-12-20', 3)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('creates a booking and rejects double-booking with 409 Conflict', async () => {
    const now = new Date('2026-12-11T05:00:00.000Z');
    const created = await service.createBooking(
      {
        businessId: 1,
        staffId: 1,
        serviceId: 3,
        customerName: 'Anvarbek Karimov',
        customerPhone: '+998901234567',
        bookingDate: '2026-12-20',
        startTime: '10:00',
      },
      now,
    );

    expect(created.bookingCode).toMatch(/^NVB-\d{4}$/);
    expect(created.endTime).toBe('11:00');

    await expect(
      service.createBooking(
        {
          businessId: 1,
          staffId: 1,
          serviceId: 1,
          customerName: 'Second Client',
          customerPhone: '+998901112233',
          bookingDate: '2026-12-20',
          startTime: '10:30',
        },
        now,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects booking on day off with 400 BadRequest', async () => {
    await expect(
      service.createBooking(
        {
          businessId: 1,
          staffId: 1,
          serviceId: 1,
          customerName: 'Day Off Client',
          customerPhone: '+998901234567',
          bookingDate: '2026-12-21', // Monday (Azizbek day off)
          startTime: '10:00',
        },
        new Date('2026-12-11T05:00:00.000Z'),
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
