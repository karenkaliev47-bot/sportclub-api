import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';

const include = { user: { select: { id: true, name: true, email: true } } };

export async function listMemberships(actor, { userId, status, page, limit }) {
  const where = {};
  // Обычный пользователь видит ТОЛЬКО свои абонементы, фильтр userId из запроса игнорируется
  if (actor.role === 'admin') {
    if (userId) where.userId = userId;
  } else {
    where.userId = actor.id;
  }
  if (status) where.status = status;

  const [total, data] = await prisma.$transaction([
    prisma.membership.count({ where }),
    prisma.membership.findMany({
      where,
      include,
      orderBy: { endDate: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { data, meta: { page, limit, total } };
}

export async function getMembership(id, actor) {
  const item = await prisma.membership.findUnique({ where: { id }, include });
  if (!item) throw new AppError(404, 'Абонемент не найден');
  if (actor.role !== 'admin' && item.userId !== actor.id) throw new AppError(403, 'Недостаточно прав');
  return item;
}

export async function createMembership(data) {
  const user = await prisma.user.findUnique({ where: { id: data.userId } });
  if (!user) throw new AppError(404, 'Пользователь с указанным userId не найден');
  return prisma.membership.create({ data, include });
}

export async function updateMembership(id, data) {
  const current = await prisma.membership.findUnique({ where: { id } });
  if (!current) throw new AppError(404, 'Абонемент не найден');
  if (data.endDate && data.endDate <= current.startDate) {
    throw new AppError(400, 'Ошибка валидации', [{ field: 'endDate', message: 'endDate должен быть позже startDate' }]);
  }
  if (data.visitsLeft !== undefined && current.type === 'monthly') {
    throw new AppError(400, 'Ошибка валидации', [{ field: 'visitsLeft', message: 'visitsLeft недопустим для типа monthly' }]);
  }
  return prisma.membership.update({ where: { id }, data, include });
}

export async function deleteMembership(id) {
  const current = await prisma.membership.findUnique({ where: { id } });
  if (!current) throw new AppError(404, 'Абонемент не найден');
  await prisma.membership.delete({ where: { id } });
}
