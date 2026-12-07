import { Router } from 'express';
import * as ctrl from '../controllers/trainer.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { idParam, trainerCreate, trainerUpdate, trainerListQuery } from '../validators/index.js';

const router = Router();
const admin = [requireAuth, requireRole('admin')];

// Публично (guest)
router.get('/', validate(trainerListQuery, 'query'), ctrl.list);
router.get('/:id', validate(idParam, 'params'), ctrl.getById);
router.get('/:id/classes', validate(idParam, 'params'), ctrl.getClasses);

// Только admin
router.post('/', ...admin, validate(trainerCreate), ctrl.create);
router.patch('/:id', ...admin, validate(idParam, 'params'), validate(trainerUpdate), ctrl.update);
router.delete('/:id', ...admin, validate(idParam, 'params'), ctrl.remove);

export default router;
