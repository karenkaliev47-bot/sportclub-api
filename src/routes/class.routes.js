import { Router } from 'express';
import * as ctrl from '../controllers/class.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { idParam, classCreate, classUpdate, classListQuery } from '../validators/index.js';

const router = Router();
const admin = [requireAuth, requireRole('admin')];

// Публично (guest)
router.get('/', validate(classListQuery, 'query'), ctrl.list);
router.get('/:id', validate(idParam, 'params'), ctrl.getById);

// Только admin
router.post('/', ...admin, validate(classCreate), ctrl.create);
router.patch('/:id', ...admin, validate(idParam, 'params'), validate(classUpdate), ctrl.update);
router.delete('/:id', ...admin, validate(idParam, 'params'), ctrl.remove);

export default router;
