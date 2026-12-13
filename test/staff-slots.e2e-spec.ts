import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';

describe('StaffSlotsController (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/staff/:id/slots returns 200 and available HH:mm slots', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/staff/1/slots?date=2026-12-20&serviceId=3')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toEqual([
      '10:00',
      '10:30',
      '11:00',
      '12:30',
      '13:00',
      '13:30',
      '14:00',
      '16:00',
      '16:30',
      '17:00',
    ]);
  });

  it('GET /api/staff/:id/slots returns 400 on invalid query params', async () => {
    await request(app.getHttpServer())
      .get('/api/staff/1/slots?date=2026-02-30&serviceId=abc')
      .expect(400);
  });

  it('GET /api/staff/:id/slots returns 404 when staff or service is missing', async () => {
    await request(app.getHttpServer())
      .get('/api/staff/999/slots?date=2026-12-20&serviceId=3')
      .expect(404);

    await request(app.getHttpServer())
      .get('/api/staff/2/slots?date=2026-12-20&serviceId=4')
      .expect(404);
  });

  it('returns 401 when an invalid Bearer token is supplied', async () => {
    await request(app.getHttpServer())
      .get('/api/staff/1/slots?date=2026-12-20&serviceId=3')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
  });

  it('PUT /api/staff/:id/working-hours returns 403 for non-owner roles', async () => {
    await request(app.getHttpServer())
      .put('/api/staff/1/working-hours')
      .set('x-mock-role', 'customer')
      .send({
        dayOfWeek: 0,
        isWorking: true,
        startTime: '10:00',
        endTime: '18:00',
      })
      .expect(403);
  });

  it('POST /api/staff/:id/bookings returns 201 and then 409 on double booking', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/api/staff/1/bookings')
      .send({
        serviceId: 3,
        date: '2026-12-20',
        startTime: '10:00',
        customerName: 'Jasur Alimov',
        customerPhone: '+998901112233',
      })
      .expect(201);

    expect(createRes.body).toMatchObject({
      staffId: 1,
      serviceId: 3,
      date: '2026-12-20',
      startTime: '10:00',
      endTime: '11:00',
      status: 'confirmed',
    });

    // Attempting to book overlapping 10:30 slot must fail with 409 Conflict
    await request(app.getHttpServer())
      .post('/api/staff/1/bookings')
      .send({
        serviceId: 1,
        date: '2026-12-20',
        startTime: '10:30',
        customerName: 'Otabek',
      })
      .expect(409);
  });
});
