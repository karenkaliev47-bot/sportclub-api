import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import request from 'supertest';

process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/sportclub';
process.env.JWT_SECRET = 'test-secret-key-for-jest-integration-1234567890';

const mockPrisma = {
  gymClass: {
    count: jest.fn().mockResolvedValue(1),
    findMany: jest.fn().mockResolvedValue([
      {
        id: 1,
        title: 'Утренняя йога',
        description: 'Практика',
        startsAt: new Date('2026-12-20T08:00:00Z'),
        durationMin: 60,
        capacity: 15,
        trainerId: 1,
        createdAt: new Date(),
        trainer: { id: 1, fullName: 'Айгерим Касымова', specialization: 'Йога' },
        _count: { visits: 3 },
      },
    ]),
    findUnique: jest.fn(),
    create: jest.fn(),
  },
  trainer: { findUnique: jest.fn() },
  visit: { count: jest.fn().mockResolvedValue(0), findMany: jest.fn().mockResolvedValue([]) },
  $transaction: jest.fn(async (arg) => (Array.isArray(arg) ? Promise.all(arg) : arg(mockPrisma))),
};

jest.unstable_mockModule('../src/config/prisma.js', () => ({ prisma: mockPrisma }));

const { default: app } = await import('../src/app.js');

const userToken = jwt.sign({ id: 2, role: 'user' }, process.env.JWT_SECRET, { expiresIn: '1h' });
const adminToken = jwt.sign({ id: 1, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Integration tests: REST API endpoints', () => {
  beforeEach(() => jest.clearAllMocks());

  test('GET /api/health -> 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('GET /api/classes -> 200 (публичный список со связанным тренером)', async () => {
    const res = await request(app).get('/api/classes');
    expect(res.status).toBe(200);
    expect(res.body.data[0].spotsLeft).toBe(12);
    expect(res.body.data[0].trainer.fullName).toBe('Айгерим Касымова');
  });

  test('GET /api/visits без токена -> 401', async () => {
    const res = await request(app).get('/api/visits');
    expect(res.status).toBe(401);
  });

  test('POST /api/classes с ролью user -> 403', async () => {
    const res = await request(app)
      .post('/api/classes')
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        title: 'Йога',
        startsAt: '2026-12-20T10:00:00Z',
        durationMin: 60,
        capacity: 10,
        trainerId: 1,
      });
    expect(res.status).toBe(403);
  });

  test('POST /api/classes с невалидными данными -> 400', async () => {
    const res = await request(app)
      .post('/api/classes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'A' });
    expect(res.status).toBe(400);
  });

  test('POST /api/classes с ролью admin -> 201', async () => {
    mockPrisma.trainer.findUnique.mockResolvedValue({ id: 1, fullName: 'Айгерим Касымова' });
    mockPrisma.gymClass.create.mockResolvedValue({
      id: 2,
      title: 'Пилатес',
      startsAt: new Date('2026-12-21T10:00:00Z'),
      durationMin: 60,
      capacity: 12,
      trainerId: 1,
      trainer: { id: 1, fullName: 'Айгерим Касымова' },
      _count: { visits: 0 },
    });

    const res = await request(app)
      .post('/api/classes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Пилатес',
        startsAt: '2026-12-21T10:00:00Z',
        durationMin: 60,
        capacity: 12,
        trainerId: 1,
      });
    expect(res.status).toBe(201);
    expect(res.body.spotsLeft).toBe(12);
  });

  test('GET /api/classes/999999 -> 404', async () => {
    mockPrisma.gymClass.findUnique.mockResolvedValue(null);
    const res = await request(app).get('/api/classes/999999');
    expect(res.status).toBe(404);
  });
});
