import * as membershipService from '../services/membership.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) =>
  res.json(await membershipService.listMemberships(req.user, req.query)),
);
export const getById = asyncHandler(async (req, res) =>
  res.json(await membershipService.getMembership(req.params.id, req.user)),
);
export const create = asyncHandler(async (req, res) =>
  res.status(201).json(await membershipService.createMembership(req.body)),
);
export const update = asyncHandler(async (req, res) =>
  res.json(await membershipService.updateMembership(req.params.id, req.body)),
);
export const remove = asyncHandler(async (req, res) => {
  await membershipService.deleteMembership(req.params.id);
  res.json({ message: 'Абонемент удалён' });
});
