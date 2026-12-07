import * as authService from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const register = asyncHandler(async (req, res) => {
  const user = await authService.register(req.body);
  res.status(201).json(user);
});

export const login = asyncHandler(async (req, res) => {
  res.status(200).json(await authService.login(req.body));
});

export const me = asyncHandler(async (req, res) => {
  res.status(200).json(await authService.getMe(req.user.id));
});
