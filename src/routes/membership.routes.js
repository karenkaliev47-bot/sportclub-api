import { Router } from 'express';
import * as ctrl from '../controllers/membership.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireRole } from '../middleware/requireRole.js';
import { idParam, membershipCreate, membershipUpdate, membershipListQuery } from '../validators/index.js';

const router = Router();
router.use(requireAuth);

router.get('/', validate(membershipListQuery, 'query'), ctrl.list);
router.get('/:id', validate(idParam, 'params'), ctrl.getById);

router.post('/', requireRole('admin'), validate(membershipCreate), ctrl.create);
router.patch('/:id', requireRole('admin'), validate(idParam, 'params'), validate(membershipUpdate), ctrl.update);
router.delete('/:id', requireRole('admin'), validate(idParam, 'params'), ctrl.remove);

export default router;
