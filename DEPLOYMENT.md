# Развёртывание Navbat

## Рекомендуемая схема

Самый надёжный вариант для этого проекта: раздельный production-деплой.

- Frontend на Vercel.
- Backend на Railway или Render.
- PostgreSQL на Neon, Supabase или на том же Railway.
- Домен на фронтенде через Vercel DNS.

Vercel удобнее всего для React/Vite и бесплатного HTTPS. Railway или Render лучше подходят для NestJS-процесса. Использовать один Vercel-проект только для backend NestJS не рекомендуется: нужен постоянный Node-процесс и база данных.

## 1. Подготовить репозиторий

1. Сделать commit и push в GitHub.
2. Убедиться, что `.env`, `node_modules`, `dist`, `coverage` и `*.tsbuildinfo` не попадают в Git.
3. Не хранить реальные пароли в коде или в примере `.env`.
4. Создать сильные уникальные значения `JWT_SECRET`, паролей seed-пользователей и пароля PostgreSQL.

Пример генерации JWT-секрета:

```bash
openssl rand -base64 48
```

## 2. Развернуть PostgreSQL

Создать managed PostgreSQL на Railway, Render или Neon.

Выполнить миграции в порядке номеров:

```bash
psql "$DATABASE_URL" -f migrations/001_initial_schema.sql
psql "$DATABASE_URL" -f migrations/002_seed_navbat_demo.sql
```

Для другой базы файлами проекта может потребоваться адаптация схемы. Перед production-запуском проверить миграции на копии базы.

## 3. Развернуть backend

Подключить репозиторий к Railway или Render.

Настройки:

- Root directory: `backend`
- Build: `npm ci && npm run build`
- Start: `npm run start:prod`
- Health check: `/api/auth/me` не подходит без токена и не должен использоваться как public health-check.

Переменные окружения backend:

```env
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE
JWT_SECRET=<сгенерированный-секрет-минимум-32-байта>
JWT_EXPIRES_IN=15m
FRONTEND_ORIGIN=https://navbat.example.com
APP_TIMEZONE=Asia/Tashkent
SEED_OWNER_EMAIL=owner@example.com
SEED_OWNER_PASSWORD=<strong-password>
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=<strong-password>
```

После деплоя проверить:

```bash
curl https://YOUR-BACKEND-DOMAIN/api/businesses/ustoz-barber
```

Backend должен завершаться с неинициализированной базой ошибкой в production. Значит `DATABASE_URL` обязательна.

## 4. Развернуть frontend

В Vercel выбрать:

- Framework: Vite
- Root directory: `frontend`
- Build: `npm run build`
- Output directory: `dist`

Переменные окружения Vercel:

```env
VITE_API_URL=https://YOUR-BACKEND-DOMAIN/api
```

В `FRONTEND_ORIGIN` backend указать точный production-домен frontend.

Не указывать localhost после production-деплоя.

## 5. Настроить SPA-маршруты

В `frontend/vercel.json` нужен rewrite для React Router:

```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

Маршруты `/book/:slug`, `/dashboard`, `/admin` и `/register` будут открываться напрямую.

## 6. Настроить домены и HTTPS

Использовать HTTPS и отдельный production-домен:

- `app.example.com` — frontend
- `api.example.com` — backend

Выполнить DNS-настройки провайдера и дождаться выдачи TLS-сертификатов.

## 7. Финальная проверка

Проверить вручную:

1. Главная `/` открывает существующее заведение.
2. `/book/nur-dental` загружает стоматологические услуги.
3. `/register` создаёт клиента.
4. Администратор входит через `/admin`.
5. Владелец входит через `/dashboard`.
6. Создание брони проверяет доступный слот.
7. Повторная запись на занятый слот возвращает конфликт.
8. CORS разрешает только production-домен frontend.
9. В production нет мок-токенов и используется PostgreSQL.

## Какой вариант выбрать

- **Самый простой и рекомендуемый:** Vercel + Railway + Railway PostgreSQL.
- **Самый дешёвый для старта:** Vercel + Render Free + managed PostgreSQL, но возможны холодные запуски backend.
- **Для команды и масштабирования:** Vercel + Railway + Neon/Supabase + отдельный домен.
- **Не рекомендуется сейчас:** один static-host для всего проекта без отдельного Node/NestJS backend.
