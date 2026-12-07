import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { publicUserSelect } from './auth.service.js';

export async function listUsers({ page, limit }) {
  const [total, data] = await prisma.$transaction([
    prisma.user.count(),
    prisma.user.findMany({
      select: publicUserSelect,
      orderBy: { id: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { data, meta: { page, limit, total } };
}

export async function getUser(id) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...publicUserSelect,
      memberships: { orderBy: { endDate: 'desc' } },
      _count: { select: { visits: true } },
    },
  });
  if (!user) throw new AppError(404, 'Пользователь не найден');
  return user;
}

export async function setRole(id, role, actorId) {
  if (id === actorId) throw new AppError(409, 'Нельзя изменить собственную роль');
  const exists = await prisma.user.findUnique({ where: { id } });
  if (!exists) throw new AppError(404, 'Пользователь не найден');
  return prisma.user.update({ where: { id }, data: { role }, select: publicUserSelect });
}
