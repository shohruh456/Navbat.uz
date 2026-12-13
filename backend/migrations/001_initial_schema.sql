-- Navbat B2B2C Online Booking SaaS - Initial PostgreSQL Schema
-- Target: PostgreSQL 15+

BEGIN;

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. Users (Auth & RBAC: OWNER, STAFF, CLIENT)
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  full_name     VARCHAR(150) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  phone         VARCHAR(20)  NULL CHECK (phone IS NULL OR phone ~ '^\+998[0-9]{9}$'),
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(20)  NOT NULL DEFAULT 'CLIENT'
                  CHECK (role IN ('ADMIN', 'OWNER', 'STAFF', 'CLIENT')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 2. Businesses (barbershops, beauty salons, dental clinics)
CREATE TABLE IF NOT EXISTS businesses (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(150) NOT NULL,
  slug       VARCHAR(120) NOT NULL UNIQUE,
  address    VARCHAR(255) NOT NULL,
  phone      VARCHAR(20)  NOT NULL CHECK (phone ~ '^\+998[0-9]{9}$'),
  timezone   VARCHAR(64)  NOT NULL DEFAULT 'Asia/Tashkent',
  owner_id   INTEGER      NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 3. Staff members
CREATE TABLE IF NOT EXISTS staff (
  id                SERIAL PRIMARY KEY,
  business_id       INTEGER      NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name              VARCHAR(150) NOT NULL,
  specialty         VARCHAR(150) NOT NULL,
  avatar_url        VARCHAR(500) NULL,
  is_active         BOOLEAN      NOT NULL DEFAULT TRUE,
  slot_step_minutes SMALLINT     NOT NULL DEFAULT 30
                      CHECK (slot_step_minutes > 0 AND slot_step_minutes <= 120),
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 4. Weekly working hours (0 = Sunday .. 6 = Saturday)
CREATE TABLE IF NOT EXISTS working_hours (
  id          SERIAL PRIMARY KEY,
  staff_id    INTEGER  NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time  TIME     NOT NULL DEFAULT '09:00',
  end_time    TIME     NOT NULL DEFAULT '18:00',
  break_start TIME     NULL,
  break_end   TIME     NULL,
  is_day_off  BOOLEAN  NOT NULL DEFAULT FALSE,
  UNIQUE (staff_id, day_of_week),
  CHECK (is_day_off OR start_time < end_time),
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

-- 5. Services offered by a business (priced in UZS)
CREATE TABLE IF NOT EXISTS services (
  id               SERIAL PRIMARY KEY,
  business_id      INTEGER      NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  title            VARCHAR(150) NOT NULL,
  duration_minutes INTEGER      NOT NULL CHECK (duration_minutes > 0 AND duration_minutes <= 480),
  price_uzs        INTEGER      NOT NULL CHECK (price_uzs >= 0),
  is_active        BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- 6. Customer bookings
CREATE TABLE IF NOT EXISTS bookings (
  id             SERIAL PRIMARY KEY,
  business_id    INTEGER      NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  staff_id       INTEGER      NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  service_id     INTEGER      NOT NULL REFERENCES services(id) ON DELETE RESTRICT,
  customer_name  VARCHAR(150) NOT NULL,
  customer_phone VARCHAR(20)  NOT NULL CHECK (customer_phone ~ '^\+998[0-9]{9}$'),
  booking_code   VARCHAR(16)  NOT NULL UNIQUE,
  booking_date   DATE         NOT NULL,
  start_time     TIME         NOT NULL,
  end_time       TIME         NOT NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'CONFIRMED'
                   CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED')),
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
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
  ) WHERE (status IN ('PENDING', 'CONFIRMED'))
);

-- Indexes for fast queries
CREATE INDEX IF NOT EXISTS idx_businesses_slug        ON businesses (slug);
CREATE INDEX IF NOT EXISTS idx_businesses_owner       ON businesses (owner_id);
CREATE INDEX IF NOT EXISTS idx_staff_business         ON staff (business_id, is_active);
CREATE INDEX IF NOT EXISTS idx_working_hours_lookup   ON working_hours (staff_id, day_of_week);
CREATE INDEX IF NOT EXISTS idx_services_business      ON services (business_id, is_active);
CREATE INDEX IF NOT EXISTS idx_bookings_staff_date    ON bookings (staff_id, booking_date)
  WHERE status IN ('PENDING', 'CONFIRMED');
CREATE INDEX IF NOT EXISTS idx_bookings_business_date ON bookings (business_id, booking_date, status);

COMMIT;
