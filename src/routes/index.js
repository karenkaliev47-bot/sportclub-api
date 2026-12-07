import { Router } from 'express';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import trainerRoutes from './trainer.routes.js';
import classRoutes from './class.routes.js';
import membershipRoutes from './membership.routes.js';
import visitRoutes from './visit.routes.js';

const router = Router();

router.get('/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/trainers', trainerRoutes);
router.use('/classes', classRoutes);
router.use('/memberships', membershipRoutes);
router.use('/visits', visitRoutes);

export default router;
