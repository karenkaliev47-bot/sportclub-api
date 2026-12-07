import { Router } from 'express';
import * as ctrl from '../controllers/user.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { idParam, userListQuery, userRoleSchema } from '../validators/index.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get('/', validate(userListQuery, 'query'), ctrl.list);
router.get('/:id', validate(idParam, 'params'), ctrl.getById);
router.patch('/:id/role', validate(idParam, 'params'), validate(userRoleSchema), ctrl.setRole);

export default router;
