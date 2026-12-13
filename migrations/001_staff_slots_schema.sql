-- Navbat: Staff Working Hours, Services, Date Overrides & Bookings Schema
-- Target: PostgreSQL 15+

BEGIN;

-- Needed for GIST exclusion constraint preventing overlapping active bookings
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS businesses (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'barbershop',
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Tashkent',
  owner_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  full_name VARCHAR(150) NOT NULL,
  specialty VARCHAR(120) NOT NULL DEFAULT 'Master',
  slot_step_minutes INTEGER NOT NULL DEFAULT 30
    CHECK (slot_step_minutes > 0 AND slot_step_minutes <= 120),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  duration_minutes INTEGER NOT NULL
    CHECK (duration_minutes > 0 AND duration_minutes <= 480),
  price_uzs INTEGER NOT NULL DEFAULT 0 CHECK (price_uzs >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_services (
  staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  PRIMARY KEY (staff_id, service_id)
);

-- Weekly recurring schedule (day_of_week: 0 = Sunday .. 6 = Saturday)
CREATE TABLE IF NOT EXISTS staff_working_hours (
  id SERIAL PRIMARY KEY,
  staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  is_working BOOLEAN NOT NULL DEFAULT TRUE,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  break_start TIME NULL,
  break_end TIME NULL,
  UNIQUE (staff_id, day_of_week),
  CHECK ((NOT is_working) OR (start_time < end_time)),
  CHECK (
    (break_start IS NULL AND break_end IS NULL)
    OR (
      break_start IS NOT NULL
      AND break_end IS NOT NULL
      AND break_start < break_end
      AND break_start >= start_time
      AND break_end <= end_time
    )
  )
);

-- Specific date overrides (e.g., holiday, sick day, or special shift hours)
CREATE TABLE IF NOT EXISTS staff_date_overrides (
  id SERIAL PRIMARY KEY,
  staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  override_date DATE NOT NULL,
  is_day_off BOOLEAN NOT NULL DEFAULT TRUE,
  start_time TIME NULL,
  end_time TIME NULL,
  reason VARCHAR(200) NULL,
  UNIQUE (staff_id, override_date),
  CHECK (
    is_day_off
    OR (start_time IS NOT NULL AND end_time IS NOT NULL AND start_time < end_time)
  )
);

-- Customer bookings
CREATE TABLE IF NOT EXISTS bookings (
  id SERIAL PRIMARY KEY,
  staff_id INTEGER NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  customer_id INTEGER NULL,
  customer_name VARCHAR(150) NOT NULL,
  customer_phone VARCHAR(30) NULL,
  booking_date DATE NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
    CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (start_time < end_time),
  -- Prevent overlapping active bookings for the same staff member on the same date
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    staff_id WITH =,
    booking_date WITH =,
    tsrange(
      (booking_date + start_time)::timestamp,
      (booking_date + end_time)::timestamp,
      '[)'
    ) WITH &&
  ) WHERE (status IN ('pending', 'confirmed'))
);

CREATE INDEX IF NOT EXISTS idx_bookings_staff_date_active
  ON bookings (staff_id, booking_date)
  WHERE status IN ('pending', 'confirmed');

CREATE INDEX IF NOT EXISTS idx_staff_working_hours_lookup
  ON staff_working_hours (staff_id, day_of_week);

COMMIT;
