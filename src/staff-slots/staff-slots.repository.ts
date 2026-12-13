import {
  ConflictException,
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import { Pool } from 'pg';
import {
  parseTimeToMinutes,
  type TimeInterval,
  type WorkingHoursWindow,
} from './slot-calculator.js';

export interface StaffProfile {
  id: number;
  businessId: number;
  fullName: string;
  specialty: string;
  slotStepMinutes: number;
  timezone: string;
  isActive: boolean;
}

export interface ServiceInfo {
  id: number;
  businessId: number;
  name: string;
  durationMinutes: number;
  priceUzs: number;
  isActive: boolean;
}

export interface StaffWithServices extends StaffProfile {
  services: ServiceInfo[];
}

export interface BookingRecord {
  id: number;
  staffId: number;
  serviceId: number;
  customerId: number | null;
  customerName: string;
  customerPhone: string | null;
  date: string;
  startTime: string;
  endTime: string;
  status: 'pending' | 'confirmed' | 'completed' | 'cancelled';
}

export interface CreateBookingInput {
  staffId: number;
  serviceId: number;
  customerId: number | null;
  customerName: string;
  customerPhone: string | null;
  date: string;
  startTime: string;
  endTime: string;
}

export interface UpsertWorkingHoursInput {
  staffId: number;
  dayOfWeek: number;
  isWorking: boolean;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
}

/**
 * Persistence repository for staff schedules, services, and bookings.
 * Uses PostgreSQL (`pg` Pool) when DATABASE_URL is configured, and falls back to
 * an in-memory seeded store for local development & unit/e2e tests without a DB server.
 */
@Injectable()
export class StaffSlotsRepository implements OnModuleDestroy {
  private readonly logger = new Logger(StaffSlotsRepository.name);
  private readonly pool: Pool | null;

  // In-memory demo store used when DATABASE_URL is not set
  private readonly memStaff: StaffProfile[] = [
    {
      id: 1,
      businessId: 1,
      fullName: 'Azizbek Karimov',
      specialty: 'Senior Barber',
      slotStepMinutes: 30,
      timezone: 'Asia/Tashkent',
      isActive: true,
    },
    {
      id: 2,
      businessId: 1,
      fullName: 'Sardor Rakhimov',
      specialty: 'Fade & Beard Specialist',
      slotStepMinutes: 30,
      timezone: 'Asia/Tashkent',
      isActive: true,
    },
  ];

  private readonly memServices: ServiceInfo[] = [
    {
      id: 1,
      businessId: 1,
      name: 'Classic Haircut',
      durationMinutes: 30,
      priceUzs: 80000,
      isActive: true,
    },
    {
      id: 2,
      businessId: 1,
      name: 'Beard Trim & Hot Towel',
      durationMinutes: 30,
      priceUzs: 60000,
      isActive: true,
    },
    {
      id: 3,
      businessId: 1,
      name: 'Haircut + Beard Combo',
      durationMinutes: 60,
      priceUzs: 130000,
      isActive: true,
    },
    {
      id: 4,
      businessId: 1,
      name: 'Royal Grooming Package',
      durationMinutes: 90,
      priceUzs: 200000,
      isActive: true,
    },
  ];

  private readonly memStaffServices = new Map<number, number[]>([
    [1, [1, 2, 3, 4]],
    [2, [1, 2, 3]],
  ]);

  private readonly memWorkingHours = new Map<string, WorkingHoursWindow>([
    ['1:0', { isWorking: true, startTime: '10:00', endTime: '18:00', breakStart: null, breakEnd: null }],
    ['1:1', { isWorking: false, startTime: '09:00', endTime: '18:00', breakStart: null, breakEnd: null }],
    ['1:2', { isWorking: true, startTime: '09:00', endTime: '18:00', breakStart: '13:00', breakEnd: '14:00' }],
    ['1:3', { isWorking: true, startTime: '09:00', endTime: '18:00', breakStart: '13:00', breakEnd: '14:00' }],
    ['1:4', { isWorking: true, startTime: '09:00', endTime: '18:00', breakStart: '13:00', breakEnd: '14:00' }],
    ['1:5', { isWorking: true, startTime: '09:00', endTime: '18:00', breakStart: '13:00', breakEnd: '14:00' }],
    ['1:6', { isWorking: true, startTime: '09:00', endTime: '18:00', breakStart: '13:00', breakEnd: '14:00' }],
    ['2:0', { isWorking: false, startTime: '10:00', endTime: '19:00', breakStart: null, breakEnd: null }],
    ['2:1', { isWorking: true, startTime: '10:00', endTime: '19:00', breakStart: null, breakEnd: null }],
    ['2:2', { isWorking: true, startTime: '10:00', endTime: '19:00', breakStart: null, breakEnd: null }],
    ['2:3', { isWorking: true, startTime: '10:00', endTime: '19:00', breakStart: null, breakEnd: null }],
    ['2:4', { isWorking: true, startTime: '10:00', endTime: '19:00', breakStart: null, breakEnd: null }],
    ['2:5', { isWorking: true, startTime: '10:00', endTime: '19:00', breakStart: null, breakEnd: null }],
    ['2:6', { isWorking: true, startTime: '10:00', endTime: '19:00', breakStart: null, breakEnd: null }],
  ]);

  private readonly memDateOverrides = new Map<string, WorkingHoursWindow>();

  private readonly memBookings: BookingRecord[] = [
    {
      id: 1,
      staffId: 1,
      serviceId: 1,
      customerId: null,
      customerName: 'Demo Booking (Bobur)',
      customerPhone: '+998901234567',
      date: '2026-12-20',
      startTime: '12:00',
      endTime: '12:30',
      status: 'confirmed',
    },
    {
      id: 2,
      staffId: 1,
      serviceId: 3,
      customerId: null,
      customerName: 'Demo Booking (Dilshod)',
      customerPhone: '+998909876543',
      date: '2026-12-20',
      startTime: '15:00',
      endTime: '16:00',
      status: 'confirmed',
    },
  ];
  private nextBookingId = 3;

  constructor() {
    const databaseUrl = process.env.DATABASE_URL?.trim();
    if (databaseUrl) {
      this.pool = new Pool({ connectionString: databaseUrl });
      this.logger.log('Using PostgreSQL persistence for StaffSlotsRepository');
    } else {
      this.pool = null;
      this.logger.log('DATABASE_URL not set; using in-memory demo store');
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
    }
  }

  async listStaffWithServices(): Promise<StaffWithServices[]> {
    if (!this.pool) {
      return this.memStaff
        .filter((s) => s.isActive)
        .map((staff) => {
          const allowedIds = this.memStaffServices.get(staff.id) ?? [];
          return {
            ...staff,
            services: this.memServices.filter(
              (svc) => svc.isActive && allowedIds.includes(svc.id),
            ),
          };
        });
    }

    const staffResult = await this.pool.query<{
      id: number;
      business_id: number;
      full_name: string;
      specialty: string;
      slot_step_minutes: number;
      timezone: string;
      is_active: boolean;
    }>(
      `SELECT st.id, st.business_id, st.full_name, st.specialty,
              st.slot_step_minutes, b.timezone, st.is_active
         FROM staff st
         JOIN businesses b ON b.id = st.business_id
        WHERE st.is_active = TRUE
        ORDER BY st.id ASC`,
    );

    const svcResult = await this.pool.query<{
      staff_id: number;
      id: number;
      business_id: number;
      name: string;
      duration_minutes: number;
      price_uzs: number;
      is_active: boolean;
    }>(
      `SELECT ss.staff_id, sv.id, sv.business_id, sv.name,
              sv.duration_minutes, sv.price_uzs, sv.is_active
         FROM staff_services ss
         JOIN services sv ON sv.id = ss.service_id
        WHERE sv.is_active = TRUE
        ORDER BY sv.id ASC`,
    );

    const servicesByStaff = new Map<number, ServiceInfo[]>();
    for (const row of svcResult.rows) {
      const list = servicesByStaff.get(row.staff_id) ?? [];
      list.push({
        id: row.id,
        businessId: row.business_id,
        name: row.name,
        durationMinutes: row.duration_minutes,
        priceUzs: row.price_uzs,
        isActive: row.is_active,
      });
      servicesByStaff.set(row.staff_id, list);
    }

    return staffResult.rows.map((row) => ({
      id: row.id,
      businessId: row.business_id,
      fullName: row.full_name,
      specialty: row.specialty,
      slotStepMinutes: row.slot_step_minutes,
      timezone: row.timezone,
      isActive: row.is_active,
      services: servicesByStaff.get(row.id) ?? [],
    }));
  }

  async findStaffById(staffId: number): Promise<StaffProfile | null> {
    if (!this.pool) {
      return this.memStaff.find((s) => s.id === staffId && s.isActive) ?? null;
    }

    const result = await this.pool.query<{
      id: number;
      business_id: number;
      full_name: string;
      specialty: string;
      slot_step_minutes: number;
      timezone: string;
      is_active: boolean;
    }>(
      `SELECT st.id, st.business_id, st.full_name, st.specialty,
              st.slot_step_minutes, b.timezone, st.is_active
         FROM staff st
         JOIN businesses b ON b.id = st.business_id
        WHERE st.id = $1 AND st.is_active = TRUE`,
      [staffId],
    );

    const row = result.rows[0];
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      businessId: row.business_id,
      fullName: row.full_name,
      specialty: row.specialty,
      slotStepMinutes: row.slot_step_minutes,
      timezone: row.timezone,
      isActive: row.is_active,
    };
  }

  async findServiceForStaff(staffId: number, serviceId: number): Promise<ServiceInfo | null> {
    if (!this.pool) {
      const allowed = this.memStaffServices.get(staffId) ?? [];
      if (!allowed.includes(serviceId)) {
        return null;
      }
      return this.memServices.find((svc) => svc.id === serviceId && svc.isActive) ?? null;
    }

    const result = await this.pool.query<{
      id: number;
      business_id: number;
      name: string;
      duration_minutes: number;
      price_uzs: number;
      is_active: boolean;
    }>(
      `SELECT sv.id, sv.business_id, sv.name, sv.duration_minutes, sv.price_uzs, sv.is_active
         FROM services sv
         JOIN staff_services ss ON ss.service_id = sv.id
        WHERE ss.staff_id = $1 AND sv.id = $2 AND sv.is_active = TRUE`,
      [staffId, serviceId],
    );

    const row = result.rows[0];
    if (!row) {
      return null;
    }
    return {
      id: row.id,
      businessId: row.business_id,
      name: row.name,
      durationMinutes: row.duration_minutes,
      priceUzs: row.price_uzs,
      isActive: row.is_active,
    };
  }

  async getWorkingHoursForDate(
    staffId: number,
    date: string,
    dayOfWeek: number,
  ): Promise<WorkingHoursWindow | null> {
    if (!this.pool) {
      const override = this.memDateOverrides.get(`${staffId}:${date}`);
      if (override) {
        return override;
      }
      return this.memWorkingHours.get(`${staffId}:${dayOfWeek}`) ?? null;
    }

    const overrideResult = await this.pool.query<{
      is_day_off: boolean;
      start_time: string | null;
      end_time: string | null;
    }>(
      `SELECT is_day_off,
              to_char(start_time, 'HH24:MI') AS start_time,
              to_char(end_time, 'HH24:MI') AS end_time
         FROM staff_date_overrides
        WHERE staff_id = $1 AND override_date = $2::date`,
      [staffId, date],
    );

    const override = overrideResult.rows[0];
    if (override) {
      if (override.is_day_off || !override.start_time || !override.end_time) {
        return { isWorking: false, startTime: '00:00', endTime: '00:00' };
      }
      return {
        isWorking: true,
        startTime: override.start_time,
        endTime: override.end_time,
      };
    }

    const weeklyResult = await this.pool.query<{
      is_working: boolean;
      start_time: string;
      end_time: string;
      break_start: string | null;
      break_end: string | null;
    }>(
      `SELECT is_working,
              to_char(start_time, 'HH24:MI') AS start_time,
              to_char(end_time, 'HH24:MI') AS end_time,
              to_char(break_start, 'HH24:MI') AS break_start,
              to_char(break_end, 'HH24:MI') AS break_end
         FROM staff_working_hours
        WHERE staff_id = $1 AND day_of_week = $2`,
      [staffId, dayOfWeek],
    );

    const row = weeklyResult.rows[0];
    if (!row) {
      return null;
    }

    return {
      isWorking: row.is_working,
      startTime: row.start_time,
      endTime: row.end_time,
      breakStart: row.break_start,
      breakEnd: row.break_end,
    };
  }

  async getActiveBookingsForDate(staffId: number, date: string): Promise<TimeInterval[]> {
    if (!this.pool) {
      return this.memBookings
        .filter(
          (b) =>
            b.staffId === staffId &&
            b.date === date &&
            (b.status === 'pending' || b.status === 'confirmed'),
        )
        .map((b) => ({ startTime: b.startTime, endTime: b.endTime }));
    }

    const result = await this.pool.query<{
      start_time: string;
      end_time: string;
    }>(
      `SELECT to_char(start_time, 'HH24:MI') AS start_time,
              to_char(end_time, 'HH24:MI') AS end_time
         FROM bookings
        WHERE staff_id = $1
          AND booking_date = $2::date
          AND status IN ('pending', 'confirmed')
        ORDER BY start_time ASC`,
      [staffId, date],
    );

    return result.rows.map((r) => ({
      startTime: r.start_time,
      endTime: r.end_time,
    }));
  }

  async createBooking(input: CreateBookingInput): Promise<BookingRecord> {
    if (!this.pool) {
      const reqStart = parseTimeToMinutes(input.startTime);
      const reqEnd = parseTimeToMinutes(input.endTime);

      const conflict = this.memBookings.some((b) => {
        if (
          b.staffId !== input.staffId ||
          b.date !== input.date ||
          (b.status !== 'pending' && b.status !== 'confirmed')
        ) {
          return false;
        }
        const bStart = parseTimeToMinutes(b.startTime);
        const bEnd = parseTimeToMinutes(b.endTime);
        return reqStart < bEnd && reqEnd > bStart;
      });

      if (conflict) {
        throw new ConflictException(
          `Time slot ${input.startTime}-${input.endTime} on ${input.date} is already booked`,
        );
      }

      const record: BookingRecord = {
        id: this.nextBookingId++,
        staffId: input.staffId,
        serviceId: input.serviceId,
        customerId: input.customerId,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        status: 'confirmed',
      };
      this.memBookings.push(record);
      return record;
    }

    try {
      const result = await this.pool.query<{
        id: number;
        staff_id: number;
        service_id: number;
        customer_id: number | null;
        customer_name: string;
        customer_phone: string | null;
        booking_date: string;
        start_time: string;
        end_time: string;
        status: BookingRecord['status'];
      }>(
        `INSERT INTO bookings (
           staff_id, service_id, customer_id, customer_name, customer_phone,
           booking_date, start_time, end_time, status
         )
         VALUES ($1, $2, $3, $4, $5, $6::date, $7::time, $8::time, 'confirmed')
         RETURNING id, staff_id, service_id, customer_id, customer_name, customer_phone,
                   to_char(booking_date, 'YYYY-MM-DD') AS booking_date,
                   to_char(start_time, 'HH24:MI') AS start_time,
                   to_char(end_time, 'HH24:MI') AS end_time,
                   status`,
        [
          input.staffId,
          input.serviceId,
          input.customerId,
          input.customerName,
          input.customerPhone,
          input.date,
          input.startTime,
          input.endTime,
        ],
      );

      const row = result.rows[0];
      return {
        id: row.id,
        staffId: row.staff_id,
        serviceId: row.service_id,
        customerId: row.customer_id,
        customerName: row.customer_name,
        customerPhone: row.customer_phone,
        date: row.booking_date,
        startTime: row.start_time,
        endTime: row.end_time,
        status: row.status,
      };
    } catch (error: unknown) {
      const pgCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : undefined;
      if (pgCode === '23P01' || pgCode === '23505') {
        throw new ConflictException(
          `Time slot ${input.startTime}-${input.endTime} on ${input.date} is already booked`,
        );
      }
      throw error;
    }
  }

  async upsertWorkingHours(input: UpsertWorkingHoursInput): Promise<WorkingHoursWindow> {
    const window: WorkingHoursWindow = {
      isWorking: input.isWorking,
      startTime: input.startTime,
      endTime: input.endTime,
      breakStart: input.breakStart,
      breakEnd: input.breakEnd,
    };

    if (!this.pool) {
      this.memWorkingHours.set(`${input.staffId}:${input.dayOfWeek}`, window);
      return window;
    }

    await this.pool.query(
      `INSERT INTO staff_working_hours (
         staff_id, day_of_week, is_working, start_time, end_time, break_start, break_end
       )
       VALUES ($1, $2, $3, $4::time, $5::time, $6::time, $7::time)
       ON CONFLICT (staff_id, day_of_week) DO UPDATE
         SET is_working = EXCLUDED.is_working,
             start_time = EXCLUDED.start_time,
             end_time = EXCLUDED.end_time,
             break_start = EXCLUDED.break_start,
             break_end = EXCLUDED.break_end`,
      [
        input.staffId,
        input.dayOfWeek,
        input.isWorking,
        input.startTime,
        input.endTime,
        input.breakStart,
        input.breakEnd,
      ],
    );

    return window;
  }
}
