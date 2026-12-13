import { calculateAvailableSlots } from './slot-calculator.js';

describe('calculateAvailableSlots', () => {
  it('excludes slots at the end of the working day when the service duration does not fit', () => {
    const slots = calculateAvailableSlots({
      date: '2026-12-20',
      workingHours: {
        isWorking: true,
        startTime: '09:00',
        endTime: '12:00',
      },
      serviceDurationMinutes: 60,
      slotStepMinutes: 30,
      existingBookings: [],
      currentDate: '2026-12-11',
      currentTimeMinutes: 10 * 60,
    });

    // 11:30 + 60m = 12:30 (> 12:00), so 11:00 is the last valid slot
    expect(slots).toEqual(['09:00', '09:30', '10:00', '10:30', '11:00']);
  });

  it('allows back-to-back bookings without leaving unnecessary buffer gaps', () => {
    const slots = calculateAvailableSlots({
      date: '2026-12-20',
      workingHours: {
        isWorking: true,
        startTime: '09:00',
        endTime: '12:00',
      },
      serviceDurationMinutes: 30,
      slotStepMinutes: 30,
      existingBookings: [
        { startTime: '09:30', endTime: '10:00' },
        { startTime: '10:00', endTime: '10:30' },
        { startTime: '11:00', endTime: '11:30' },
      ],
      currentDate: '2026-12-11',
      currentTimeMinutes: 9 * 60,
    });

    expect(slots).toEqual(['09:00', '10:30', '11:30']);
  });

  it('returns an empty array on a day off or when the day is fully booked', () => {
    const dayOffSlots = calculateAvailableSlots({
      date: '2026-12-20',
      workingHours: {
        isWorking: false,
        startTime: '09:00',
        endTime: '18:00',
      },
      serviceDurationMinutes: 30,
      existingBookings: [],
      currentDate: '2026-12-11',
      currentTimeMinutes: 9 * 60,
    });

    const fullyBookedSlots = calculateAvailableSlots({
      date: '2026-12-20',
      workingHours: {
        isWorking: true,
        startTime: '09:00',
        endTime: '11:00',
      },
      serviceDurationMinutes: 30,
      existingBookings: [
        { startTime: '09:00', endTime: '10:00' },
        { startTime: '10:00', endTime: '11:00' },
      ],
      currentDate: '2026-12-11',
      currentTimeMinutes: 9 * 60,
    });

    expect(dayOffSlots).toEqual([]);
    expect(fullyBookedSlots).toEqual([]);
  });

  it('excludes elapsed slots on the current day and all slots on past dates', () => {
    const todaySlots = calculateAvailableSlots({
      date: '2026-12-11',
      workingHours: {
        isWorking: true,
        startTime: '09:00',
        endTime: '13:00',
      },
      serviceDurationMinutes: 30,
      slotStepMinutes: 30,
      existingBookings: [],
      currentDate: '2026-12-11',
      currentTimeMinutes: 11 * 60 + 15, // 11:15
    });

    const pastDateSlots = calculateAvailableSlots({
      date: '2026-12-10',
      workingHours: {
        isWorking: true,
        startTime: '09:00',
        endTime: '18:00',
      },
      serviceDurationMinutes: 30,
      existingBookings: [],
      currentDate: '2026-12-11',
      currentTimeMinutes: 11 * 60 + 15,
    });

    expect(todaySlots).toEqual(['11:30', '12:00', '12:30']);
    expect(pastDateSlots).toEqual([]);
  });

  it('rejects gaps between bookings that are shorter than the requested service duration', () => {
    const slots = calculateAvailableSlots({
      date: '2026-12-20',
      workingHours: {
        isWorking: true,
        startTime: '09:00',
        endTime: '14:00',
      },
      serviceDurationMinutes: 60,
      slotStepMinutes: 30,
      existingBookings: [
        { startTime: '09:00', endTime: '10:00' },
        // 30-min gap: 10:00 - 10:30 (too short for a 60-min service)
        { startTime: '10:30', endTime: '11:30' },
        // 90-min gap: 11:30 - 13:00 (fits 11:30 and 12:00)
        { startTime: '13:00', endTime: '14:00' },
      ],
      currentDate: '2026-12-11',
      currentTimeMinutes: 9 * 60,
    });

    expect(slots).toEqual(['11:30', '12:00']);
  });

  it('respects staff lunch breaks and Asia/Tashkent timezone conversion', () => {
    // 2026-12-11T07:20:00Z == 12:20 in Asia/Tashkent (UTC+5)
    const nowUtc = new Date('2026-12-11T07:20:00.000Z');
    const slots = calculateAvailableSlots({
      date: '2026-12-11',
      workingHours: {
        isWorking: true,
        startTime: '09:00',
        endTime: '15:30',
        breakStart: '13:00',
        breakEnd: '14:00',
      },
      serviceDurationMinutes: 30,
      slotStepMinutes: 30,
      existingBookings: [{ startTime: '14:00', endTime: '14:30' }],
      timezone: 'Asia/Tashkent',
      now: nowUtc,
    });

    // Elapsed <= 12:20 removed; 13:00 & 13:30 in break; 14:00 booked -> 12:30, 14:30, 15:00
    expect(slots).toEqual(['12:30', '14:30', '15:00']);
  });
});
