import * as trainerService from '../services/trainer.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => res.json(await trainerService.listTrainers(req.query)));
export const getById = asyncHandler(async (req, res) => res.json(await trainerService.getTrainer(req.params.id)));
export const getClasses = asyncHandler(async (req, res) =>
  res.json(await trainerService.getTrainerClasses(req.params.id)),
);
export const create = asyncHandler(async (req, res) =>
  res.status(201).json(await trainerService.createTrainer(req.body)),
);
export const update = asyncHandler(async (req, res) =>
  res.json(await trainerService.updateTrainer(req.params.id, req.body)),
);
export const remove = asyncHandler(async (req, res) => {
  await trainerService.deleteTrainer(req.params.id);
  res.json({ message: 'Тренер удалён' });
});
