-- Demo seed data for Navbat (Tashkent barbershop & salon)

BEGIN;

INSERT INTO businesses (id, name, category, timezone, owner_id)
VALUES
  (1, 'Chorsu Classic Barbershop', 'barbershop', 'Asia/Tashkent', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO staff (id, business_id, full_name, specialty, slot_step_minutes, is_active)
VALUES
  (1, 1, 'Azizbek Karimov', 'Senior Barber', 30, TRUE),
  (2, 1, 'Sardor Rakhimov', 'Fade & Beard Specialist', 30, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO services (id, business_id, name, duration_minutes, price_uzs, is_active)
VALUES
  (1, 1, 'Classic Haircut', 30, 80000, TRUE),
  (2, 1, 'Beard Trim & Hot Towel', 30, 60000, TRUE),
  (3, 1, 'Haircut + Beard Combo', 60, 130000, TRUE),
  (4, 1, 'Royal Grooming Package', 90, 200000, TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO staff_services (staff_id, service_id)
VALUES
  (1, 1), (1, 2), (1, 3), (1, 4),
  (2, 1), (2, 2), (2, 3)
ON CONFLICT DO NOTHING;

-- Staff 1: Tue-Sat 09:00-18:00 (lunch 13:00-14:00), Sun 10:00-18:00, Mon off
INSERT INTO staff_working_hours (staff_id, day_of_week, is_working, start_time, end_time, break_start, break_end)
VALUES
  (1, 0, TRUE,  '10:00', '18:00', NULL, NULL),
  (1, 1, FALSE, '09:00', '18:00', NULL, NULL),
  (1, 2, TRUE,  '09:00', '18:00', '13:00', '14:00'),
  (1, 3, TRUE,  '09:00', '18:00', '13:00', '14:00'),
  (1, 4, TRUE,  '09:00', '18:00', '13:00', '14:00'),
  (1, 5, TRUE,  '09:00', '18:00', '13:00', '14:00'),
  (1, 6, TRUE,  '09:00', '18:00', '13:00', '14:00')
ON CONFLICT (staff_id, day_of_week) DO NOTHING;

-- Staff 2: Mon-Sat 10:00-19:00, Sunday off
INSERT INTO staff_working_hours (staff_id, day_of_week, is_working, start_time, end_time, break_start, break_end)
VALUES
  (2, 0, FALSE, '10:00', '19:00', NULL, NULL),
  (2, 1, TRUE,  '10:00', '19:00', NULL, NULL),
  (2, 2, TRUE,  '10:00', '19:00', NULL, NULL),
  (2, 3, TRUE,  '10:00', '19:00', NULL, NULL),
  (2, 4, TRUE,  '10:00', '19:00', NULL, NULL),
  (2, 5, TRUE,  '10:00', '19:00', NULL, NULL),
  (2, 6, TRUE,  '10:00', '19:00', NULL, NULL)
ON CONFLICT (staff_id, day_of_week) DO NOTHING;

SELECT setval(pg_get_serial_sequence('businesses', 'id'), GREATEST((SELECT MAX(id) FROM businesses), 1));
SELECT setval(pg_get_serial_sequence('staff', 'id'), GREATEST((SELECT MAX(id) FROM staff), 1));
SELECT setval(pg_get_serial_sequence('services', 'id'), GREATEST((SELECT MAX(id) FROM services), 1));

COMMIT;
