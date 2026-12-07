import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

// Поля пользователя, которые безопасно отдавать клиенту (passwordHash НИКОГДА)
export const publicUserSelect = { id: true, email: true, name: true, role: true, createdAt: true };

export async function register({ email, name, password }) {
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) throw new AppError(409, 'Пользователь с таким email уже зарегистрирован');

  const passwordHash = await bcrypt.hash(password, 10);
  // Роль не берётся из запроса: публичная регистрация всегда создаёт role = user
  return prisma.user.create({
    data: { email, name, passwordHash, role: 'user' },
    select: publicUserSelect,
  });
}

export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  // Одинаковое сообщение для неверного email и пароля — не раскрываем, какой email существует
  if (!ok) throw new AppError(401, 'Неверный email или пароль');

  const token = jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN,
  });
  const { passwordHash, ...safeUser } = user;
  return { token, user: safeUser };
}

export async function getMe(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) throw new AppError(401, 'Пользователь не найден');
  return user;
}
