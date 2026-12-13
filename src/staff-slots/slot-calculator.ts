export interface TimeInterval {
  startTime: string;
  endTime: string;
}

export interface WorkingHoursWindow {
  isWorking: boolean;
  startTime: string;
  endTime: string;
  breakStart?: string | null;
  breakEnd?: string | null;
}

export interface CalculateAvailableSlotsInput {
  /** Target date in YYYY-MM-DD format. */
  date: string;
  /** Staff working hours for that date/day of week; null means non-working/unset. */
  workingHours: WorkingHoursWindow | null;
  /** Requested service duration in minutes (must be > 0). */
  serviceDurationMinutes: number;
  /** Active bookings for that staff member on that date. */
  existingBookings: readonly TimeInterval[];
  /** Grid step between candidate slot start times in minutes (default: 30). */
  slotStepMinutes?: number;
  /** IANA timezone for "today" / elapsed-time comparison (default: Asia/Tashkent). */
  timezone?: string;
  /** Reference timestamp for elapsed-time filtering (default: new Date()). */
  now?: Date;
  /** Optional explicit current date (YYYY-MM-DD) override for deterministic testing. */
  currentDate?: string;
  /** Optional explicit current time in minutes from midnight for deterministic testing. */
  currentTimeMinutes?: number;
}

interface MinuteRange {
  start: number;
  end: number;
}

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

/**
 * Converts a "HH:mm" or "HH:mm:ss" time string into minutes since midnight.
 */
export function parseTimeToMinutes(time: string): number {
  const match = TIME_REGEX.exec(time.trim());
  if (!match) {
    throw new Error(`Invalid time format "${time}". Expected HH:mm or HH:mm:ss.`);
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

/**
 * Formats minutes since midnight into "HH:mm" (24-hour clock).
 */
export function formatMinutesToTime(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Resolves the current YYYY-MM-DD date and minutes-since-midnight in the given IANA timezone.
 */
export function getDateTimeInTimezone(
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
  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value ?? '';

  const date = `${get('year')}-${get('month')}-${get('day')}`;
  const minutes = Number(get('hour')) * 60 + Number(get('minute'));
  return { date, minutes };
}

/**
 * Returns the day of week (0 = Sunday .. 6 = Saturday) for a YYYY-MM-DD date string.
 */
export function getDayOfWeekFromDateString(date: string): number {
  if (!DATE_REGEX.test(date)) {
    throw new Error(`Invalid date format "${date}". Expected YYYY-MM-DD.`);
  }
  const [year, month, day] = date.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    throw new Error(`Calendar date "${date}" does not exist.`);
  }
  return utcDate.getUTCDay();
}

function mergeBlockedRanges(ranges: MinuteRange[]): MinuteRange[] {
  if (ranges.length === 0) {
    return [];
  }

  const sorted = [...ranges].sort((a, b) => a.start - b.start || a.end - b.end);
  const merged: MinuteRange[] = [{ ...sorted[0] }];

  for (let i = 1; i < sorted.length; i += 1) {
    const current = sorted[i];
    const last = merged[merged.length - 1];
    if (current.start <= last.end) {
      last.end = Math.max(last.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }

  return merged;
}

function hasOverlap(
  candidateStart: number,
  candidateEnd: number,
  blocked: readonly MinuteRange[],
): boolean {
  for (const range of blocked) {
    if (range.start >= candidateEnd) {
      break;
    }
    if (candidateStart < range.end && candidateEnd > range.start) {
      return true;
    }
  }
  return false;
}

/**
 * Pure, deterministic algorithm that calculates available start time slots ("HH:mm")
 * for a staff member on a given date and service duration.
 *
 * Rules:
 * 1. Non-working days / days off return [].
 * 2. Dates strictly before today return [].
 * 3. On today's date, slots whose start time <= current time are excluded as elapsed.
 * 4. Every returned slot [start, start + serviceDurationMinutes] fits within working hours
 *    and does not overlap breaks or existing bookings.
 */
export function calculateAvailableSlots(input: CalculateAvailableSlotsInput): string[] {
  const {
    date,
    workingHours,
    serviceDurationMinutes,
    existingBookings,
    slotStepMinutes = 30,
    timezone = 'Asia/Tashkent',
    now = new Date(),
  } = input;

  // Validate date & numeric bounds
  getDayOfWeekFromDateString(date);

  if (!Number.isInteger(serviceDurationMinutes) || serviceDurationMinutes <= 0) {
    throw new Error('serviceDurationMinutes must be a positive integer.');
  }
  if (!Number.isInteger(slotStepMinutes) || slotStepMinutes <= 0) {
    throw new Error('slotStepMinutes must be a positive integer.');
  }

  if (!workingHours || !workingHours.isWorking) {
    return [];
  }

  const workStart = parseTimeToMinutes(workingHours.startTime);
  const workEnd = parseTimeToMinutes(workingHours.endTime);

  if (workEnd <= workStart || workStart + serviceDurationMinutes > workEnd) {
    return [];
  }

  // Resolve "now" in target business timezone unless explicitly overridden
  const resolvedNow =
    input.currentDate !== undefined && input.currentTimeMinutes !== undefined
      ? { date: input.currentDate, minutes: input.currentTimeMinutes }
      : getDateTimeInTimezone(now, timezone);

  if (date < resolvedNow.date) {
    return [];
  }

  const isToday = date === resolvedNow.date;
  const elapsedCutoffMinutes = isToday ? resolvedNow.minutes : -1;

  // Collect and merge blocked intervals (existing bookings + optional break window)
  const rawBlocked: MinuteRange[] = [];

  for (const booking of existingBookings) {
    const start = parseTimeToMinutes(booking.startTime);
    const end = parseTimeToMinutes(booking.endTime);
    if (end > start) {
      rawBlocked.push({ start, end });
    }
  }

  if (workingHours.breakStart && workingHours.breakEnd) {
    const breakStart = parseTimeToMinutes(workingHours.breakStart);
    const breakEnd = parseTimeToMinutes(workingHours.breakEnd);
    if (breakEnd > breakStart) {
      rawBlocked.push({ start: breakStart, end: breakEnd });
    }
  }

  const blocked = mergeBlockedRanges(rawBlocked);
  const availableSlots: string[] = [];

  for (
    let candidateStart = workStart;
    candidateStart + serviceDurationMinutes <= workEnd;
    candidateStart += slotStepMinutes
  ) {
    if (isToday && candidateStart <= elapsedCutoffMinutes) {
      continue;
    }

    const candidateEnd = candidateStart + serviceDurationMinutes;
    if (!hasOverlap(candidateStart, candidateEnd, blocked)) {
      availableSlots.push(formatMinutesToTime(candidateStart));
    }
  }

  return availableSlots;
}
