import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';

const include = {
  user: { select: { id: true, name: true, email: true } },
  gymClass: {
    select: {
      id: true,
      title: true,
      startsAt: true,
      durationMin: true,
      trainer: { select: { id: true, fullName: true } },
    },
  },
};

export async function listVisits(actor, { userId, classId, page, limit }) {
  const where = {};
  // userId владельца всегда берётся из токена; админ может фильтровать по любому
  if (actor.role === 'admin') {
    if (userId) where.userId = userId;
  } else {
    where.userId = actor.id;
  }
  if (classId) where.classId = classId;

  const [total, data] = await prisma.$transaction([
    prisma.visit.count({ where }),
    prisma.visit.findMany({
      where,
      include,
      orderBy: { bookedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { data, meta: { page, limit, total } };
}

export async function getVisit(id, actor) {
  const visit = await prisma.visit.findUnique({ where: { id }, include });
  if (!visit) throw new AppError(404, 'Запись не найдена');
  if (actor.role !== 'admin' && visit.userId !== actor.id) throw new AppError(403, 'Недостаточно прав');
  return visit;
}

/**
 * Запись пользователя на занятие. Выполняется в одной транзакции (Serializable),
 * чтобы два одновременных запроса не заняли последнее место и не списали лишнее посещение.
 */
export async function bookClass(userId, classId) {
  return prisma.$transaction(
    async (tx) => {
      const gymClass = await tx.gymClass.findUnique({
        where: { id: classId },
        include: { _count: { select: { visits: true } } },
      });
      if (!gymClass) throw new AppError(404, 'Занятие не найдено');
      if (gymClass.startsAt <= new Date()) throw new AppError(409, 'Запись закрыта: занятие уже началось');
      if (gymClass._count.visits >= gymClass.capacity) throw new AppError(409, 'Свободных мест нет');

      const already = await tx.visit.findUnique({ where: { userId_classId: { userId, classId } } });
      if (already) throw new AppError(409, 'Вы уже записаны на это занятие');

      // Подходящий абонемент: активный, покрывает дату занятия, есть остаток посещений (для pack)
      const membership = await tx.membership.findFirst({
        where: {
          userId,
          status: 'active',
          startDate: { lte: gymClass.startsAt },
          endDate: { gte: gymClass.startsAt },
          OR: [{ type: 'monthly' }, { type: 'pack', visitsLeft: { gt: 0 } }],
        },
        orderBy: { endDate: 'asc' },
      });
      if (!membership) throw new AppError(403, 'Нет действующего абонемента на дату занятия');

      const visit = await tx.visit.create({
        data: { userId, classId, membershipId: membership.id },
        include,
      });

      if (membership.type === 'pack') {
        const left = membership.visitsLeft - 1;
        await tx.membership.update({
          where: { id: membership.id },
          data: { visitsLeft: left, ...(left === 0 && { status: 'expired' }) },
        });
      }
      return visit;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/** Отмена записи: владелец (до начала занятия) или админ. Посещение возвращается в пакет. */
export async function cancelVisit(id, actor) {
  return prisma.$transaction(async (tx) => {
    const visit = await tx.visit.findUnique({
      where: { id },
      include: { gymClass: true, membership: true },
    });
    if (!visit) throw new AppError(404, 'Запись не найдена');

    if (actor.role !== 'admin') {
      if (visit.userId !== actor.id) throw new AppError(403, 'Недостаточно прав');
      if (visit.gymClass.startsAt <= new Date()) {
        throw new AppError(409, 'Отмена невозможна: занятие уже началось');
      }
    }

    await tx.visit.delete({ where: { id } });

    const ms = visit.membership;
    if (ms && ms.type === 'pack') {
      await tx.membership.update({
        where: { id: ms.id },
        data: {
          visitsLeft: { increment: 1 },
          ...(ms.visitsLeft === 0 && ms.status === 'expired' && ms.endDate >= new Date() && { status: 'active' }),
        },
      });
    }
  });
}
