import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';

export async function listTrainers({ search, page, limit }) {
  const where = search
    ? {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { specialization: { contains: search, mode: 'insensitive' } },
        ],
      }
    : {};
  const [total, data] = await prisma.$transaction([
    prisma.trainer.count({ where }),
    prisma.trainer.findMany({
      where,
      include: { _count: { select: { classes: true } } },
      orderBy: { id: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { data, meta: { page, limit, total } };
}

export async function getTrainer(id) {
  const trainer = await prisma.trainer.findUnique({
    where: { id },
    include: { _count: { select: { classes: true } } },
  });
  if (!trainer) throw new AppError(404, 'Тренер не найден');
  return trainer;
}

/** Связанное чтение: занятия конкретного тренера. */
export async function getTrainerClasses(id) {
  const trainer = await prisma.trainer.findUnique({
    where: { id },
    include: {
      classes: {
        orderBy: { startsAt: 'asc' },
        include: { _count: { select: { visits: true } } },
      },
    },
  });
  if (!trainer) throw new AppError(404, 'Тренер не найден');
  const { classes, ...trainerData } = trainer;
  return {
    ...trainerData,
    classes: classes.map(({ _count, ...c }) => ({
      ...c,
      bookedCount: _count.visits,
      spotsLeft: c.capacity - _count.visits,
    })),
  };
}

export const createTrainer = (data) => prisma.trainer.create({ data });

export async function updateTrainer(id, data) {
  await getTrainer(id);
  return prisma.trainer.update({ where: { id }, data });
}

export async function deleteTrainer(id) {
  const trainer = await getTrainer(id);
  if (trainer._count.classes > 0) {
    throw new AppError(409, 'Нельзя удалить тренера, у которого есть занятия. Сначала удалите или переназначьте занятия');
  }
  await prisma.trainer.delete({ where: { id } });
}
