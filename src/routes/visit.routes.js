import { Router } from 'express';
import * as ctrl from '../controllers/visit.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { idParam, visitCreate, visitListQuery } from '../validators/index.js';

const router = Router();
router.use(requireAuth);

router.get('/', validate(visitListQuery, 'query'), ctrl.list);
router.get('/:id', validate(idParam, 'params'), ctrl.getById);
router.post('/', validate(visitCreate), ctrl.create);
router.delete('/:id', validate(idParam, 'params'), ctrl.remove);

export default router;
