BEGIN;

INSERT INTO businesses (name, slug, address, phone, timezone, owner_id)
SELECT seed.name, seed.slug, seed.address, seed.phone, 'Asia/Tashkent', owner.id
FROM (
  VALUES
    ('Ustoz Barbershop', 'ustoz-barber', 'Ташкент, Мирзо-Улугбекский район, Буюк Ипак Йули, 45', '+998901234567'),
    ('Салон «Марварид»', 'marvarid-salon', 'Ташкент, Мирободский район, улица Тараса Шевченко, 24', '+998905554433'),
    ('Nur Dental', 'nur-dental', 'Ташкент, Чиланзарский район, Чиланзар 18', '+998935556677'),
    ('Shifo Massage', 'shifo-massage', 'Ташкент, Юнусабадский район, Тахтапуль 10', '+998997778899')
) AS seed(name, slug, address, phone)
CROSS JOIN LATERAL (
  SELECT id FROM users
  WHERE email = current_setting('navbat.seed_owner_email')
  LIMIT 1
) AS owner
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name,
    address = EXCLUDED.address,
    phone = EXCLUDED.phone,
    timezone = EXCLUDED.timezone;

INSERT INTO staff (business_id, name, specialty, avatar_url, is_active, slot_step_minutes)
SELECT business.id, seed.name, seed.specialty,
       'https://api.dicebear.com/9.x/avataaars/svg?seed=' || seed.avatar_seed,
       TRUE, 30
FROM (
  VALUES
    ('ustoz-barber', 'Шохрух Юлдашев', 'Барбер · Fade и классические стрижки', 'Shoxrux'),
    ('ustoz-barber', 'Жамшид Кодиров', 'Борода и королевское бритьё', 'Jamshid'),
    ('ustoz-barber', 'Бекзод Рахимов', 'Мастер-стилист', 'Bekzod'),
    ('marvarid-salon', 'Мадина Азимова', 'Стилист и визажист', 'Madina'),
    ('marvarid-salon', 'Севара Нурматова', 'Мастер маникюра', 'Sevara'),
    ('nur-dental', 'Жавлон Саидов', 'Стоматолог-терапевт', 'Javlon'),
    ('nur-dental', 'Гульнора Тошева', 'Стоматолог-ортодонт', 'Gulnora'),
    ('shifo-massage', 'Дилрух Мирзаева', 'Массажист', 'Dilrukh'),
    ('shifo-massage', 'Фаррух Хасанов', 'Спортивный массажист', 'Farrukh')
) AS seed(business_slug, name, specialty, avatar_seed)
JOIN businesses business ON business.slug = seed.business_slug
WHERE NOT EXISTS (
  SELECT 1 FROM staff existing
  WHERE existing.business_id = business.id AND existing.name = seed.name
);

INSERT INTO services (business_id, title, duration_minutes, price_uzs, is_active)
SELECT business.id, seed.title, seed.duration_minutes, seed.price_uzs, TRUE
FROM (
  VALUES
    ('ustoz-barber', 'Мужская стрижка', 30, 80000),
    ('ustoz-barber', 'Оформление бороды', 30, 60000),
    ('ustoz-barber', 'Стрижка и борода', 60, 130000),
    ('ustoz-barber', 'VIP-уход и укладка', 90, 200000),
    ('marvarid-salon', 'Маникюр и гель-лак', 60, 160000),
    ('marvarid-salon', 'Вечерняя укладка', 45, 140000),
    ('marvarid-salon', 'Уход за лицом', 75, 220000),
    ('marvarid-salon', 'Педикюр и SPA-уход', 60, 190000),
    ('nur-dental', 'Консультация стоматолога', 30, 100000),
    ('nur-dental', 'Профессиональная чистка', 60, 350000),
    ('nur-dental', 'Отбеливание зубов', 90, 900000),
    ('shifo-massage', 'Классический массаж', 60, 180000),
    ('shifo-massage', 'Спортивное восстановление', 75, 260000),
    ('shifo-massage', 'Массаж спины и шеи', 45, 140000)
) AS seed(business_slug, title, duration_minutes, price_uzs)
JOIN businesses business ON business.slug = seed.business_slug
WHERE NOT EXISTS (
  SELECT 1 FROM services existing
  WHERE existing.business_id = business.id AND existing.title = seed.title
);

INSERT INTO working_hours (
  staff_id, day_of_week, start_time, end_time, break_start, break_end, is_day_off
)
SELECT staff.id, day.day_of_week, '09:00', '18:00',
       CASE WHEN day.day_of_week = 0 THEN NULL ELSE '13:00'::time END,
       CASE WHEN day.day_of_week = 0 THEN NULL ELSE '14:00'::time END,
       day.day_of_week = 0
FROM staff
JOIN businesses business ON business.id = staff.business_id
CROSS JOIN generate_series(0, 6) AS day(day_of_week)
WHERE business.slug IN ('ustoz-barber', 'marvarid-salon', 'nur-dental', 'shifo-massage')
ON CONFLICT (staff_id, day_of_week) DO NOTHING;

COMMIT;
