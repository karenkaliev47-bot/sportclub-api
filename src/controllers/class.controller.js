import * as classService from '../services/class.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => res.json(await classService.listClasses(req.query)));
export const getById = asyncHandler(async (req, res) => res.json(await classService.getClass(req.params.id)));
export const create = asyncHandler(async (req, res) =>
  res.status(201).json(await classService.createClass(req.body)),
);
export const update = asyncHandler(async (req, res) =>
  res.json(await classService.updateClass(req.params.id, req.body)),
);
export const remove = asyncHandler(async (req, res) => {
  await classService.deleteClass(req.params.id);
  res.json({ message: 'Занятие удалено' });
});
