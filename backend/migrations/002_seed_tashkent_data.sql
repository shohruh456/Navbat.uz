-- Navbat Seed Data: Tashkent Barbershop ("Chorsu Classic Barbershop")
-- Demo owner password: "password123" (bcrypt hash, cost 10)

BEGIN;

INSERT INTO users (id, full_name, email, phone, password_hash, role)
VALUES
  (1, 'Timur Usmanov', 'owner@chorsu-barber.uz', '+998901234567',
   '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'OWNER'),
  (2, 'Azizbek Karimov', 'azizbek@chorsu-barber.uz', '+998901112233',
   '$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy', 'STAFF')
ON CONFLICT (id) DO NOTHING;

INSERT INTO businesses (id, name, slug, address, phone, timezone, owner_id)
VALUES
  (1, 'Chorsu Classic Barbershop', 'chorsu-classic',
   'Tashkent, Shaykhontohur district, Beruniy Ave 12', '+998901234567', 'Asia/Tashkent', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO staff (id, business_id, name, specialty, avatar_url, is_active, slot_step_minutes)
VALUES
  (1, 1, 'Azizbek Karimov', 'Senior Barber · Fade & Classic',
   'https://api.dicebear.com/9.x/avataaars/svg?seed=Azizbek', TRUE, 30),
  (2, 1, 'Sardor Rakhimov', 'Beard Sculpting & Hot Towel',
   'https://api.dicebear.com/9.x/avataaars/svg?seed=Sardor', TRUE, 30),
  (3, 1, 'Dilshod Tursunov', 'Master Stylist',
   'https://api.dicebear.com/9.x/avataaars/svg?seed=Dilshod', TRUE, 30)
ON CONFLICT (id) DO NOTHING;

INSERT INTO services (id, business_id, title, duration_minutes, price_uzs, is_active)
VALUES
  (1, 1, 'Classic Haircut (Soch olish)', 30, 80000, TRUE),
  (2, 1, 'Beard Trim & Hot Towel (Soqol tekislash)', 30, 60000, TRUE),
  (3, 1, 'Haircut + Beard Combo (Kompleks)', 60, 130000, TRUE),
  (4, 1, 'VIP Grooming Package', 90, 200000, TRUE)
ON CONFLICT (id) DO NOTHING;

-- Azizbek Karimov: Tue-Sat 09:00-19:00 (lunch 13:00-14:00), Sun 10:00-18:00, Mon off
INSERT INTO working_hours (staff_id, day_of_week, start_time, end_time, break_start, break_end, is_day_off)
VALUES
  (1, 0, '10:00', '18:00', NULL,    NULL,    FALSE),
  (1, 1, '09:00', '19:00', NULL,    NULL,    TRUE),
  (1, 2, '09:00', '19:00', '13:00', '14:00', FALSE),
  (1, 3, '09:00', '19:00', '13:00', '14:00', FALSE),
  (1, 4, '09:00', '19:00', '13:00', '14:00', FALSE),
  (1, 5, '09:00', '19:00', '13:00', '14:00', FALSE),
  (1, 6, '09:00', '19:00', '13:00', '14:00', FALSE)
ON CONFLICT (staff_id, day_of_week) DO NOTHING;

-- Sardor Rakhimov: Mon-Sat 10:00-19:00 (lunch 13:30-14:30), Sun off
INSERT INTO working_hours (staff_id, day_of_week, start_time, end_time, break_start, break_end, is_day_off)
VALUES
  (2, 0, '10:00', '19:00', NULL,    NULL,    TRUE),
  (2, 1, '10:00', '19:00', '13:30', '14:30', FALSE),
  (2, 2, '10:00', '19:00', '13:30', '14:30', FALSE),
  (2, 3, '10:00', '19:00', '13:30', '14:30', FALSE),
  (2, 4, '10:00', '19:00', '13:30', '14:30', FALSE),
  (2, 5, '10:00', '19:00', '13:30', '14:30', FALSE),
  (2, 6, '10:00', '19:00', '13:30', '14:30', FALSE)
ON CONFLICT (staff_id, day_of_week) DO NOTHING;

-- Dilshod Tursunov: Wed-Sun 10:00-20:00 (lunch 14:00-15:00), Mon-Tue off
INSERT INTO working_hours (staff_id, day_of_week, start_time, end_time, break_start, break_end, is_day_off)
VALUES
  (3, 0, '10:00', '20:00', '14:00', '15:00', FALSE),
  (3, 1, '10:00', '20:00', NULL,    NULL,    TRUE),
  (3, 2, '10:00', '20:00', NULL,    NULL,    TRUE),
  (3, 3, '10:00', '20:00', '14:00', '15:00', FALSE),
  (3, 4, '10:00', '20:00', '14:00', '15:00', FALSE),
  (3, 5, '10:00', '20:00', '14:00', '15:00', FALSE),
  (3, 6, '10:00', '20:00', '14:00', '15:00', FALSE)
ON CONFLICT (staff_id, day_of_week) DO NOTHING;

-- Sample bookings for 2026-12-20
INSERT INTO bookings (
  id, business_id, staff_id, service_id, customer_name, customer_phone,
  booking_code, booking_date, start_time, end_time, status
)
VALUES
  (1, 1, 1, 1, 'Bobur Mirzayev', '+998903334455', 'NVB-1001', '2026-12-20', '11:30', '12:00', 'CONFIRMED'),
  (2, 1, 1, 3, 'Jasur Alimov',   '+998907778899', 'NVB-1002', '2026-12-20', '15:00', '16:00', 'PENDING'),
  (3, 1, 3, 2, 'Otabek Saidov',  '+998935551122', 'NVB-1003', '2026-12-20', '10:00', '10:30', 'CONFIRMED')
ON CONFLICT (id) DO NOTHING;

SELECT setval(pg_get_serial_sequence('users', 'id'), GREATEST((SELECT MAX(id) FROM users), 1));
SELECT setval(pg_get_serial_sequence('businesses', 'id'), GREATEST((SELECT MAX(id) FROM businesses), 1));
SELECT setval(pg_get_serial_sequence('staff', 'id'), GREATEST((SELECT MAX(id) FROM staff), 1));
SELECT setval(pg_get_serial_sequence('services', 'id'), GREATEST((SELECT MAX(id) FROM services), 1));
SELECT setval(pg_get_serial_sequence('bookings', 'id'), GREATEST((SELECT MAX(id) FROM bookings), 1));

COMMIT;
