import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';

const include = { trainer: true, _count: { select: { visits: true } } };

// Добавляем вычисляемые поля и убираем служебный _count
const present = ({ _count, ...c }) => ({
  ...c,
  bookedCount: _count.visits,
  spotsLeft: c.capacity - _count.visits,
});

export async function listClasses({ trainerId, from, to, search, page, limit }) {
  const where = {};
  if (trainerId) where.trainerId = trainerId;
  if (from || to) where.startsAt = { ...(from && { gte: from }), ...(to && { lte: to }) };
  if (search) where.title = { contains: search, mode: 'insensitive' };

  const [total, items] = await prisma.$transaction([
    prisma.gymClass.count({ where }),
    prisma.gymClass.findMany({
      where,
      include, // связанный запрос: тренер + количество записей
      orderBy: { startsAt: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { data: items.map(present), meta: { page, limit, total } };
}

export async function getClass(id) {
  const item = await prisma.gymClass.findUnique({ where: { id }, include });
  if (!item) throw new AppError(404, 'Занятие не найдено');
  return present(item);
}

async function assertTrainerExists(trainerId) {
  const trainer = await prisma.trainer.findUnique({ where: { id: trainerId } });
  if (!trainer) throw new AppError(404, 'Тренер с указанным trainerId не найден');
}

export async function createClass(data) {
  await assertTrainerExists(data.trainerId);
  const created = await prisma.gymClass.create({ data, include });
  return present(created);
}

export async function updateClass(id, data) {
  const current = await getClass(id);
  if (data.trainerId !== undefined) await assertTrainerExists(data.trainerId);
  if (data.capacity !== undefined && data.capacity < current.bookedCount) {
    throw new AppError(409, `Нельзя установить вместимость меньше числа записавшихся (${current.bookedCount})`);
  }
  const updated = await prisma.gymClass.update({ where: { id }, data, include });
  return present(updated);
}

export async function deleteClass(id) {
  await getClass(id);
  await prisma.gymClass.delete({ where: { id } }); // записи (visits) удаляются каскадно
}
