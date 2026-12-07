import * as visitService from '../services/visit.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => res.json(await visitService.listVisits(req.user, req.query)));
export const getById = asyncHandler(async (req, res) =>
  res.json(await visitService.getVisit(req.params.id, req.user)),
);
// userId берётся ТОЛЬКО из JWT (req.user.id), а не из тела запроса
export const create = asyncHandler(async (req, res) =>
  res.status(201).json(await visitService.bookClass(req.user.id, req.body.classId)),
);
export const remove = asyncHandler(async (req, res) => {
  await visitService.cancelVisit(req.params.id, req.user);
  res.json({ message: 'Запись отменена' });
});
