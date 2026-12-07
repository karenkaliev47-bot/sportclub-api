import { jest } from '@jest/globals';

process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/sportclub';
process.env.JWT_SECRET = 'test-secret-key-for-jest-unit-tests-1234567890';

const mockPrisma = {
  user: { findUnique: jest.fn(), create: jest.fn() },
  gymClass: { findUnique: jest.fn() },
  membership: { findFirst: jest.fn(), update: jest.fn() },
  visit: { findUnique: jest.fn(), create: jest.fn(), delete: jest.fn() },
  $transaction: jest.fn(async (cb) => cb(mockPrisma)),
};

jest.unstable_mockModule('../src/config/prisma.js', () => ({ prisma: mockPrisma }));

const authService = await import('../src/services/auth.service.js');
const visitService = await import('../src/services/visit.service.js');

describe('Unit tests: auth.service & visit.service', () => {
  beforeEach(() => jest.clearAllMocks());

  test('register: создаёт пользователя с ролью user и без passwordHash в ответе', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(async ({ data }) => ({
      id: 10,
      email: data.email,
      name: data.name,
      role: data.role,
      createdAt: new Date(),
    }));
    const res = await authService.register({
      email: 'karen@sportclub.kz',
      name: 'Карен',
      password: 'Password123',
      role: 'admin',
    });
    expect(res.role).toBe('user');
    expect(res.passwordHash).toBeUndefined();
  });

  test('register: выбрасывает 409 при дубликате email', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: 1, email: 'karen@sportclub.kz' });
    await expect(
      authService.register({ email: 'karen@sportclub.kz', name: 'Карен', password: 'Password123' }),
    ).rejects.toMatchObject({ status: 409 });
  });

  test('login: выбрасывает 401 при несуществующем пользователе', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    await expect(authService.login({ email: 'none@sportclub.kz', password: '123' })).rejects.toMatchObject({
      status: 401,
    });
  });

  test('bookClass: выбрасывает 404 если занятие не найдено', async () => {
    mockPrisma.gymClass.findUnique.mockResolvedValue(null);
    await expect(visitService.bookClass(2, 999)).rejects.toMatchObject({ status: 404 });
  });

  test('bookClass: выбрасывает 409 если нет свободных мест', async () => {
    mockPrisma.gymClass.findUnique.mockResolvedValue({
      id: 1,
      startsAt: new Date(Date.now() + 86400000),
      capacity: 5,
      _count: { visits: 5 },
    });
    await expect(visitService.bookClass(2, 1)).rejects.toMatchObject({ status: 409 });
  });

  test('bookClass: выбрасывает 403 если нет активного абонемента', async () => {
    mockPrisma.gymClass.findUnique.mockResolvedValue({
      id: 1,
      startsAt: new Date(Date.now() + 86400000),
      capacity: 10,
      _count: { visits: 2 },
    });
    mockPrisma.visit.findUnique.mockResolvedValue(null);
    mockPrisma.membership.findFirst.mockResolvedValue(null);
    await expect(visitService.bookClass(2, 1)).rejects.toMatchObject({ status: 403 });
  });
});
