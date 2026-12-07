import { Prisma } from '@prisma/client';
import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export function notFound(req, res, next) {
  next(new AppError(404, `Маршрут ${req.method} ${req.originalUrl} не найден`));
}

/** Централизованная обработка ошибок. Формат ответа: { error, details? } */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message, ...(err.details && { details: err.details }) });
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Некорректный JSON в теле запроса' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(400).json({ error: 'Слишком большое тело запроса' });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002':
        return res.status(409).json({ error: 'Запись с такими уникальными данными уже существует' });
      case 'P2003':
        return res.status(409).json({ error: 'Операция нарушает связи между данными (связанная запись не найдена или используется)' });
      case 'P2025':
        return res.status(404).json({ error: 'Запись не найдена' });
      case 'P2034':
        return res.status(409).json({ error: 'Конфликт одновременных запросов, повторите попытку' });
      default:
        break;
    }
  }

  console.error(err);
  res.status(500).json({
    error: 'Внутренняя ошибка сервера',
    ...(env.NODE_ENV === 'development' && { debug: err.message }),
  });
}
