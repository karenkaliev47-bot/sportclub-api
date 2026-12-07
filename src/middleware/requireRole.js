import { AppError } from '../utils/AppError.js';

/** Разрешает доступ только перечисленным ролям. Использовать после requireAuth. Нет прав -> 403. */
export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(new AppError(401, 'Требуется авторизация'));
  if (!roles.includes(req.user.role)) return next(new AppError(403, 'Недостаточно прав'));
  next();
};
