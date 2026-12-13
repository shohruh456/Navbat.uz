import { calculateAvailableSlots } from './slot-calculator';

describe('calculateAvailableSlots', () => {
  const futureReferenceNow = new Date('2026-12-11T05:00:00.000Z'); // 10:00 Asia/Tashkent

  it('1. returns [] on a day off or invalid calendar date', () => {
    const dayOffSlots = calculateAvailableSlots({
      date: '2026-12-21',
      workingHours: {
        isDayOff: true,
        startTime: '09:00',
        endTime: '18:00',
      },
      serviceDurationMinutes: 30,
      existingBookings: [],
      now: futureReferenceNow,
    });

    const invalidDateSlots = calculateAvailableSlots({
      date: '2026-02-30',
      workingHours: {
        isDayOff: false,
        startTime: '09:00',
        endTime: '18:00',
      },
      serviceDurationMinutes: 30,
      existingBookings: [],
      now: futureReferenceNow,
    });

    expect(dayOffSlots).toEqual([]);
    expect(invalidDateSlots).toEqual([]);
  });

  it('2. excludes end-of-day slots when service duration exceeds closing time', () => {
    const slots = calculateAvailableSlots({
      date: '2026-12-20',
      workingHours: {
        isDayOff: false,
        startTime: '10:00',
        endTime: '13:00',
      },
      serviceDurationMinutes: 60,
      slotStepMinutes: 30,
      existingBookings: [],
      now: futureReferenceNow,
    });

    // 12:30 + 60m = 13:30 (> 13:00), so 12:00 is the last valid start time
    expect(slots).toEqual(['10:00', '10:30', '11:00', '11:30', '12:00']);
  });

  it('3. handles back-to-back bookings and ignores CANCELLED bookings', () => {
    const slots = calculateAvailableSlots({
      date: '2026-12-20',
      workingHours: {
        isDayOff: false,
        startTime: '09:00',
        endTime: '12:00',
      },
      serviceDurationMinutes: 30,
      existingBookings: [
        { startTime: '09:30', endTime: '10:00', status: 'CONFIRMED' },
        { startTime: '10:00', endTime: '10:30', status: 'PENDING' },
        { startTime: '10:30', endTime: '11:00', status: 'CANCELLED' },
        { startTime: '11:00', endTime: '11:30', status: 'CONFIRMED' },
      ],
      now: futureReferenceNow,
    });

    expect(slots).toEqual(['09:00', '10:30', '11:30']);
  });

  it('4. excludes lunch break intervals and slots whose duration overlaps the break', () => {
    const slots = calculateAvailableSlots({
      date: '2026-12-20',
      workingHours: {
        isDayOff: false,
        startTime: '11:30',
        endTime: '15:30',
        breakStart: '13:00',
        breakEnd: '14:00',
      },
      serviceDurationMinutes: 60,
      slotStepMinutes: 30,
      existingBookings: [],
      now: futureReferenceNow,
    });

    // 12:30 + 60m overlaps 13:00-14:00 break, so excluded; 14:00 & 14:30 fit after break
    expect(slots).toEqual(['11:30', '12:00', '14:00', '14:30']);
  });

  it('5. filters out past slots on today in Asia/Tashkent (UTC+5) using a 15-minute buffer', () => {
    // 2026-12-11T06:20:00Z == 11:20 in Asia/Tashkent (UTC+5)
    // With 15-min buffer: earliest allowed start is 11:35 -> 11:30 excluded, 12:00 included
    const tashkentNow = new Date('2026-12-11T06:20:00.000Z');

    const todaySlots = calculateAvailableSlots({
      date: '2026-12-11',
      workingHours: {
        isDayOff: false,
        startTime: '09:00',
        endTime: '13:30',
      },
      serviceDurationMinutes: 30,
      slotStepMinutes: 30,
      leadTimeBufferMinutes: 15,
      timezone: 'Asia/Tashkent',
      existingBookings: [],
      now: tashkentNow,
    });

    const pastDateSlots = calculateAvailableSlots({
      date: '2026-12-10',
      workingHours: {
        isDayOff: false,
        startTime: '09:00',
        endTime: '18:00',
      },
      serviceDurationMinutes: 30,
      existingBookings: [],
      now: tashkentNow,
    });

    expect(todaySlots).toEqual(['12:00', '12:30', '13:00']);
    expect(pastDateSlots).toEqual([]);
  });

  it('6. returns [] when fully booked or remaining gaps are smaller than service duration', () => {
    const fullyBooked = calculateAvailableSlots({
      date: '2026-12-20',
      workingHours: {
        isDayOff: false,
        startTime: '09:00',
        endTime: '11:00',
      },
      serviceDurationMinutes: 30,
      existingBookings: [
        { startTime: '09:00', endTime: '10:00', status: 'CONFIRMED' },
        { startTime: '10:00', endTime: '11:00', status: 'CONFIRMED' },
      ],
      now: futureReferenceNow,
    });

    const tooSmallGaps = calculateAvailableSlots({
      date: '2026-12-20',
      workingHours: {
        isDayOff: false,
        startTime: '09:00',
        endTime: '12:00',
      },
      serviceDurationMinutes: 60,
      existingBookings: [
        { startTime: '09:30', endTime: '10:30', status: 'CONFIRMED' }, // leaves 30m before
        { startTime: '11:00', endTime: '12:00', status: 'PENDING' }, // leaves 30m between
      ],
      now: futureReferenceNow,
    });

    expect(fullyBooked).toEqual([]);
    expect(tooSmallGaps).toEqual([]);
  });
});
