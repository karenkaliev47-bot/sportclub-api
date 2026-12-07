import * as userService from '../services/user.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const list = asyncHandler(async (req, res) => res.json(await userService.listUsers(req.query)));
export const getById = asyncHandler(async (req, res) => res.json(await userService.getUser(req.params.id)));
export const setRole = asyncHandler(async (req, res) =>
  res.json(await userService.setRole(req.params.id, req.body.role, req.user.id)),
);
