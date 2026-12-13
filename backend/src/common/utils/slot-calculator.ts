export type SlotBookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

export interface WorkingHoursInput {
  isDayOff: boolean;
  startTime: string;
  endTime: string;
  breakStart?: string | null;
  breakEnd?: string | null;
}

export interface BookingIntervalInput {
  startTime: string;
  endTime: string;
  status?: SlotBookingStatus;
}

export interface CalculateAvailableSlotsParams {
  /** Target booking date in YYYY-MM-DD format. */
  date: string;
  /** Staff working hours for that weekday; null means no schedule / day off. */
  workingHours: WorkingHoursInput | null;
  /** Service duration in minutes (> 0). */
  serviceDurationMinutes: number;
  /** Bookings on that date; only PENDING & CONFIRMED block availability. */
  existingBookings: readonly BookingIntervalInput[];
  /** Step interval for candidate start times in minutes (default: 30). */
  slotStepMinutes?: number;
  /** Minimum lead time buffer in minutes for same-day bookings (default: 15). */
  leadTimeBufferMinutes?: number;
  /** IANA timezone for "today" checks (default: Asia/Tashkent, UTC+5). */
  timezone?: string;
  /** Reference Date for deterministic testing (default: new Date()). */
  now?: Date;
}

interface MinuteRange {
  start: number;
  end: number;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

/**
 * Checks whether a YYYY-MM-DD string represents a real calendar date.
 */
export function isValidCalendarDate(date: string): boolean {
  if (!DATE_REGEX.test(date)) {
    return false;
  }
  const [year, month, day] = date.split('-').map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  );
}

/**
 * Returns day of week (0 = Sunday .. 6 = Saturday) for a valid YYYY-MM-DD date string.
 */
export function getWeekdayFromDate(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/**
 * Converts "HH:mm" or "HH:mm:ss" into minutes since midnight.
 */
export function parseTimeToMinutes(time: string): number {
  const match = TIME_REGEX.exec(time.trim());
  if (!match) {
    throw new Error(`Invalid time format "${time}". Expected HH:mm or HH:mm:ss.`);
  }
  return Number(match[1]) * 60 + Number(match[2]);
}

/**
 * Formats minutes since midnight as "HH:mm".
 */
export function formatMinutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Returns the current date (YYYY-MM-DD) and minutes-since-midnight in the given timezone.
 */
export function getCurrentDateTimeInTimezone(
  now: Date,
  timezone = 'Asia/Tashkent',
): { date: string; minutes: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? '';

  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    minutes: Number(part('hour')) * 60 + Number(part('minute')),
  };
}

function mergeRanges(ranges: MinuteRange[]): MinuteRange[] {
  if (ranges.length === 0) {
    return [];
  }
  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: MinuteRange[] = [{ ...sorted[0] }];

  for (let i = 1; i < sorted.length; i += 1) {
    const current = sorted[i];
    const prev = merged[merged.length - 1];
    if (current.start <= prev.end) {
      prev.end = Math.max(prev.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }
  return merged;
}

function overlapsBlocked(
  start: number,
  end: number,
  blocked: readonly MinuteRange[],
): boolean {
  for (const range of blocked) {
    if (range.start >= end) {
      break;
    }
    if (start < range.end && end > range.start) {
      return true;
    }
  }
  return false;
}

/**
 * Pure, standalone slot-calculation algorithm for Navbat.
 *
 * Rules:
 * 1. Returns [] if `date` is invalid, `workingHours` is missing, or `isDayOff` is true.
 * 2. Returns [] if `date` is strictly before today in `timezone` (Asia/Tashkent, UTC+5).
 * 3. On today's date, excludes slots starting before `currentMinutes + leadTimeBufferMinutes` (default 15m).
 * 4. Subtracts break times (`breakStart`–`breakEnd`) and active bookings (`CONFIRMED`, `PENDING`).
 * 5. Keeps only start times where `start + serviceDurationMinutes` fits cleanly inside working hours.
 */
export function calculateAvailableSlots(params: CalculateAvailableSlotsParams): string[] {
  const {
    date,
    workingHours,
    serviceDurationMinutes,
    existingBookings,
    slotStepMinutes = 30,
    leadTimeBufferMinutes = 15,
    timezone = 'Asia/Tashkent',
    now = new Date(),
  } = params;

  if (!isValidCalendarDate(date) || !workingHours || workingHours.isDayOff) {
    return [];
  }

  if (
    !Number.isInteger(serviceDurationMinutes) ||
    serviceDurationMinutes <= 0 ||
    !Number.isInteger(slotStepMinutes) ||
    slotStepMinutes <= 0
  ) {
    return [];
  }

  const workStart = parseTimeToMinutes(workingHours.startTime);
  const workEnd = parseTimeToMinutes(workingHours.endTime);

  if (workEnd <= workStart || workStart + serviceDurationMinutes > workEnd) {
    return [];
  }

  const current = getCurrentDateTimeInTimezone(now, timezone);
  if (date < current.date) {
    return [];
  }

  const isToday = date === current.date;
  const earliestAllowedStart = isToday
    ? current.minutes + leadTimeBufferMinutes
    : -1;

  const rawBlocked: MinuteRange[] = [];

  if (workingHours.breakStart && workingHours.breakEnd) {
    const breakStart = parseTimeToMinutes(workingHours.breakStart);
    const breakEnd = parseTimeToMinutes(workingHours.breakEnd);
    if (breakEnd > breakStart) {
      rawBlocked.push({ start: breakStart, end: breakEnd });
    }
  }

  for (const booking of existingBookings) {
    // Only PENDING and CONFIRMED bookings occupy the staff member's calendar
    if (
      booking.status !== undefined &&
      booking.status !== 'CONFIRMED' &&
      booking.status !== 'PENDING'
    ) {
      continue;
    }
    const start = parseTimeToMinutes(booking.startTime);
    const end = parseTimeToMinutes(booking.endTime);
    if (end > start) {
      rawBlocked.push({ start, end });
    }
  }

  const blocked = mergeRanges(rawBlocked);
  const slots: string[] = [];

  for (
    let candidateStart = workStart;
    candidateStart + serviceDurationMinutes <= workEnd;
    candidateStart += slotStepMinutes
  ) {
    if (isToday && candidateStart < earliestAllowedStart) {
      continue;
    }
    const candidateEnd = candidateStart + serviceDurationMinutes;
    if (!overlapsBlocked(candidateStart, candidateEnd, blocked)) {
      slots.push(formatMinutesToTime(candidateStart));
    }
  }

  return slots;
}
