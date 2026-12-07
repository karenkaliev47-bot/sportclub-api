/** Передаёт ошибки async-контроллеров в errorHandler (Express 4). */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
