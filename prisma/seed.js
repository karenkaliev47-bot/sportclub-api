import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const at = (daysFromNow, hour, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  d.setHours(hour, minute, 0, 0);
  return d;
};

async function main() {
  // Полная очистка со сбросом счётчиков id — seed можно запускать повторно
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "visits", "memberships", "classes", "trainers", "users" RESTART IDENTITY CASCADE',
  );

  const hash = (p) => bcrypt.hash(p, 10);

  const admin = await prisma.user.create({
    data: { email: 'admin@sportclub.kz', name: 'Администратор', passwordHash: await hash('Admin123!'), role: 'admin' },
  });
  const anna = await prisma.user.create({
    data: { email: 'anna@sportclub.kz', name: 'Анна Серикова', passwordHash: await hash('User12345') },
  });
  const boris = await prisma.user.create({
    data: { email: 'boris@sportclub.kz', name: 'Борис Ахметов', passwordHash: await hash('User12345') },
  });
  const dana = await prisma.user.create({
    data: { email: 'dana@sportclub.kz', name: 'Дана Нурланова', passwordHash: await hash('User12345') },
  });

  const [t1, t2, t3] = await Promise.all([
    prisma.trainer.create({ data: { fullName: 'Айгерим Касымова', specialization: 'Йога и пилатес', phone: '+77011234567' } }),
    prisma.trainer.create({ data: { fullName: 'Данияр Оспанов', specialization: 'Силовые тренировки', phone: '+77021234567' } }),
    prisma.trainer.create({ data: { fullName: 'Елена Ким', specialization: 'Кардио и функциональный тренинг', phone: '+77031234567' } }),
  ]);

  const classes = [];
  const defs = [
    ['Утренняя йога', 'Мягкая практика для начинающих', 1, 8, 60, 15, t1],
    ['Силовая тренировка', 'Работа со свободными весами', 1, 18, 90, 12, t2],
    ['HIIT', 'Интервальная кардио-тренировка', 2, 19, 45, 20, t3],
    ['Пилатес', 'Укрепление мышц кора', 3, 10, 60, 10, t1],
    ['Круговая тренировка', 'Функциональный тренинг на всё тело', 3, 18, 60, 2, t3],
    ['Становая тяга: техника', 'Разбор техники и работа с весом', 4, 17, 75, 8, t2],
    ['Вечерняя растяжка', 'Растяжка и релакс после рабочего дня', 5, 20, 45, 15, t1],
  ];
  for (const [title, description, day, hour, durationMin, capacity, trainer] of defs) {
    classes.push(
      await prisma.gymClass.create({
        data: { title, description, startsAt: at(day, hour), durationMin, capacity, trainerId: trainer.id },
      }),
    );
  }

  // Анна — безлимит на месяц; Борис — пакет из 10 посещений (одно использовано); Дана — истёкший абонемент
  const annaMs = await prisma.membership.create({
    data: { userId: anna.id, type: 'monthly', startDate: at(-5, 0), endDate: at(25, 23, 59), status: 'active' },
  });
  const borisMs = await prisma.membership.create({
    data: { userId: boris.id, type: 'pack', startDate: at(-3, 0), endDate: at(60, 23, 59), visitsLeft: 9, status: 'active' },
  });
  await prisma.membership.create({
    data: { userId: dana.id, type: 'monthly', startDate: at(-60, 0), endDate: at(-30, 23, 59), status: 'expired' },
  });

  await prisma.visit.create({ data: { userId: anna.id, classId: classes[0].id, membershipId: annaMs.id } });
  await prisma.visit.create({ data: { userId: boris.id, classId: classes[1].id, membershipId: borisMs.id } });
  // Занятие «Круговая тренировка» (2 места): одно место уже занято
  await prisma.visit.create({ data: { userId: anna.id, classId: classes[4].id, membershipId: annaMs.id } });

  console.log('Seed выполнен:');
  console.log('  admin  -> admin@sportclub.kz / Admin123!');
  console.log('  user   -> anna@sportclub.kz  / User12345 (безлимит)');
  console.log('  user   -> boris@sportclub.kz / User12345 (пакет посещений)');
  console.log('  user   -> dana@sportclub.kz  / User12345 (абонемент истёк)');
  console.log(`  id админа: ${admin.id}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
