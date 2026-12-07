import { AppError } from '../utils/AppError.js';

/** Валидирует req[source] схемой zod; неизвестные поля отбрасываются. Ошибка -> 400. */
export const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(new AppError(400, 'Ошибка валидации', details));
  }
  req[source] = result.data;
  next();
};
